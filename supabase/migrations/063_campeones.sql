-- 063 · Campeones de temporada: la base.
--
-- Artefacto 62 (docs/etapa-6/62-campeones/), decisiones.md §10. Elegido por Braulio el 14 de
-- diciembre de 2026 a las 11:17 de CDMX:
--   · D4: hay título con al menos 5 personas en el país y 3 en el grupo (personas: sin Pronos,
--     sin la cuenta de revisión ni cuentas internas, y con puntos en esa temporada).
--   · D5: Pronos conserva su lugar en el podio; el título y la pieza son solo de personas. Si
--     Pronos termina primero, el título es de la persona mejor colocada.
--   · D6: se corona 12 horas después de calificado el último partido de la última ronda.
--   · El anillo (país) y el trofeo (grupo) los entrega la coronación; el anillo automático de
--     la 025 quedó apagado con la 062 y se queda así.
--   · Último en pie y Fantasy solo coronan ediciones jugadas por completo. Sus coronaciones
--     llegan en una migración propia antes de mayo de 2027 (ninguna edición completa termina
--     antes); esta tabla ya los admite.
--
-- Qué hace:
--   1. perfiles_privado.cuenta_interna (y la de prueba de Braulio marcada).
--   2. config: campeones_minimo_pais, campeones_minimo_grupo, campeones_espera_horas.
--   3. campeones: el podio de cada ámbito, que no se edita nunca (un disparador lo impide).
--   4. coronaciones: cuándo y cómo se coronó cada temporada y juego (una vez).
--   5. ceremonias: qué vio cada quien (D1: Telón y luego «Tu temporada»; si se la salta, sale
--      una segunda vez y ya).
--   6. temporada_lista_para_coronar, coronar_quiniela, coronar_pendientes (servidor/panel).
--   7. Lecturas para la app: mi_ceremonia, ceremonia_vista, campeones_liga, salon_de_la_fama.
--
-- Idempotente. Las reglas viven también en packages/reglas/src/campeones.ts (gemelo).

do $$ begin
  if to_regclass('public.puntajes_temporada') is null or to_regclass('public.perfiles_privado') is null
     or to_regprocedure('public.grupo_gente(uuid)') is null or to_regprocedure('public.pronos_id()') is null
     or to_regprocedure('public.admin_ok()') is null or to_regclass('public.uep_ediciones') is null then
    raise exception 'Proyecto equivocado: faltan puntajes_temporada, grupo_gente, pronos_id o admin_ok. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Cuentas internas ─────────────────────────────────────────────────────
alter table public.perfiles_privado add column if not exists cuenta_interna boolean not null default false;
-- La cuenta de prueba de Braulio juega pero no corona ni cuenta para el mínimo.
update public.perfiles_privado pp set cuenta_interna = true
from public.perfiles p where p.id = pp.id and p.usuario = 'brauliorobles23prueb' and not pp.cuenta_interna;

create or replace function public.cuenta_compite(p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select not p.es_ia and not coalesce(pp.cuenta_interna, false) and not coalesce(pp.es_revision, false)
                   from public.perfiles p left join public.perfiles_privado pp on pp.id = p.id where p.id = p_usuario), false);
$$;

-- ── 2. Config ───────────────────────────────────────────────────────────────
insert into public.config (clave, valor, nota) values
  ('campeones_minimo_pais', '5', 'Personas con puntos en un país para que haya campeón (D4, 14 dic 2026)'),
  ('campeones_minimo_grupo', '3', 'Personas con puntos en un grupo para que haya campeón (D4, 14 dic 2026)'),
  ('campeones_espera_horas', '12', 'Horas tras calificar el último partido antes de coronar (D6, 14 dic 2026)')
on conflict (clave) do nothing;

-- ── 3. Campeones ────────────────────────────────────────────────────────────
create table if not exists public.campeones (
  id bigint generated always as identity primary key,
  temporada_id integer not null references public.temporadas,
  juego text not null check (juego in ('quiniela', 'ultimo_en_pie', 'fantasy')),
  ambito text not null check (ambito in ('pais', 'grupo')),
  pais_codigo char(2) references public.paises,
  grupo_id uuid references public.grupos on delete cascade,
  edicion_id integer references public.uep_ediciones,
  usuario_id uuid not null references public.perfiles on delete cascade,
  lugar smallint not null check (lugar between 1 and 3),
  titulo boolean not null default false,
  puntos integer, exactos integer, resultados integer, vidas smallint,
  participantes integer not null,
  coronado_en timestamptz not null default now(),
  check ((ambito = 'pais') = (pais_codigo is not null) and (ambito = 'grupo') = (grupo_id is not null))
);
create unique index if not exists campeones_uno on public.campeones
  (temporada_id, juego, ambito, coalesce(pais_codigo, ''), coalesce(grupo_id::text, ''), coalesce(edicion_id, 0), usuario_id);
