-- 060 · Vidas por grupo de Último en pie
--
-- Decidido por Braulio el 11 de diciembre de 2026 (docs/etapa-6/decisiones.md §8, artefacto 58):
--   · Quien crea un grupo de Último en pie elige con cuántas vidas arranca todo el mundo:
--     de 1 a 5, con elección general o propia (D2). 5 por omisión: los grupos de hoy no cambian.
--   · Quien administra las puede cambiar hasta que empieza el PRIMER partido de la jornada de
--     arranque del grupo, contra el reloj de Postgres (D3); un grupo en espera, todo el tiempo
--     que espere. Después son fijas, como la liga, la temporada, la elección y la dificultad.
--   · Cada cambio queda a la vista de todos los miembros (D4): tabla `grupo_cambios`, que
--     `grupo_abierto` manda en «cambios» junto a los movimientos.
--   · Los corazones de Coin (051) siguen contando solo en el país (D7): nada aquí los lee.
--   · Cómo se cuentan:
--       - propia: N, menos fallos, repetidos empezados y jornadas sin elegir (como la 057 con 5);
--       - general: la cuenta del país desde el arranque (que parte de 5), recortada a N:
--         greatest(0, vidas_desde − 5 + N). Con N ≤ 5 el grupo nunca marca vivo a quien el
--         país ya sacó por fallos desde el arranque.
--   · Difícil no cambia: un repetido cuesta una vida; con 1 vida, repetir es quedar fuera.
-- La regla vive también en packages/reglas/src/grupo-uep.ts (vidasValidas, puedeCambiarVidas,
-- vidasGeneral, vidasPropia), con sus pruebas: si cambia una, cambia la otra. Idempotente.

do $$ begin
  if to_regprocedure('public.uep_vidas_en_grupo(uuid, uuid, smallint)') is null or to_regprocedure('public.jornada_arranque(integer)') is null
     or to_regprocedure('public.uep_vidas_desde(uuid, integer, smallint)') is null or to_regclass('public.uep_elecciones_grupo') is null then
    raise exception 'Proyecto equivocado: faltan uep_vidas_en_grupo (057), jornada_arranque (059), uep_vidas_desde (017) o uep_elecciones_grupo (057). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. El grupo sabe sus vidas; los cambios quedan anotados ───────────────────

alter table public.grupos add column if not exists uep_vidas smallint not null default 5;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'grupos_uep_vidas') then
    alter table public.grupos add constraint grupos_uep_vidas check (uep_vidas between 1 and 5);
  end if;
end $$;

create table if not exists public.grupo_cambios (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos on delete cascade,
  por_id uuid references public.perfiles on delete set null,
  cambio text not null check (cambio in ('vidas')),
  antes smallint not null,
  despues smallint not null,
  creado_en timestamptz not null default now()
);
create index if not exists grupo_cambios_grupo on public.grupo_cambios (grupo_id, creado_en desc);
-- Se lee solo por grupo_abierto (security definer): sin políticas, nadie la toca directo.
alter table public.grupo_cambios enable row level security;
revoke all on public.grupo_cambios from anon, authenticated;

