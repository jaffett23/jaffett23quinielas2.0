-- 015 · Las ediciones de Último en pie y quién entra tarde
-- Decidido por Braulio el 28 de noviembre de 2026 (docs/etapa-4/07-entrada-tardia-y-datos.html):
--   · Pocas ediciones grandes: `ligas.uep_ediciones` dice cuántas por temporada.
--     LaLiga, Premier y Serie A, dos (una por vuelta); NFL y Liga MX, una.
--   · Quien hace su primera elección después de la primera jornada de la edición
--     juega como ESPECTADOR: elige y tiene vidas, pero no entra al podio y va en
--     una lista aparte. En la edición siguiente entra como oficial.
--   · Vidas, equipos usados y elecciones se cuentan por edición.
-- Las tablas de Último en pie están vacías hoy: el cambio de llaves no mueve datos.

do $$ begin
  if to_regprocedure('public.uep_liga(text)') is null then
    raise exception 'Proyecto equivocado: falta uep_liga (014). Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.ligas add column if not exists uep_ediciones smallint not null default 1 check (uep_ediciones between 1 and 4);
update public.ligas set uep_ediciones = 2 where clave in ('laliga', 'premier', 'serie-a') and uep_ediciones <> 2;

create table if not exists public.uep_ediciones (
  id integer generated always as identity primary key,
  temporada_id integer not null references public.temporadas on delete cascade,
  numero smallint not null,
  primera smallint not null,   -- jornadas.numero de la primera jornada regular de la edición
  ultima smallint not null,
  unique (temporada_id, numero)
);
alter table public.uep_ediciones enable row level security;
revoke all on table public.uep_ediciones from public, anon, authenticated;