create unique index if not exists campeones_un_titulo on public.campeones
  (temporada_id, juego, ambito, coalesce(pais_codigo, ''), coalesce(grupo_id::text, ''), coalesce(edicion_id, 0)) where titulo;
create index if not exists campeones_usuario on public.campeones (usuario_id) where titulo;

-- Un podio no se edita. Borrar solo ocurre en cascada (cuenta o grupo borrados).
create or replace function public.campeones_inmutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'campeones_inmutable';
end $$;
drop trigger if exists campeones_inmutable on public.campeones;
create trigger campeones_inmutable before update on public.campeones for each row execute function public.campeones_inmutable();

alter table public.campeones enable row level security;
drop policy if exists lectura_con_sesion on public.campeones;
create policy lectura_con_sesion on public.campeones for select to authenticated using (true);

-- ── 4. Coronaciones ─────────────────────────────────────────────────────────
create table if not exists public.coronaciones (
  temporada_id integer not null references public.temporadas,
  juego text not null check (juego in ('quiniela', 'ultimo_en_pie', 'fantasy')),
  edicion_id integer references public.uep_ediciones,
  coronada_en timestamptz not null default now(),
  por text not null check (por in ('automatica', 'panel')),
  resumen jsonb not null default '{}'::jsonb
);
create unique index if not exists coronaciones_una on public.coronaciones (temporada_id, juego, coalesce(edicion_id, 0));
alter table public.coronaciones enable row level security;
drop policy if exists lectura_con_sesion on public.coronaciones;
create policy lectura_con_sesion on public.coronaciones for select to authenticated using (true);

-- ── 5. Ceremonias vistas ────────────────────────────────────────────────────
create table if not exists public.ceremonias (
  usuario_id uuid not null references public.perfiles on delete cascade,
  temporada_id integer not null references public.temporadas,
  juego text not null default 'quiniela',
  telon_visto_en timestamptz,
  temporada_vista_en timestamptz,   -- terminó «Tu temporada»
  saltos smallint not null default 0, -- veces que se la saltó (a la segunda ya no sale)
  primary key (usuario_id, temporada_id, juego)
);
alter table public.ceremonias enable row level security;
drop policy if exists la_mia on public.ceremonias;
create policy la_mia on public.ceremonias for select to authenticated using (usuario_id = (select auth.uid()));

-- ── 6. Coronar ──────────────────────────────────────────────────────────────