-- ¿Todavía se pueden cambiar las vidas? En espera, sí; si no, hasta el primer partido de la
-- jornada de arranque (cualquiera, adelantados incluidos: si ya se jugó uno, ya empezó).
create or replace function public.uep_vidas_editables(p_grupo uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select g.modalidad = 'ultimo_en_pie' and (
    g.arranca_jornada_id is null
    or coalesce((select min(p.inicia_en) from public.partidos p where p.jornada_id = g.arranca_jornada_id and p.estatus <> 'cancelado') > now(), false))
  from public.grupos g where g.id = p_grupo;
$$;

-- ── 2. Las vidas se cuentan desde el total del grupo ──────────────────────────

create or replace function public.uep_vidas_grupo(p_grupo uuid, p_usuario uuid, p_desde smallint)
returns table (vidas integer, diferencia integer)
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.uep_grupo_rango(p_grupo)),
  el as (
    select e.*, j.numero, p.inicia_en, p.estatus, p.local_id, p.goles_local, p.goles_visitante
    from public.uep_elecciones_grupo e join public.jornadas j on j.id = e.jornada_id join public.partidos p on p.id = e.partido_id
    cross join r
    where e.grupo_id = p_grupo and e.usuario_id = p_usuario and not e.anulada and j.numero between p_desde and r.hasta
  )
  select greatest(0, (select g.uep_vidas from public.grupos g where g.id = p_grupo) - x.fallos - x.repetidas - x.sin)::int, x.dif::int from (
    select
      (select count(*) from el where not el.repetida and el.resultado = 'fallo') as fallos,
      (select count(*) from el where el.repetida and (el.inicia_en <= now() or el.estatus <> 'programado')) as repetidas,
      (select count(*) from public.jornadas j cross join r
        where j.temporada_id = r.temporada_id and j.tipo = 'regular' and j.numero between p_desde and r.hasta
          and exists (select 1 from public.partidos p where p.jornada_id = j.id)
          and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en > now() and p.estatus <> 'cancelado')
          and not exists (select 1 from el where el.jornada_id = j.id)) as sin,
      (select coalesce(sum(case when el.equipo_id = el.local_id then el.goles_local - el.goles_visitante else el.goles_visitante - el.goles_local end), 0)
         from el where not el.repetida and el.resultado is not null) as dif
  ) x;
$$;

create or replace function public.uep_vidas_en_grupo(p_grupo uuid, p_usuario uuid, p_desde smallint)
returns table (vidas integer, diferencia integer)
language plpgsql stable security definer set search_path = '' as $$
declare v_g public.grupos%rowtype;
begin
  select * into v_g from public.grupos where id = p_grupo;
  if not found or p_desde is null then return; end if;
  if v_g.uep_eleccion = 'propia' then
    return query select * from public.uep_vidas_grupo(p_grupo, p_usuario, p_desde);
  else
    return query select greatest(0, x.vidas - 5 + v_g.uep_vidas)::int, x.diferencia
      from public.uep_vidas_desde(p_usuario, coalesce(v_g.temporada_id, (select ja.temporada_id from public.jornadas ja where ja.id = v_g.arranca_jornada_id)), p_desde) x;
  end if;
end;
$$;

create or replace function public.uep_vivo_en_grupo(p_usuario uuid, p_temporada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.grupo_miembros m
    join public.grupos g on g.id = m.grupo_id and g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is not null and g.uep_eleccion = 'general'
    join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada
    cross join lateral public.uep_desde_en_grupo(g.id, p_usuario) d
    cross join lateral public.uep_vidas_desde(p_usuario, p_temporada, d.desde) v
    where m.usuario_id = p_usuario and v.vidas > 5 - g.uep_vidas);
$$;

create or replace function public.uep_desde_grupos(p_usuario uuid, p_temporada integer)
returns smallint language sql stable security definer set search_path = '' as $$
  select min(d.desde) from public.grupo_miembros m
  join public.grupos g on g.id = m.grupo_id and g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is not null and g.uep_eleccion = 'general'
  join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada
  cross join lateral public.uep_desde_en_grupo(g.id, p_usuario) d
  cross join lateral public.uep_vidas_desde(p_usuario, p_temporada, d.desde) v
  where m.usuario_id = p_usuario and v.vidas > 5 - g.uep_vidas;
$$;

create or replace function public.uep_pronos_vivo_en_grupo(p_temporada integer, p_numero smallint)
returns boolean
language sql stable security definer set search_path = '' as $$
  select public.pronos_id() is not null and exists (
    select 1 from public.grupos g
    join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada and ja.numero <= p_numero
    cross join lateral public.uep_vidas_desde(public.pronos_id(), p_temporada, ja.numero) v
    where g.modalidad = 'ultimo_en_pie' and g.con_ia and g.uep_eleccion = 'general' and g.arranca_jornada_id is not null and v.vidas > 5 - g.uep_vidas);
$$;

-- ── 4. Crear y editar ─────────────────────────────────────────────────────────