-- Reparte las jornadas regulares de una temporada en sus ediciones, en partes
-- iguales (la primera se queda con la jornada que sobre). Una edición que ya
-- tiene jugadores no se mueve.
create or replace function public.uep_asegurar_ediciones(p_temporada integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_cuantas integer; v_n integer; v_tam integer;
begin
  select l.uep_ediciones into v_cuantas
  from public.temporadas t join public.ligas l on l.id = t.liga_id
  where t.id = p_temporada and 'ultimo_en_pie' = any (l.modalidades);
  if not found then return; end if;
  select count(*) into v_n from public.jornadas where temporada_id = p_temporada and tipo = 'regular';
  if v_n = 0 then return; end if;
  v_tam := ceil(v_n::numeric / v_cuantas);
  insert into public.uep_ediciones as ed (temporada_id, numero, primera, ultima)
  select p_temporada, x.g, min(x.numero), max(x.numero)
  from (select j.numero, ((row_number() over (order by j.numero) - 1) / v_tam + 1)::smallint as g
        from public.jornadas j where j.temporada_id = p_temporada and j.tipo = 'regular') x
  group by x.g
  on conflict (temporada_id, numero) do update set primera = excluded.primera, ultima = excluded.ultima
    where (ed.primera, ed.ultima) is distinct from (excluded.primera, excluded.ultima)
      and not exists (select 1 from public.uep_estado e where e.edicion_id = ed.id);
end;
$$;

create or replace function public.uep_asegurar_todas()
returns integer
language plpgsql security definer set search_path = '' as $$
declare v record; n integer := 0;
begin
  for v in select t.id from public.temporadas t where t.vigente loop
    perform public.uep_asegurar_ediciones(v.id); n := n + 1;
  end loop;
  return n;
end;
$$;

-- Las llaves pasan de «por temporada» a «por edición».
alter table public.uep_estado add column if not exists edicion_id integer references public.uep_ediciones on delete cascade;
alter table public.uep_estado add column if not exists oficial boolean not null default true;
alter table public.uep_elecciones add column if not exists edicion_id integer references public.uep_ediciones on delete cascade;

select public.uep_asegurar_todas();
update public.uep_estado s set edicion_id = (select ed.id from public.uep_ediciones ed where ed.temporada_id = s.temporada_id order by ed.numero limit 1) where s.edicion_id is null;
update public.uep_elecciones e set edicion_id = (select ed.id from public.uep_ediciones ed join public.jornadas j on j.id = e.jornada_id
                                                 where ed.temporada_id = e.temporada_id and j.numero between ed.primera and ed.ultima) where e.edicion_id is null;
alter table public.uep_estado alter column edicion_id set not null;
alter table public.uep_elecciones alter column edicion_id set not null;

do $$ begin
  if not exists (select 1 from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
                 where c.conrelid = 'public.uep_estado'::regclass and c.contype = 'p' and a.attname = 'edicion_id') then
    alter table public.uep_estado drop constraint uep_estado_pkey;
    alter table public.uep_estado add primary key (usuario_id, edicion_id);
  end if;
end $$;
drop index if exists public.uep_sin_repetir;
create unique index uep_sin_repetir on public.uep_elecciones (usuario_id, edicion_id, ciclo, equipo_id) where not anulada;
create index if not exists uep_estado_edicion on public.uep_estado (edicion_id, oficial, vidas desc, diferencia_goles desc);

create or replace function public.uep_edicion_de_jornada(p_jornada integer)
returns integer
language sql stable security definer set search_path = '' as $$
  select ed.id from public.jornadas j
  join public.uep_ediciones ed on ed.temporada_id = j.temporada_id and j.numero between ed.primera and ed.ultima
  where j.id = p_jornada and j.tipo = 'regular';
$$;

-- La edición que se está jugando; con la fase regular terminada, la última.
create or replace function public.uep_edicion_actual(p_temporada integer)
returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(
    public.uep_edicion_de_jornada(public.uep_jornada(p_temporada)),
    (select ed.id from public.uep_ediciones ed where ed.temporada_id = p_temporada order by ed.numero desc limit 1));
$$;

-- ── Elegir ──────────────────────────────────────────────────────────────────
create or replace function public.elegir_ultimo_en_pie(p_partido bigint, p_equipo integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_partido public.partidos%rowtype;
  v_temporada integer;
  v_numero smallint;
  v_edicion public.uep_ediciones%rowtype;
  v_estado public.uep_estado%rowtype;
  v_previa public.uep_elecciones%rowtype;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;

  select * into v_partido from public.partidos where id = p_partido;
  if not found then raise exception 'partido_no_existe'; end if;
  if p_equipo not in (v_partido.local_id, v_partido.visitante_id) then raise exception 'equipo_no_juega'; end if;
  if v_partido.estatus <> 'programado' or now() >= v_partido.inicia_en then raise exception 'cerrado'; end if;

  select j.temporada_id, j.numero into v_temporada, v_numero
  from public.jornadas j
  join public.temporadas t on t.id = j.temporada_id
  join public.ligas l on l.id = t.liga_id
  where j.id = v_partido.jornada_id and j.tipo = 'regular' and 'ultimo_en_pie' = any (l.modalidades);
  if not found then raise exception 'jornada_sin_ultimo_en_pie'; end if;

  perform public.uep_asegurar_ediciones(v_temporada);
  select * into v_edicion from public.uep_ediciones where id = public.uep_edicion_de_jornada(v_partido.jornada_id);
  if not found then raise exception 'jornada_sin_ultimo_en_pie'; end if;

  -- Oficial quien empieza en la primera jornada de la edición; después, espectador.
  insert into public.uep_estado (usuario_id, temporada_id, edicion_id, oficial)
  values (v_yo, v_temporada, v_edicion.id, v_numero = v_edicion.primera)
  on conflict (usuario_id, edicion_id) do nothing;
  select * into v_estado from public.uep_estado where usuario_id = v_yo and edicion_id = v_edicion.id for update;
  if v_estado.vidas = 0 then raise exception 'eliminado'; end if;

  select e.* into v_previa from public.uep_elecciones e
  where e.usuario_id = v_yo and e.jornada_id = v_partido.jornada_id and not e.anulada;
  if found then
    if exists (select 1 from public.partidos p where p.id = v_previa.partido_id and p.inicia_en <= now()) then
      raise exception 'eleccion_ya_cerrada';
    end if;
    delete from public.uep_elecciones where id = v_previa.id;
  end if;

  -- Reinicio: ningún equipo que aún se pueda elegir esta jornada queda libre en el ciclo.
  if not exists (
    select 1 from public.partidos p cross join lateral (values (p.local_id), (p.visitante_id)) as x(equipo_id)
    where p.jornada_id = v_partido.jornada_id and p.estatus = 'programado' and p.inicia_en > now()
      and not exists (select 1 from public.uep_elecciones e
                      where e.usuario_id = v_yo and e.edicion_id = v_edicion.id and e.ciclo = v_estado.ciclo
                        and e.equipo_id = x.equipo_id and not e.anulada)
  ) then
    update public.uep_estado set ciclo = ciclo + 1 where usuario_id = v_yo and edicion_id = v_edicion.id
    returning * into v_estado;
  end if;

  if exists (
    select 1 from public.uep_elecciones e
    where e.usuario_id = v_yo and e.edicion_id = v_edicion.id and e.ciclo = v_estado.ciclo
      and e.equipo_id = p_equipo and not e.anulada
  ) then raise exception 'equipo_repetido'; end if;

  insert into public.uep_elecciones (usuario_id, temporada_id, edicion_id, jornada_id, partido_id, equipo_id, ciclo)
  values (v_yo, v_temporada, v_edicion.id, v_partido.jornada_id, p_partido, p_equipo, v_estado.ciclo);
end;
$$;

-- ── Recalcular vidas, por edición ───────────────────────────────────────────
--   · Un fallo cuesta una vida. Una jornada cerrada sin elección también, desde
--     la primera jornada en que eligió y hasta el final de SU edición.
--   · Las vidas compradas se suman a las cinco de la edición.
create or replace function public.recalcular_uep(p_temporada integer)
returns void
language sql security definer set search_path = '' as $$
  with jugadores as (
    select e.usuario_id, e.edicion_id, min(j.numero) as desde
    from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
    where e.temporada_id = p_temporada group by e.usuario_id, e.edicion_id
  ),
  cerradas as (
    select j.id, j.numero from public.jornadas j
    where j.temporada_id = p_temporada and j.tipo = 'regular'
      and exists (select 1 from public.partidos p where p.jornada_id = j.id)
      and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en > now() and p.estatus <> 'cancelado')
  ),
  cuentas as (
    select g.usuario_id, g.edicion_id,
      (select count(*) from public.uep_elecciones e where e.usuario_id = g.usuario_id and e.edicion_id = g.edicion_id and e.resultado = 'fallo' and not e.anulada)
      + (select count(*) from cerradas c join public.uep_ediciones ed on ed.id = g.edicion_id
          where c.numero between g.desde and ed.ultima
            and not exists (select 1 from public.uep_elecciones e where e.usuario_id = g.usuario_id and e.jornada_id = c.id and not e.anulada)) as perdidas,
      (select coalesce(sum(case when e.equipo_id = p.local_id then p.goles_local - p.goles_visitante else p.goles_visitante - p.goles_local end), 0)
         from public.uep_elecciones e join public.partidos p on p.id = e.partido_id
         where e.usuario_id = g.usuario_id and e.edicion_id = g.edicion_id and e.resultado is not null and not e.anulada) as diferencia
    from jugadores g
  )
  update public.uep_estado s set
    vidas = greatest(0, 5 + s.vidas_compradas - c.perdidas),
    diferencia_goles = c.diferencia,
    eliminado_en = case when greatest(0, 5 + s.vidas_compradas - c.perdidas) = 0 then coalesce(s.eliminado_en, now()) end
  from cuentas c
  where s.usuario_id = c.usuario_id and s.edicion_id = c.edicion_id;
$$;

-- ── Home ────────────────────────────────────────────────────────────────────
create or replace function public.resumen_home()
returns table (
  liga_id smallint, clave text, nombre text, deporte text, orden smallint, modalidades public.modalidad[],
  jornada_id integer, jornada text,
  partidos integer, llenos integer, cierra_en timestamptz,
  puntos integer, puesto integer,
  uep_vidas smallint, uep_vidas_compradas smallint, uep_en_pie integer, uep_jugadores integer, uep_puesto integer,
  uep_equipo text, uep_color1 text, uep_color2 text, uep_patron text, uep_cierra_en timestamptz
)
language sql stable security definer set search_path = '' as $$
  with yo as (
    select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())
  ),
  mias as (
    select l.*, d.clave as deporte_clave, t.id as temporada_id, public.jornada_en_curso(t.id) as jornada_id,
           public.uep_edicion_actual(t.id) as edicion_id, public.uep_jornada(t.id) as uep_jornada_id
    from public.ligas_usuario lu
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    where lu.usuario_id = (select id from yo)
  ),
  tabla as (
    select pt.temporada_id, pt.usuario_id,
           rank() over (partition by pt.temporada_id order by pt.puntos desc, pt.exactos desc, pt.resultados desc) as puesto
    from public.puntajes_temporada pt
    join public.perfiles pf on pf.id = pt.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where pt.temporada_id in (select temporada_id from mias)
  ),
  -- Solo los oficiales cuentan para «en pie» y para el puesto.
  uep as (
    select e.edicion_id, e.usuario_id, e.vidas,
           rank() over (partition by e.edicion_id order by e.vidas desc, e.diferencia_goles desc, e.eliminado_en desc nulls first) as puesto
    from public.uep_estado e
    join public.perfiles pf on pf.id = e.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where e.oficial and e.edicion_id in (select edicion_id from mias)
  )
  select
    m.id, m.clave, m.nombre, m.deporte_clave, m.orden, m.modalidades,
    m.jornada_id, j.nombre,
    (select count(*)::int from public.partidos p where p.jornada_id = m.jornada_id and p.estatus <> 'cancelado'),
    (select count(*)::int from public.partidos p join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = (select id from yo)
      where p.jornada_id = m.jornada_id and p.estatus <> 'cancelado'),
    (select min(p.inicia_en) from public.partidos p
      where p.jornada_id = m.jornada_id and p.estatus = 'programado' and p.inicia_en > now()
        and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = (select id from yo))),
    pt.puntos, tb.puesto::int,
    coalesce(ue.vidas, case when 'ultimo_en_pie' = any (m.modalidades) and m.temporada_id is not null then 5::smallint end),
    coalesce(ue.vidas_compradas, 0::smallint),
    (select count(*)::int from uep u where u.edicion_id = m.edicion_id and u.vidas > 0),
    (select count(*)::int from uep u where u.edicion_id = m.edicion_id),
    (select u.puesto::int from uep u where u.edicion_id = m.edicion_id and u.usuario_id = (select id from yo)),
    eq.abreviatura, eq.color_primario, eq.color_secundario, eq.patron,
    (select max(p.inicia_en) from public.partidos p
      where p.jornada_id = m.uep_jornada_id and p.estatus = 'programado' and p.inicia_en > now())
  from mias m
  left join public.jornadas j on j.id = m.jornada_id
  left join public.puntajes_temporada pt on pt.temporada_id = m.temporada_id and pt.usuario_id = (select id from yo)
  left join tabla tb on tb.temporada_id = m.temporada_id and tb.usuario_id = (select id from yo)
  left join public.uep_estado ue on ue.edicion_id = m.edicion_id and ue.usuario_id = (select id from yo)
  left join public.uep_elecciones el on el.jornada_id = m.uep_jornada_id and el.usuario_id = (select id from yo) and not el.anulada
  left join public.equipos eq on eq.id = el.equipo_id
  order by m.orden;