-- La última ronda de la temporada: Final (Liga MX, Champions), Super Bowl (NFL) o la jornada
-- regular más alta en las ligas sin liguilla (38). Devuelve desde cuándo se puede coronar
-- (calificado el último de sus partidos + la espera) o null si todavía no.
create or replace function public.temporada_lista_para_coronar(p_temporada integer)
returns timestamptz language sql stable security definer set search_path = '' as $$
  with t as (select t.id, l.clave from public.temporadas t join public.ligas l on l.id = t.liga_id where t.id = p_temporada),
  ultima as (
    select j.id from public.jornadas j, t
    where j.temporada_id = t.id and case
      when t.clave in ('liga-mx', 'champions') then j.tipo = 'eliminatoria' and j.nombre = 'Final'
      when t.clave = 'nfl' then j.nombre = 'Super Bowl'
      else j.tipo = 'regular' and j.numero = 38 end
  ),
  pend as (
    select count(*) filter (where p.estatus in ('programado', 'en_curso', 'pospuesto')) as faltan,
           count(*) filter (where p.estatus = 'final') as finales,
           max(p.calificado_en) as ultimo
    from public.partidos p join public.jornadas j on j.id = p.jornada_id where j.temporada_id = p_temporada
  )
  select (select ultimo from pend) + make_interval(hours => coalesce((select (valor #>> '{}')::int from public.config where clave = 'campeones_espera_horas'), 12))
  where exists (select 1 from ultima)
    and not exists (select 1 from public.partidos p where p.jornada_id in (select id from ultima) and p.estatus <> 'final' and p.estatus <> 'cancelado')
    and (select faltan from pend) = 0 and (select finales from pend) > 0;
$$;

-- El orden de la quiniela: puntos, exactos, resultados, quien envió antes (las reglas de la casa).
create or replace function public.coronar_quiniela(p_temporada integer, p_por text default 'automatica')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_min_pais int := coalesce((select (valor #>> '{}')::int from public.config where clave = 'campeones_minimo_pais'), 5);
  v_min_grupo int := coalesce((select (valor #>> '{}')::int from public.config where clave = 'campeones_minimo_grupo'), 3);
  v_termina date; v_liga smallint; n_pais int := 0; n_grupo int := 0; r jsonb;
begin
  if exists (select 1 from public.coronaciones where temporada_id = p_temporada and juego = 'quiniela') then
    return jsonb_build_object('ya', true);
  end if;
  if p_por = 'automatica' and coalesce(public.temporada_lista_para_coronar(p_temporada) > now(), true) then
    return jsonb_build_object('lista', false);
  end if;
  select t.termina, t.liga_id into v_termina, v_liga from public.temporadas t where t.id = p_temporada;

  -- País: el podio de cada país con al menos v_min_pais personas que compiten.
  with filas as (
    select pt.usuario_id, p.pais_codigo, p.es_ia, public.cuenta_compite(pt.usuario_id) as compite,
           pt.puntos, pt.exactos, pt.resultados, pt.primera_prediccion_en, p.creado_en
    from public.puntajes_temporada pt join public.perfiles p on p.id = pt.usuario_id
    join public.paises pa on pa.codigo = p.pais_codigo and pa.activo
    where pt.temporada_id = p_temporada and pt.puntos > 0
  ),
  aptos as (select pais_codigo, count(*) filter (where compite) as personas from filas group by pais_codigo having count(*) filter (where compite) >= v_min_pais),
  orden as (
    select f.*, pa.personas,
           row_number() over (partition by f.pais_codigo order by f.puntos desc, f.exactos desc, f.resultados desc,
                              f.primera_prediccion_en asc nulls last, f.creado_en asc) as lugar,
           row_number() over (partition by f.pais_codigo, f.compite order by f.puntos desc, f.exactos desc, f.resultados desc,
                              f.primera_prediccion_en asc nulls last, f.creado_en asc) as lugar_persona
    from filas f join aptos pa using (pais_codigo)
    where f.compite or f.es_ia
  ),
  ins as (
    insert into public.campeones (temporada_id, juego, ambito, pais_codigo, usuario_id, lugar, titulo, puntos, exactos, resultados, participantes)
    select p_temporada, 'quiniela', 'pais', o.pais_codigo, o.usuario_id, o.lugar,
           o.compite and o.lugar_persona = 1, o.puntos, o.exactos, o.resultados, o.personas
    from orden o
    -- el podio (1–3) y, si Pronos está en él, también la persona mejor colocada para el título
    where o.lugar <= 3 or (o.compite and o.lugar_persona = 1)
    on conflict do nothing
    returning 1
  )
  select count(*) into n_pais from ins;

  -- Grupos de quiniela de la liga, creados antes de que acabara la temporada.
  with gente as (
    select g.id as grupo_id, ge.id as usuario_id, ge.es_ia, public.cuenta_compite(ge.id) as compite,
           pt.puntos, pt.exactos, pt.resultados, pt.primera_prediccion_en, p.creado_en
    from public.grupos g
    cross join lateral public.grupo_gente(g.id) ge
    join public.perfiles p on p.id = ge.id
    join public.puntajes_temporada pt on pt.usuario_id = ge.id and pt.temporada_id = p_temporada and pt.puntos > 0
    where g.liga_id = v_liga and g.modalidad = 'quiniela' and g.archivado_en is null
      and g.creado_en::date <= coalesce(v_termina, current_date)
  ),
  aptos as (select grupo_id, count(*) filter (where compite) as personas from gente group by grupo_id having count(*) filter (where compite) >= v_min_grupo),
  orden as (
    select x.*, gr.personas,
           row_number() over (partition by x.grupo_id order by x.puntos desc, x.exactos desc, x.resultados desc,
                              x.primera_prediccion_en asc nulls last, x.creado_en asc) as lugar,
           row_number() over (partition by x.grupo_id, x.compite order by x.puntos desc, x.exactos desc, x.resultados desc,
                              x.primera_prediccion_en asc nulls last, x.creado_en asc) as lugar_persona
    from gente x join aptos gr using (grupo_id)
    where x.compite or x.es_ia
  ),
  ins as (
    insert into public.campeones (temporada_id, juego, ambito, grupo_id, usuario_id, lugar, titulo, puntos, exactos, resultados, participantes)
    select p_temporada, 'quiniela', 'grupo', o.grupo_id, o.usuario_id, o.lugar,
           o.compite and o.lugar_persona = 1, o.puntos, o.exactos, o.resultados, o.personas
    from orden o where o.lugar <= 3 or (o.compite and o.lugar_persona = 1)
    on conflict do nothing
    returning 1
  )
  select count(*) into n_grupo from ins;

  -- Las piezas: anillo al título de país, trofeo al de grupo. Lo ganado no se quita.
  insert into public.inventario (usuario_id, articulo_id)
  select distinct c.usuario_id, a.id from public.campeones c
  join public.articulos a on a.clave = case c.ambito when 'pais' then 'anillo' else 'trofeo' end and a.activo
  where c.temporada_id = p_temporada and c.juego = 'quiniela' and c.titulo
  on conflict do nothing;

  r := jsonb_build_object('podio_pais', n_pais, 'podio_grupo', n_grupo,
         'titulos', (select count(*) from public.campeones where temporada_id = p_temporada and juego = 'quiniela' and titulo));
  insert into public.coronaciones (temporada_id, juego, por, resumen) values (p_temporada, 'quiniela', p_por, r);
  return r;
end $$;

-- La llama la ingesta completa (cada 6 horas). Corona todo lo que ya cumplió su espera.
create or replace function public.coronar_pendientes()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t record; r jsonb := '{}'::jsonb;
begin
  for t in
    select tt.id from public.temporadas tt
    where not exists (select 1 from public.coronaciones c where c.temporada_id = tt.id and c.juego = 'quiniela')
      and public.temporada_lista_para_coronar(tt.id) <= now()
  loop
    r := r || jsonb_build_object(t.id::text, public.coronar_quiniela(t.id, 'automatica'));
  end loop;
  return r;
end $$;

-- El botón «Coronar» del panel: no espera las 12 horas, pero sí exige la última ronda terminada.
create or replace function public.admin_coronar(p_temporada integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.admin_ok() then raise exception 'sin_permiso'; end if;
  if public.temporada_lista_para_coronar(p_temporada) is null then raise exception 'temporada_sin_terminar'; end if;
  return public.coronar_quiniela(p_temporada, 'panel');
end $$;

-- ── 7. Lecturas para la app ─────────────────────────────────────────────────

-- La ceremonia que me toca ver (la más reciente de mis ligas, hasta la jornada 3 del torneo
-- siguiente). paso: 'telon' (nunca la vi), 'temporada' (vi el Telón y me salté «Tu temporada»
-- una vez), o null.
create or replace function public.mi_ceremonia()
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  cand as (
    select c.temporada_id, t.nombre as temporada, l.clave as liga, l.nombre as liga_nombre, c.coronada_en,
           ce.telon_visto_en, ce.temporada_vista_en, coalesce(ce.saltos, 0) as saltos
    from public.coronaciones c
    join public.temporadas t on t.id = c.temporada_id join public.ligas l on l.id = t.liga_id
    left join public.ceremonias ce on ce.usuario_id = (select id from yo) and ce.temporada_id = c.temporada_id and ce.juego = c.juego
    where c.juego = 'quiniela'
      and exists (select 1 from public.puntajes_temporada pt where pt.usuario_id = (select id from yo) and pt.temporada_id = c.temporada_id)
      -- hasta la jornada 3 del torneo siguiente de esa liga
      and not exists (select 1 from public.temporadas t2 join public.jornadas j on j.temporada_id = t2.id
                      join public.partidos p on p.jornada_id = j.id
                      where t2.liga_id = t.liga_id and t2.inicia > t.inicia and j.tipo = 'regular' and j.numero = 3 and p.estatus = 'final')
      and ce.temporada_vista_en is null and coalesce(ce.saltos, 0) < 2
    order by c.coronada_en desc limit 1
  ),
  yo_t as (
    select pt.* from public.puntajes_temporada pt, cand where pt.usuario_id = (select id from yo) and pt.temporada_id = cand.temporada_id
  ),
  pais as (
    select pt.usuario_id, rank() over (order by pt.puntos desc, pt.exactos desc, pt.resultados desc)::int as puesto, count(*) over ()::int as de
    from public.puntajes_temporada pt join public.perfiles p on p.id = pt.usuario_id, cand
    where pt.temporada_id = cand.temporada_id and p.pais_codigo = (select pais_codigo from yo) and pt.puntos > 0
  ),
  duelo as (
    select count(*) filter (where mio.puntos > suyo.puntos) as gane, count(*) filter (where mio.puntos < suyo.puntos) as perdi,
           sum(mio.puntos) as mios, sum(suyo.puntos) as suyos
    from public.puntajes_jornada mio
    join public.jornadas j on j.id = mio.jornada_id, cand
    join public.puntajes_jornada suyo on true
    where j.temporada_id = cand.temporada_id and mio.usuario_id = (select id from yo) and public.jornada_cerrada(j.id)
      and suyo.jornada_id = mio.jornada_id and suyo.usuario_id = public.pronos_id()
  ),
  mejor as (
    select j.nombre, pj.puntos from public.puntajes_jornada pj join public.jornadas j on j.id = pj.jornada_id, cand
    where j.temporada_id = cand.temporada_id and pj.usuario_id = (select id from yo) order by pj.puntos desc, j.numero limit 1
  )
  select case when exists (select 1 from cand) then jsonb_build_object(
    'temporada_id', cand.temporada_id, 'temporada', cand.temporada, 'liga', cand.liga, 'liga_nombre', cand.liga_nombre,
    'paso', case when cand.telon_visto_en is null then 'telon' else 'temporada' end,
    'podio', coalesce((select jsonb_agg(jsonb_build_object('lugar', c.lugar, 'usuario', pf.usuario, 'es_ia', pf.es_ia, 'semilla', b.semilla,
                                         'titulo', c.titulo, 'puntos', c.puntos, 'exactos', c.exactos) order by c.lugar, c.titulo desc)
                       from public.campeones c join public.perfiles pf on pf.id = c.usuario_id left join public.blobatares b on b.usuario_id = pf.id
                       where c.temporada_id = cand.temporada_id and c.juego = 'quiniela' and c.ambito = 'pais' and c.pais_codigo = (select pais_codigo from yo)), '[]'::jsonb),
    'soy_campeon', exists (select 1 from public.campeones c where c.temporada_id = cand.temporada_id and c.juego = 'quiniela' and c.titulo and c.usuario_id = (select id from yo)),
    'mio', jsonb_build_object(
      'puntos', (select puntos from yo_t), 'exactos', (select exactos from yo_t), 'resultados', (select resultados from yo_t),
      'puesto', (select puesto from pais where usuario_id = (select id from yo)), 'de', (select max(de) from pais),
      'mejor_jornada', (select jsonb_build_object('nombre', nombre, 'puntos', puntos) from mejor),
      'duelo', (select jsonb_build_object('gane', gane, 'perdi', perdi, 'mios', mios, 'suyos', suyos) from duelo)),
    'grupos', coalesce((select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'campeon', pf.usuario, 'puntos', c.puntos))
                        from public.campeones c join public.grupos g on g.id = c.grupo_id join public.perfiles pf on pf.id = c.usuario_id
                        where c.temporada_id = cand.temporada_id and c.juego = 'quiniela' and c.ambito = 'grupo' and c.titulo
                          and exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = (select id from yo))), '[]'::jsonb)
  ) end
  from cand right join (select 1) uno on true;
$$;

-- p_que: 'telon' (vio el Telón), 'temporada' (terminó «Tu temporada»), 'salto' (se la saltó).
create or replace function public.ceremonia_vista(p_temporada integer, p_que text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_que not in ('telon', 'temporada', 'salto') then raise exception 'paso_invalido'; end if;
  if not exists (select 1 from public.coronaciones where temporada_id = p_temporada and juego = 'quiniela') then raise exception 'sin_coronacion'; end if;
  insert into public.ceremonias (usuario_id, temporada_id, juego, telon_visto_en, temporada_vista_en, saltos)
  values (v_yo, p_temporada, 'quiniela', now(), case when p_que = 'temporada' then now() end, case when p_que = 'salto' then 1 else 0 end)
  on conflict (usuario_id, temporada_id, juego) do update set
    telon_visto_en = coalesce(public.ceremonias.telon_visto_en, now()),
    temporada_vista_en = case when p_que = 'temporada' then coalesce(public.ceremonias.temporada_vista_en, now()) else public.ceremonias.temporada_vista_en end,
    saltos = least(public.ceremonias.saltos + case when p_que = 'salto' then 1 else 0 end, 2);
end $$;

-- El sello (D2): los títulos de la última temporada coronada de una liga, para marcar filas
-- en las tablas del torneo siguiente (país de quien mira y sus grupos).
create or replace function public.campeones_liga(p_liga text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with ult as (
    select c.temporada_id from public.coronaciones c join public.temporadas t on t.id = c.temporada_id join public.ligas l on l.id = t.liga_id
    where l.clave = p_liga and c.juego = 'quiniela' order by t.inicia desc limit 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('usuario_id', c.usuario_id, 'ambito', c.ambito, 'pais', c.pais_codigo, 'grupo_id', c.grupo_id,
                                               'temporada', t.nombre)), '[]'::jsonb)
  from public.campeones c join public.temporadas t on t.id = c.temporada_id
  where c.temporada_id = (select temporada_id from ult) and c.juego = 'quiniela' and c.titulo;
$$;

-- El salón de la fama (D3): una tarjeta por temporada coronada de la liga, con el podio de mi
-- país, mi lugar y los campeones de mis grupos.
create or replace function public.salon_de_la_fama(p_liga text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  temps as (
    select t.id, t.nombre, t.inicia, c.coronada_en from public.coronaciones c join public.temporadas t on t.id = c.temporada_id
    join public.ligas l on l.id = t.liga_id where l.clave = p_liga and c.juego = 'quiniela'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'temporada_id', te.id, 'temporada', te.nombre, 'coronada_en', te.coronada_en,
    'podio', coalesce((select jsonb_agg(jsonb_build_object('lugar', c.lugar, 'usuario', pf.usuario, 'es_ia', pf.es_ia, 'semilla', b.semilla,
                                         'titulo', c.titulo, 'puntos', c.puntos) order by c.lugar, c.titulo desc)
                       from public.campeones c join public.perfiles pf on pf.id = c.usuario_id left join public.blobatares b on b.usuario_id = pf.id
                       where c.temporada_id = te.id and c.juego = 'quiniela' and c.ambito = 'pais' and c.pais_codigo = (select pais_codigo from yo)), '[]'::jsonb),
    'mio', (select jsonb_build_object('puntos', pt.puntos, 'puesto', (
              select count(*) + 1 from public.puntajes_temporada o join public.perfiles op on op.id = o.usuario_id
              where o.temporada_id = te.id and op.pais_codigo = (select pais_codigo from yo)
                and (o.puntos, o.exactos, o.resultados) > (pt.puntos, pt.exactos, pt.resultados)))
            from public.puntajes_temporada pt where pt.temporada_id = te.id and pt.usuario_id = (select id from yo)),
    'grupos', coalesce((select jsonb_agg(jsonb_build_object('grupo_id', g.id, 'grupo', g.nombre, 'campeon', pf.usuario, 'puntos', c.puntos))
                        from public.campeones c join public.grupos g on g.id = c.grupo_id join public.perfiles pf on pf.id = c.usuario_id
                        where c.temporada_id = te.id and c.juego = 'quiniela' and c.ambito = 'grupo' and c.titulo
                          and exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = (select id from yo))), '[]'::jsonb)
  ) order by te.inicia desc), '[]'::jsonb)
  from temps te;
$$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke all on function public.cuenta_compite(uuid), public.temporada_lista_para_coronar(integer), public.coronar_quiniela(integer, text),
  public.coronar_pendientes(), public.admin_coronar(integer), public.mi_ceremonia(), public.ceremonia_vista(integer, text),
  public.campeones_liga(text), public.salon_de_la_fama(text), public.campeones_inmutable() from public, anon, authenticated;
grant execute on function public.admin_coronar(integer), public.mi_ceremonia(), public.ceremonia_vista(integer, text),
  public.campeones_liga(text), public.salon_de_la_fama(text) to authenticated;
revoke insert, update, delete on public.campeones, public.coronaciones, public.ceremonias from anon, authenticated;