drop function if exists public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text);
create or replace function public.crear_grupo(
  p_nombre text, p_liga text, p_modalidad public.modalidad, p_publico boolean, p_arranca integer default null,
  p_temporada integer default null, p_edicion smallint default null, p_eleccion text default 'general', p_dificultad text default 'normal',
  p_vidas smallint default 5)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_liga smallint;
  v_id uuid; v_codigo text;
  v_temporada integer; v_edicion smallint; v_op jsonb;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) not between 3 and 40 then raise exception 'nombre_invalido'; end if;
  select id into v_liga from public.ligas where clave = p_liga and activa and p_modalidad = any (modalidades);
  if not found then raise exception 'modalidad_no_disponible'; end if;
  if p_modalidad = 'ultimo_en_pie' then
    if coalesce(p_eleccion, '') not in ('general', 'propia') or coalesce(p_dificultad, '') not in ('normal', 'dificil')
       or (p_dificultad = 'dificil' and p_eleccion <> 'propia') then raise exception 'reglas_invalidas'; end if;
    if p_vidas is null or p_vidas not between 1 and 5 then raise exception 'vidas_invalidas'; end if;
    if p_arranca is not null then
      -- La edición en curso: una jornada regular de la temporada vigente que todavía no cierra.
      select j.temporada_id into v_temporada from public.jornadas j join public.temporadas t on t.id = j.temporada_id and t.vigente and t.liga_id = v_liga
      where j.id = p_arranca and j.tipo = 'regular'
        and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus = 'programado' and p.inicia_en > now());
      if not found then raise exception 'arranque_invalido'; end if;
      v_edicion := (select ed.numero from public.uep_ediciones ed where ed.id = public.uep_edicion_de_jornada(p_arranca));
    else
      -- La siguiente: tiene que ser la que se ofrece, nada más lejos.
      select o into v_op from jsonb_array_elements(public.temporadas_para_grupo(p_liga)) o
      where o->>'tipo' = 'siguiente' and (o->>'temporada_id')::int = p_temporada and (o->>'edicion')::smallint = p_edicion;
      if v_op is null then raise exception 'temporada_invalida'; end if;
      v_temporada := p_temporada; v_edicion := p_edicion;
      p_arranca := (select j.id from public.jornadas j where j.temporada_id = p_temporada and j.tipo = 'regular' and j.numero = (v_op->>'primera')::smallint);
    end if;
  else
    p_arranca := null; p_eleccion := 'general'; p_dificultad := 'normal'; p_vidas := 5;
  end if;
  insert into public.grupos (nombre, liga_id, modalidad, publico, admin_id, arranca_jornada_id, temporada_id, edicion, uep_eleccion, uep_dificultad, uep_vidas, con_ia)
  values (trim(p_nombre), v_liga, p_modalidad, p_publico, v_yo, p_arranca, v_temporada, v_edicion, p_eleccion, p_dificultad, p_vidas, p_eleccion = 'general')
  returning id, codigo into v_id, v_codigo;
  insert into public.grupo_miembros (grupo_id, usuario_id) values (v_id, v_yo);
  insert into public.ligas_usuario (usuario_id, liga_id) values (v_yo, v_liga) on conflict do nothing;
  return jsonb_build_object('id', v_id, 'codigo', v_codigo);
end;
$$;