$$;

-- ── Lo mío en una liga ──────────────────────────────────────────────────────
create or replace function public.uep_liga(p_liga text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_liga record;
  v_temporada integer;
  v_jornada integer;
  v_numero smallint;
  v_edicion public.uep_ediciones%rowtype;
  v_estado public.uep_estado%rowtype;
  v_hay_estado boolean;
  r jsonb;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select l.id, l.clave, l.nombre, d.clave as deporte into v_liga
  from public.ligas l join public.deportes d on d.id = l.deporte_id
  where l.clave = p_liga and l.activa and 'ultimo_en_pie' = any (l.modalidades);
  if not found then return null; end if;
  select t.id into v_temporada from public.temporadas t where t.liga_id = v_liga.id and t.vigente;
  v_jornada := public.uep_jornada(v_temporada);
  select numero into v_numero from public.jornadas where id = v_jornada;
  select * into v_edicion from public.uep_ediciones where id = public.uep_edicion_actual(v_temporada);
  select * into v_estado from public.uep_estado where usuario_id = v_yo and edicion_id = v_edicion.id;
  v_hay_estado := found;

  with pos as (select * from public.posiciones_temporada(v_temporada)),
  equipo as (
    select eq.id, jsonb_build_object('id', eq.id, 'abrev', eq.abreviatura, 'nombre', eq.nombre_corto, 'c1', eq.color_primario, 'c2', eq.color_secundario,
                                     'patron', eq.patron, 'puesto', pos.puesto, 'g', coalesce(pos.g, 0), 'e', coalesce(pos.e, 0), 'p', coalesce(pos.p, 0), 'forma', coalesce(pos.forma, '')) as j
    from public.equipos eq left join pos on pos.equipo_id = eq.id where eq.liga_id = v_liga.id
  ),
  -- El podio y los puestos son de los oficiales de mi país.
  tabla as (
    select e.usuario_id, e.vidas,
           rank() over (order by e.vidas desc, e.diferencia_goles desc, e.eliminado_en desc nulls first) as puesto
    from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id
    where e.edicion_id = v_edicion.id and e.oficial and pf.pais_codigo = (select pais_codigo from public.perfiles where id = v_yo)
  )
  select jsonb_build_object(
    'liga_id', v_liga.id, 'clave', v_liga.clave, 'nombre', v_liga.nombre, 'deporte', v_liga.deporte, 'temporada_id', v_temporada,
    'jornada', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre) from public.jornadas j where j.id = v_jornada),
    'cierra_en', (select max(p.inicia_en) from public.partidos p where p.jornada_id = v_jornada and p.estatus <> 'cancelado'),
    'edicion', jsonb_build_object(
      'numero', v_edicion.numero,
      'de', (select count(*) from public.uep_ediciones ed where ed.temporada_id = v_temporada),
      'primera', (select j.nombre from public.jornadas j where j.temporada_id = v_temporada and j.numero = v_edicion.primera),
      'ultima', (select j.nombre from public.jornadas j where j.temporada_id = v_temporada and j.numero = v_edicion.ultima),
      -- Cuándo arranca la siguiente, para decirle al espectador hasta cuándo espera.
      'siguiente', (select j.nombre from public.uep_ediciones ed join public.jornadas j on j.temporada_id = ed.temporada_id and j.numero = ed.primera
                    where ed.temporada_id = v_temporada and ed.numero = v_edicion.numero + 1)),
    'yo', jsonb_build_object(
      'vidas', case when v_hay_estado then v_estado.vidas else 5 end,
      'compradas', coalesce(v_estado.vidas_compradas, 0),
      'ciclo', coalesce(v_estado.ciclo, 1),
      'diferencia', coalesce(v_estado.diferencia_goles, 0),
      'fuera', v_hay_estado and v_estado.vidas = 0,
      -- Sin haber elegido aún: sería oficial solo si la edición va en su primera jornada.
      'oficial', case when v_hay_estado then v_estado.oficial else coalesce(v_numero = v_edicion.primera, false) end,
      'puesto', (select t.puesto from tabla t where t.usuario_id = v_yo),
      'en_pie', (select count(*) from tabla t where t.vidas > 0),
      'jugadores', (select count(*) from tabla t)),
    'eleccion', (select jsonb_build_object('partido_id', e.partido_id, 'equipo_id', e.equipo_id)
                 from public.uep_elecciones e where e.usuario_id = v_yo and e.jornada_id = v_jornada and not e.anulada),
    'usados', coalesce((select jsonb_agg(jsonb_build_object('equipo_id', e.equipo_id, 'jornada', j.numero, 'nombre', j.nombre))
                        from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
                        where e.usuario_id = v_yo and e.edicion_id = v_edicion.id and e.ciclo = coalesce(v_estado.ciclo, 1)
                          and not e.anulada and e.jornada_id is distinct from v_jornada), '[]'::jsonb),
    'partidos', coalesce((select jsonb_agg(jsonb_build_object(
                    'partido_id', p.id, 'inicia_en', p.inicia_en, 'estatus', p.estatus, 'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante,
                    'minuto', p.minuto, 'local', el.j, 'visitante', ev.j) order by p.inicia_en, p.id)
                 from public.partidos p join equipo el on el.id = p.local_id join equipo ev on ev.id = p.visitante_id
                 where p.jornada_id = v_jornada), '[]'::jsonb),
    'historial', coalesce((select jsonb_agg(jsonb_build_object(
                    'jornada', j.numero, 'jornada_nombre', j.nombre, 'equipo', (select eq.j from equipo eq where eq.id = e.equipo_id),
                    'rival', (select eq.j->>'abrev' from equipo eq where eq.id = case when e.equipo_id = p.local_id then p.visitante_id else p.local_id end),
                    'local', e.equipo_id = p.local_id,
                    'mios', case when e.equipo_id = p.local_id then p.goles_local else p.goles_visitante end,
                    'suyos', case when e.equipo_id = p.local_id then p.goles_visitante else p.goles_local end,
                    'estatus', p.estatus, 'minuto', p.minuto, 'inicia_en', p.inicia_en, 'resultado', e.resultado, 'anulada', e.anulada)
                    order by j.numero desc, e.anulada)
                 from public.uep_elecciones e join public.partidos p on p.id = e.partido_id join public.jornadas j on j.id = e.jornada_id
                 where e.usuario_id = v_yo and e.edicion_id = v_edicion.id), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;

-- ── Quién sigue en pie: oficiales con su puesto y, aparte, espectadores ─────
drop function if exists public.uep_tabla(text);
create function public.uep_tabla(p_liga text)
returns table (
  puesto integer, usuario text, es_ia boolean, semilla bigint, vidas smallint, compradas smallint, soy_yo boolean, oficial boolean, jugadores integer,
  eligio boolean, juega_en timestamptz, equipo text, equipo_c1 text, equipo_c2 text, equipo_patron text,
  estatus public.estatus_partido, mios smallint, suyos smallint, minuto text
)
language sql stable security definer set search_path = '' as $$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  t as (select tt.id from public.temporadas tt join public.ligas l on l.id = tt.liga_id where l.clave = p_liga and tt.vigente),
  jor as (select public.uep_jornada((select id from t)) as id),
  ed as (select e.* from public.uep_ediciones e where e.id = public.uep_edicion_actual((select id from t))),
  filas as (
    select e.usuario_id, e.vidas, e.vidas_compradas, e.diferencia_goles, e.eliminado_en, e.oficial
    from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where e.edicion_id = (select id from ed)
    union all
    -- Yo, aunque todavía no haya elegido: oficial solo si la edición va en su primera jornada.
    select (select id from yo), 5::smallint, 0::smallint, 0, null,
           coalesce((select j.numero = (select primera from ed) from public.jornadas j where j.id = (select id from jor)), false)
    where not exists (select 1 from public.uep_estado e where e.usuario_id = (select id from yo) and e.edicion_id = (select id from ed))
  ),
  orden as (
    select f.*, rank() over (partition by f.oficial order by f.vidas desc, f.diferencia_goles desc, f.eliminado_en desc nulls first)::int as puesto,
           count(*) over (partition by f.oficial)::int as jugadores
    from filas f
  )
  select o.puesto, pf.usuario::text, pf.es_ia, b.semilla, o.vidas, o.vidas_compradas, o.usuario_id = (select id from yo), o.oficial, o.jugadores,
         el.id is not null, p.inicia_en,
         case when vis then eq.abreviatura end, case when vis then eq.color_primario end, case when vis then eq.color_secundario end, case when vis then eq.patron end,
         case when vis then p.estatus end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end) end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end) end,
         case when vis then p.minuto end
  from orden o
  join public.perfiles pf on pf.id = o.usuario_id
  left join public.blobatares b on b.usuario_id = o.usuario_id
  left join public.uep_elecciones el on el.usuario_id = o.usuario_id and el.jornada_id = (select id from jor) and not el.anulada
  left join public.partidos p on p.id = el.partido_id
  left join public.equipos eq on eq.id = el.equipo_id
  cross join lateral (select el.id is not null and (o.usuario_id = (select id from yo) or p.inicia_en <= now()) as vis) v
  where o.puesto <= 100 or o.usuario_id = (select id from yo)
  order by o.oficial desc, o.puesto, pf.usuario;
$$;

revoke execute on function public.uep_asegurar_ediciones, public.uep_asegurar_todas, public.uep_edicion_de_jornada, public.uep_edicion_actual,
  public.recalcular_uep, public.elegir_ultimo_en_pie, public.resumen_home, public.uep_liga, public.uep_tabla from public, anon, authenticated;
grant execute on function public.elegir_ultimo_en_pie, public.resumen_home, public.uep_liga, public.uep_tabla to authenticated;

select l.clave, t.nombre as temporada, ed.numero as edicion,
       (select j.nombre from public.jornadas j where j.temporada_id = t.id and j.numero = ed.primera) as primera,
       (select j.nombre from public.jornadas j where j.temporada_id = t.id and j.numero = ed.ultima) as ultima
from public.uep_ediciones ed join public.temporadas t on t.id = ed.temporada_id join public.ligas l on l.id = t.liga_id
order by l.orden, ed.numero;