drop function if exists public.editar_grupo(uuid, text, boolean, boolean);
create or replace function public.editar_grupo(p_grupo uuid, p_nombre text default null, p_publico boolean default null, p_con_ia boolean default null,
  p_vidas smallint default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_g public.grupos%rowtype;
begin
  select * into v_g from public.grupos where id = p_grupo and admin_id = (select auth.uid()) for update;
  if not found then raise exception 'no_administras'; end if;
  if p_nombre is not null and char_length(trim(p_nombre)) not between 3 and 40 then raise exception 'nombre_invalido'; end if;
  if p_con_ia and v_g.uep_eleccion = 'propia' then raise exception 'pronos_solo_general'; end if;
  if p_vidas is not null and p_vidas is distinct from v_g.uep_vidas then
    if v_g.modalidad <> 'ultimo_en_pie' or p_vidas not between 1 and 5 then raise exception 'vidas_invalidas'; end if;
    -- Hasta que empieza el primer partido de la jornada de arranque (reloj de Postgres); en espera, siempre.
    if not public.uep_vidas_editables(p_grupo) then raise exception 'grupo_empezado'; end if;
    insert into public.grupo_cambios (grupo_id, por_id, cambio, antes, despues) values (p_grupo, v_g.admin_id, 'vidas', v_g.uep_vidas, p_vidas);
  end if;
  update public.grupos set nombre = coalesce(trim(p_nombre), nombre), publico = coalesce(p_publico, publico), con_ia = coalesce(p_con_ia, con_ia),
         uep_vidas = coalesce(p_vidas, uep_vidas)
  where id = p_grupo;
end;
$$;

-- ── 5. Las lecturas mandan el total ──────────────────────────────────────────

create or replace function public.uep_grupo_tablero(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.*, ja.numero as arranca from public.grupos g left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo and g.modalidad = 'ultimo_en_pie' and public.es_miembro(g.id)
  ),
  yo as (select (select auth.uid()) as id),
  r as (select * from public.uep_grupo_rango(p_grupo)),
  jor as (
    select coalesce(
      (select j.id from public.jornadas j, r where j.id = public.uep_jornada(r.temporada_id) and j.numero between r.desde and r.hasta),
      (select g.arranca_jornada_id from g where (select max(p.inicia_en) from public.partidos p where p.jornada_id = g.arranca_jornada_id) > now())) as id
  ),
  d as (select * from public.uep_desde_en_grupo(p_grupo, (select id from yo))),
  v as (select * from public.uep_vidas_en_grupo(p_grupo, (select id from yo), (select desde from d))),
  mia as (
    select e.*, p.inicia_en <= now() or p.estatus <> 'programado' as empezo from public.uep_elecciones_grupo e join public.partidos p on p.id = e.partido_id
    where e.grupo_id = p_grupo and e.usuario_id = (select id from yo) and e.jornada_id = (select id from jor) and not e.anulada
  ),
  u as (select * from public.uep_usados_grupo(p_grupo, (select id from yo))),
  veto as (
    select ve.jornada_id, ve.equipo_id, ve.creado_en, pe.equipo_id as repitio, jr.numero as jornada_repetido
    from public.uep_vetos ve join public.uep_elecciones_grupo pe on pe.id = ve.eleccion_id join public.jornadas jr on jr.id = pe.jornada_id
    where ve.grupo_id = p_grupo and ve.usuario_id = (select id from yo) and ve.jornada_id = (select id from jor)
  )
  select case when exists (select 1 from g) then jsonb_build_object(
    'eleccion', g.uep_eleccion, 'dificultad', g.uep_dificultad, 'vidas_total', g.uep_vidas,
    'estado', case when g.arranca_jornada_id is null then 'en_espera' when coalesce((select vidas from v), g.uep_vidas) = 0 then 'fuera'
                   when (select id from jor) is null then 'terminado' else 'jugando' end,
    'temporada', (select jsonb_build_object('id', t.id, 'nombre', t.nombre, 'inicia', t.inicia) from public.temporadas t where t.id = g.temporada_id),
    'jornada_id', (select id from jor),
    'vidas', (select vidas from v), 'diferencia', (select diferencia from v), 'oficial', coalesce((select oficial from d), true),
    'elegido', (select jsonb_build_object('partido_id', mia.partido_id, 'equipo_id', mia.equipo_id,
                                          -- Memoria: el repetido se descubre al empezar su partido.
                                          'repetida', case when mia.empezo then mia.repetida else false end) from mia),
    'usados', case when g.uep_eleccion = 'propia' and g.uep_dificultad = 'normal' then
                coalesce((select jsonb_agg(jsonb_build_object('equipo_id', e.equipo_id, 'jornada', j.numero) order by j.numero)
                          from public.uep_elecciones_grupo e join public.jornadas j on j.id = e.jornada_id, u
                          where e.grupo_id = p_grupo and e.usuario_id = (select id from yo) and not e.anulada and e.ciclo = u.ciclo
                            and e.jornada_id <> coalesce((select id from jor), 0)), '[]'::jsonb) end,
    'vetado', case when g.uep_dificultad = 'dificil' then public.uep_veto_de(p_grupo, (select id from yo), (select id from jor)) end,
    'castigo', (select jsonb_build_object('repitio', veto.repitio, 'jornada', veto.jornada_repetido, 'vetado', veto.equipo_id) from veto)
  ) end
  from g;
$$;

create or replace function public.grupo_uep(p_grupo uuid, p_jornada integer default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.id, g.uep_eleccion, g.uep_dificultad, g.uep_vidas, g.arranca_jornada_id is null as en_espera,
           coalesce(g.temporada_id, ja.temporada_id) as temporada_id,
           -- Antes de que arranque el grupo, su jornada es la de arranque, no la que se juega hoy.
           coalesce(p_jornada, (select j.id from public.jornadas j where j.id = public.uep_jornada(ja.temporada_id) and j.numero >= ja.numero), g.arranca_jornada_id) as jornada_id,
           coalesce((select j.id from public.jornadas j where j.id = public.uep_jornada(ja.temporada_id) and j.numero >= ja.numero), g.arranca_jornada_id) as actual
    from public.grupos g left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo and g.modalidad = 'ultimo_en_pie' and public.grupo_visible(g.id)
  ),
  el as (
    select e.usuario_id, e.partido_id, e.equipo_id, e.anulada from public.uep_elecciones e, g
    where g.uep_eleccion = 'general' and e.jornada_id = g.jornada_id and not e.anulada
    union all
    select e.usuario_id, e.partido_id, e.equipo_id, e.anulada from public.uep_elecciones_grupo e, g
    where g.uep_eleccion = 'propia' and e.grupo_id = g.id and e.jornada_id = g.jornada_id and not e.anulada
      -- Memoria: en Difícil, el historial no se ve; ni el propio.
      and (g.uep_dificultad = 'normal' or g.jornada_id = g.actual)
  ),
  filas as (
    select ge.id, ge.usuario, ge.es_ia, ge.semilla, d.oficial, d.desde, v.vidas, v.diferencia,
           el.partido_id as eleccion, p.inicia_en, p.estatus,
           (ge.id = (select auth.uid()) or p.inicia_en <= now()) as vis,
           eq.abreviatura, eq.color_primario, eq.color_secundario, eq.patron,
           case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end as mios,
           case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end as suyos, p.minuto
    from g cross join lateral public.grupo_gente(g.id) ge
    left join lateral public.uep_desde_en_grupo(g.id, ge.id) d on true
    left join lateral public.uep_vidas_en_grupo(g.id, ge.id, d.desde) v on true
    left join el on el.usuario_id = ge.id
    left join public.partidos p on p.id = el.partido_id
    left join public.equipos eq on eq.id = el.equipo_id
  ),
  orden as (select f.*, rank() over (partition by coalesce(f.oficial, true) order by coalesce(f.vidas, (select uep_vidas from g)) desc, coalesce(f.diferencia, 0) desc)::int as puesto from filas f)
  select case when exists (select 1 from g) then jsonb_build_object(
    'jornada_id', (select jornada_id from g),
    'eleccion', (select uep_eleccion from g), 'dificultad', (select uep_dificultad from g), 'en_espera', (select en_espera from g),
    'vidas_total', (select uep_vidas from g),
    'oculta', (select uep_dificultad = 'dificil' and jornada_id is distinct from actual from g),
    'filas', coalesce((select jsonb_agg(jsonb_build_object(
        'puesto', o.puesto, 'usuario', o.usuario, 'es_ia', o.es_ia, 'semilla', o.semilla, 'soy_yo', o.id = (select auth.uid()), 'oficial', coalesce(o.oficial, true),
        'vidas', coalesce(o.vidas, (select uep_vidas from g)), 'compradas', 0, 'eligio', o.eleccion is not null, 'juega_en', o.inicia_en,
        'equipo', case when o.vis then o.abreviatura end, 'equipo_c1', case when o.vis then o.color_primario end,
        'equipo_c2', case when o.vis then o.color_secundario end, 'equipo_patron', case when o.vis then o.patron end,
        'estatus', case when o.vis then o.estatus end, 'mios', case when o.vis then o.mios end, 'suyos', case when o.vis then o.suyos end,
        'minuto', case when o.vis then o.minuto end) order by coalesce(o.oficial, true) desc, o.puesto, o.usuario) from orden o), '[]'::jsonb)
  ) end;
$$;

drop function if exists public.mis_grupos();
create function public.mis_grupos()
returns table (id uuid, nombre text, liga_clave text, liga text, deporte text, modalidad public.modalidad, publico boolean, favorito boolean, soy_admin boolean,
               miembros integer, puesto integer, puntos integer, vidas integer, oficial boolean, lider text, pendientes integer,
               uep_eleccion text, uep_dificultad text, en_espera boolean, temporada text, uep_vidas smallint)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  mios as (
    select g.*, m.favorito, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte,
           case when g.modalidad = 'ultimo_en_pie' then coalesce(g.temporada_id, ja.temporada_id) else t.id end as temp_id
    from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id
    join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where m.usuario_id = (select id from yo)
  ),
  filas as (
    select mi.id as grupo_id, ge.id as usuario_id, ge.usuario,
           coalesce(pt.puntos, 0) as puntos, coalesce(pt.exactos, 0) as exactos, v.vidas, v.diferencia, dd.oficial
    from mios mi cross join lateral public.grupo_gente(mi.id) ge
    left join public.puntajes_temporada pt on mi.modalidad = 'quiniela' and pt.usuario_id = ge.id and pt.temporada_id = mi.temp_id
    left join lateral public.uep_desde_en_grupo(mi.id, ge.id) dd on mi.modalidad = 'ultimo_en_pie'
    left join lateral public.uep_vidas_en_grupo(mi.id, ge.id, dd.desde) v on mi.modalidad = 'ultimo_en_pie'
  ),
  orden as (
    select f.*, rank() over (partition by f.grupo_id, coalesce(f.oficial, true)
                             order by coalesce(f.vidas, 0) desc, coalesce(f.diferencia, 0) desc, f.puntos desc, f.exactos desc)::int as puesto
    from filas f
  )
  select mi.id, mi.nombre, mi.liga_clave, mi.liga_nombre, mi.deporte, mi.modalidad, mi.publico, mi.favorito, mi.admin_id = (select id from yo),
         (select count(*)::int from public.grupo_miembros m where m.grupo_id = mi.id),
         o.puesto, o.puntos, o.vidas, coalesce(o.oficial, true),
         (select o2.usuario from orden o2 where o2.grupo_id = mi.id and coalesce(o2.oficial, true) order by o2.puesto, o2.usuario limit 1),
         case when mi.modalidad = 'quiniela' then
           (select count(*)::int from public.partidos p
             where p.jornada_id = public.jornada_en_curso(mi.temp_id) and p.estatus = 'programado' and p.inicia_en > now()
               and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = (select id from yo)))
         when mi.arranca_jornada_id is null then 0
         else
           (case when coalesce(o.vidas, mi.uep_vidas) > 0 and exists (select 1 from public.partidos p where p.jornada_id = public.uep_jornada(mi.temp_id) and p.estatus = 'programado' and p.inicia_en > now())
                  and not exists (select 1 from public.uep_elecciones e where mi.uep_eleccion = 'general' and e.usuario_id = (select id from yo) and e.jornada_id = public.uep_jornada(mi.temp_id) and not e.anulada)
                  and not exists (select 1 from public.uep_elecciones_grupo e where mi.uep_eleccion = 'propia' and e.grupo_id = mi.id and e.usuario_id = (select id from yo) and e.jornada_id = public.uep_jornada(mi.temp_id) and not e.anulada)
                 then 1 else 0 end)
         end,
         mi.uep_eleccion, mi.uep_dificultad, mi.modalidad = 'ultimo_en_pie' and mi.arranca_jornada_id is null,
         (select t.nombre from public.temporadas t where t.id = mi.temp_id),
         case when mi.modalidad = 'ultimo_en_pie' then mi.uep_vidas end
  from mios mi left join orden o on o.grupo_id = mi.id and o.usuario_id = (select id from yo)
  order by mi.favorito desc, mi.creado_en;
$$;

drop function if exists public.grupos_publicos();
create function public.grupos_publicos()
returns table (id uuid, nombre text, liga text, liga_clave text, modalidad public.modalidad, miembros integer,
               uep_eleccion text, uep_dificultad text, en_espera boolean, temporada text, uep_vidas smallint)
language sql stable security definer set search_path = '' as $$
  select g.id, g.nombre, l.nombre, l.clave, g.modalidad, x.n, g.uep_eleccion, g.uep_dificultad,
         g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null, t.nombre,
         case when g.modalidad = 'ultimo_en_pie' then g.uep_vidas end
  from public.grupos g join public.ligas l on l.id = g.liga_id and l.activa
  left join public.temporadas t on t.id = g.temporada_id
  cross join lateral (select count(*)::int as n from public.grupo_miembros m where m.grupo_id = g.id) x
  where g.publico and x.n < 100 and not public.es_miembro(g.id)
    and not public.grupo_vetado(g.id, (select auth.uid()))
    and (g.modalidad <> 'ultimo_en_pie' or g.arranca_jornada_id is null
         or exists (select 1 from public.partidos p where p.jornada_id = g.arranca_jornada_id and p.estatus = 'programado' and p.inicia_en > now()))
  order by exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())) desc, x.n desc, g.creado_en
  limit 50;
$$;

create or replace function public.grupo_por_codigo(p_codigo text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'liga_clave', l.clave, 'modalidad', g.modalidad,
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'admin', (select pf.usuario from public.perfiles pf where pf.id = g.admin_id),
    'ya_soy', public.es_miembro(g.id),
    'vetado', public.grupo_vetado(g.id, (select auth.uid())),
    'juego_la_liga', exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())),
    'uep_eleccion', g.uep_eleccion, 'uep_dificultad', g.uep_dificultad,
    'uep_vidas', case when g.modalidad = 'ultimo_en_pie' then g.uep_vidas end,
    'en_espera', g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null,
    'temporada', (select t.nombre from public.temporadas t where t.id = g.temporada_id))
  from public.grupos g join public.ligas l on l.id = g.liga_id
  where g.codigo = upper(trim(p_codigo));
$$;

create or replace function public.grupo_abierto(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.*, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte,
           case when g.modalidad = 'ultimo_en_pie' then coalesce(g.temporada_id, ja.temporada_id) else t.id end as temp_id,
           ja.numero as arranca_num,
           g.admin_id = (select auth.uid()) as soy_admin
    from public.grupos g join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo and public.grupo_visible(g.id)
  )
  select jsonb_build_object(
    'id', g.id, 'nombre', g.nombre, 'liga', g.liga_nombre, 'liga_clave', g.liga_clave, 'deporte', g.deporte, 'modalidad', g.modalidad,
    'publico', g.publico, 'con_ia', g.con_ia,
    'uep_eleccion', g.uep_eleccion, 'uep_dificultad', g.uep_dificultad,
    'uep_vidas', case when g.modalidad = 'ultimo_en_pie' then g.uep_vidas end,
    'vidas_editables', case when g.modalidad = 'ultimo_en_pie' and g.soy_admin then public.uep_vidas_editables(g.id) end,
    'en_espera', g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null,
    'temporada', (select jsonb_build_object('id', t.id, 'nombre', t.nombre, 'inicia', t.inicia, 'edicion', g.edicion,
                                            'ediciones', (select l.uep_ediciones from public.ligas l where l.id = g.liga_id))
                  from public.temporadas t where t.id = g.temp_id),
    'soy_miembro', public.es_miembro(g.id), 'soy_admin', g.soy_admin,
    'favorito', coalesce((select m.favorito from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = (select auth.uid())), false),
    -- El código es la llave: solo lo ven los miembros.
    'codigo', case when public.es_miembro(g.id) then g.codigo end,
    'arranca', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre) from public.jornadas j where j.id = g.arranca_jornada_id),
    'en_curso', case when g.modalidad = 'ultimo_en_pie' then coalesce((select j.id from public.jornadas j where j.id = public.uep_jornada(g.temp_id) and j.numero >= g.arranca_num), g.arranca_jornada_id) else public.jornada_en_curso(g.temp_id) end,
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) order by j.numero)
                          from public.jornadas j
                          where j.temporada_id = g.temp_id
                            and case when g.modalidad = 'ultimo_en_pie' then j.tipo = 'regular' and j.numero >= g.arranca_num
                                       and j.numero <= coalesce((select ed.ultima from public.uep_ediciones ed where ed.temporada_id = g.temp_id and ed.numero = g.edicion), 999)
                                     else j.cuenta_para_tabla end), '[]'::jsonb),
    -- Los candados solo viajan a quien administra: a nadie más le sirven.
    'miembros', coalesce((select jsonb_agg(jsonb_build_object('usuario', ge.usuario, 'es_ia', ge.es_ia, 'semilla', ge.semilla, 'es_admin', ge.es_admin, 'soy_yo', ge.id = (select auth.uid()),
                                             'protegido', case when g.soy_admin then coalesce(c.protegido, false) end,
                                             'inactivo', case when g.soy_admin then coalesce(c.inactivo, false) end)
                                           order by ge.es_admin desc, ge.es_ia, ge.unido_en)
                          from public.grupo_gente(g.id) ge
                          left join public.grupo_candados(g.id) c on g.soy_admin and c.usuario_id = ge.id), '[]'::jsonb),
    -- Quién sacó a quién y por qué: a la vista de todos los miembros.
    'movimientos', case when public.es_miembro(g.id) then coalesce((
        select jsonb_agg(jsonb_build_object('usuario', pu.usuario, 'por', pp.usuario, 'motivo', x.motivo, 'fecha', x.creado_en, 'vetado', x.levantado_en is null) order by x.creado_en desc)
        from (select * from public.grupo_expulsiones y where y.grupo_id = g.id order by y.creado_en desc limit 30) x
        join public.perfiles pu on pu.id = x.usuario_id left join public.perfiles pp on pp.id = x.por_id), '[]'::jsonb)
      else '[]'::jsonb end,
    -- Los cambios de reglas (las vidas), también a la vista de todos los miembros.
    'cambios', case when public.es_miembro(g.id) then coalesce((
        select jsonb_agg(jsonb_build_object('cambio', c.cambio, 'por', pp.usuario, 'antes', c.antes, 'despues', c.despues, 'fecha', c.creado_en) order by c.creado_en desc)
        from (select * from public.grupo_cambios y where y.grupo_id = g.id order by y.creado_en desc limit 30) c
        left join public.perfiles pp on pp.id = c.por_id), '[]'::jsonb)
      else '[]'::jsonb end
  ) from g;
$$;

-- ── 6. Permisos ───────────────────────────────────────────────────────────────

revoke all on function public.uep_vidas_editables(uuid), public.uep_vidas_grupo(uuid, uuid, smallint), public.uep_vidas_en_grupo(uuid, uuid, smallint),
  public.uep_vivo_en_grupo(uuid, integer), public.uep_desde_grupos(uuid, integer), public.uep_pronos_vivo_en_grupo(integer, smallint),
  public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text, smallint),
  public.editar_grupo(uuid, text, boolean, boolean, smallint), public.uep_grupo_tablero(uuid), public.grupo_uep(uuid, integer),
  public.mis_grupos(), public.grupos_publicos(), public.grupo_por_codigo(text), public.grupo_abierto(uuid)
  from public, anon, authenticated;
grant execute on function public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text, smallint),
  public.editar_grupo(uuid, text, boolean, boolean, smallint), public.uep_grupo_tablero(uuid), public.grupo_uep(uuid, integer),
  public.mis_grupos(), public.grupos_publicos(), public.grupo_por_codigo(text), public.grupo_abierto(uuid)
  to authenticated;

-- ── Verificación ──────────────────────────────────────────────────────────────
select (select count(*) from public.grupos where uep_vidas <> 5) as grupos_no_5,
       (select relrowsecurity from pg_class where oid = 'public.grupo_cambios'::regclass) as cambios_con_rls,
       to_regprocedure('public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text)') is null as crear_viejo_fuera,
       to_regprocedure('public.editar_grupo(uuid, text, boolean, boolean)') is null as editar_viejo_fuera,
       has_function_privilege('authenticated', 'public.editar_grupo(uuid, text, boolean, boolean, smallint)', 'execute') as app_edita,
       not has_function_privilege('authenticated', 'public.uep_vidas_editables(uuid)', 'execute') as editables_cerrada,
       not has_function_privilege('anon', 'public.mis_grupos()', 'execute') as anon_fuera;
