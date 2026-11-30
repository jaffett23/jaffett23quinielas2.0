-- 020 · Pronos, el rival de IA
-- Decidido por Braulio el 30 de noviembre de 2026 (docs/etapa-4/14-pronos.html):
--   · La pestaña es la variante A: el duelo Tú contra Pronos y la jornada partido a partido.
--   · Mixto: el MARCADOR lo decide un modelo estadístico (packages/reglas/src/pronos.ts,
--     con pruebas); un modelo de lenguaje solo escribe la razón y el resumen.
--   · Llena cada partido cuando faltan 48 horas o menos, y no cambia lo ya llenado.
--   · Cuatro retos: gánale a Pronos, el que él falló, cinco resultados, todo a tiempo.
--   · Compite igual que cualquiera: tablas, grupos y podios.
--   · El resumen de la jornada es uno por liga, igual para todos.
-- Lo que ya estaba decidido: sus marcadores y su razón se ven cuando el partido
-- EMPIEZA; la línea del mercado la usa él por dentro y no sale de la base.

do $$ begin
  if to_regclass('public.ia_pronosticos') is null or to_regprocedure('public.en_vivo()') is null then
    raise exception 'Proyecto equivocado: faltan ia_pronosticos (005) o en_vivo (019). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── La cuenta ───────────────────────────────────────────────────────────────

create or replace function public.pronos_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.perfiles where es_ia order by creado_en limit 1;
$$;

-- ── La línea del mercado ────────────────────────────────────────────────────
-- Probabilidades ya sin margen (0 a 1), la línea del LOCAL y el total. Sin casa:
-- no se guarda de quién es el precio. `partido_contexto` no tiene políticas de
-- lectura para nadie: solo la leen las funciones de la ingesta.

revoke all on public.partido_contexto from anon, authenticated;
drop policy if exists lectura_publica on public.partido_contexto;
drop policy if exists lectura_con_sesion on public.partido_contexto;
alter table public.partido_contexto enable row level security;

-- Lo que a Pronos le falta llenar: empieza dentro de p_horas y aún no tiene su marcador.
create or replace function public.pronos_pendientes(p_horas integer default 48)
returns table (partido_id bigint, externo text, liga text, deporte text, marcador_max smallint, inicia_en timestamptz,
               local text, visitante text, mercado jsonb, mercado_en timestamptz, previa jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, ip.id_externo, l.nombre, d.clave, d.marcador_max, p.inicia_en, el.nombre_corto, ev.nombre_corto,
         case when c.prob_local is not null and c.prob_visitante is not null then
           jsonb_build_object('local', c.prob_local, 'empate', c.prob_empate, 'visitante', c.prob_visitante, 'linea', c.linea, 'total', c.total) end,
         c.actualizado_en,
         jsonb_strip_nulls(jsonb_build_object('prediccion', pd.datos->'prediccion', 'bajas', pd.datos->'bajas'))
  from public.partidos p
  join public.ligas l on l.id = p.liga_id and l.activa
  join public.deportes d on d.id = l.deporte_id
  join public.equipos el on el.id = p.local_id
  join public.equipos ev on ev.id = p.visitante_id
  join public.ids_proveedor ip on ip.entidad = 'partido' and ip.proveedor = 'api-sports' and ip.id_interno = p.id
  left join public.partido_contexto c on c.partido_id = p.id
  left join public.partido_detalle pd on pd.partido_id = p.id
  where p.estatus = 'programado' and p.inicia_en > now() and p.inicia_en <= now() + make_interval(hours => p_horas)
    and public.pronos_id() is not null
    and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = public.pronos_id())
  order by p.inicia_en;
$$;

create or replace function public.guardar_mercado(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.partido_contexto (partido_id, prob_local, prob_empate, prob_visitante, linea, total, actualizado_en)
  select x.partido_id, x.local, x.empate, x.visitante, x.linea, x.total, now()
  from jsonb_to_recordset(p) as x(partido_id bigint, local numeric, empate numeric, visitante numeric, linea numeric, total numeric)
  where x.local > 0 and x.visitante > 0
  on conflict (partido_id) do update set prob_local = excluded.prob_local, prob_empate = excluded.prob_empate, prob_visitante = excluded.prob_visitante,
    linea = excluded.linea, total = excluded.total, actualizado_en = now();
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Escribe el marcador de Pronos. Lo que ya está lleno no se toca, y un partido
-- que ya empezó no se llena: las mismas dos reglas que para cualquiera.
create or replace function public.guardar_pronosticos(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; v_ia uuid := public.pronos_id();
begin
  if v_ia is null then raise exception 'sin_cuenta_de_ia'; end if;
  with nuevos as (
    insert into public.predicciones (usuario_id, partido_id, local, visitante)
    select v_ia, x.partido_id, x.local, x.visitante
    from jsonb_to_recordset(p) as x(partido_id bigint, local smallint, visitante smallint)
    join public.partidos pa on pa.id = x.partido_id and pa.estatus = 'programado' and pa.inicia_en > now()
    on conflict (usuario_id, partido_id) do nothing
    returning partido_id
  )
  insert into public.ia_pronosticos (partido_id, local, visitante, modelo, insumos, razon)
  select x.partido_id, x.local, x.visitante, x.modelo, x.insumos, left(x.razon, 240)
  from jsonb_to_recordset(p) as x(partido_id bigint, local smallint, visitante smallint, modelo text, insumos jsonb, razon text)
  where x.partido_id in (select partido_id from nuevos)
  on conflict (partido_id) do nothing;
  get diagnostics n = row_count;
  insert into public.ligas_usuario (usuario_id, liga_id) select v_ia, l.id from public.ligas l where l.activa on conflict do nothing;
  return n;
end;
$$;

-- ── Retos ───────────────────────────────────────────────────────────────────
-- Tres son de una jornada de una liga; «cinco resultados» es de la semana (lunes
-- a domingo, hora de México) entre todas las ligas. Los montos viven en
-- `retos_tipos`: son una sugerencia aceptada, y se cambian con un update.

create table if not exists public.retos_tipos (
  tipo text primary key,
  ambito text not null check (ambito in ('jornada', 'semana')),
  monedas integer not null check (monedas >= 0),
  orden smallint not null,
  activo boolean not null default true
);
alter table public.retos_tipos enable row level security;
insert into public.retos_tipos (tipo, ambito, monedas, orden) values
  ('ganale', 'jornada', 40, 1), ('el_que_fallo', 'jornada', 60, 2), ('cinco_resultados', 'semana', 25, 3), ('todo_a_tiempo', 'jornada', 10, 4)
on conflict (tipo) do nothing;

alter table public.retos alter column jornada_id drop not null;
alter table public.retos add column if not exists semana date;
create unique index if not exists retos_semana on public.retos (semana, tipo) where semana is not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'retos_un_ambito') then
    alter table public.retos add constraint retos_un_ambito check ((jornada_id is null) <> (semana is null));
  end if;
end $$;

create or replace function public.semana_de(p timestamptz)
returns date language sql immutable set search_path = '' as $$
  select date_trunc('week', p at time zone 'America/Mexico_City')::date;
$$;

-- Una jornada ya no tiene nada por jugar ni en juego, y todo lo jugado está calificado.
create or replace function public.jornada_cerrada(p_jornada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.partidos p where p.jornada_id = p_jornada and p.estatus = 'final')
     and not exists (select 1 from public.partidos p where p.jornada_id = p_jornada
                     and (p.estatus = 'en_curso' or (p.estatus = 'programado' and p.inicia_en > now() - interval '6 hours')
                          or (p.estatus = 'final' and p.calificado_en is null)));
$$;

-- Resuelve y paga. Se llama después de calificar; pagar dos veces es imposible
-- (la llave del libro) y resolver dos veces también (la de retos_usuario).
-- Un reto se cobra en cuanto se cumple; se pierde cuando ya no puede cumplirse.
create or replace function public.resolver_retos()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ia uuid := public.pronos_id(); n integer := 0; n_pagos integer := 0; r record;
begin
  if v_ia is null then return jsonb_build_object('resueltos', 0); end if;

  -- Los retos de las jornadas que empezaron hace menos de tres semanas, y de esta semana y la pasada.
  insert into public.retos (jornada_id, tipo, monedas)
  select j.id, t.tipo, t.monedas
  from public.jornadas j join public.retos_tipos t on t.activo and t.ambito = 'jornada'
  where j.cuenta_para_tabla
    and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en between now() - interval '21 days' and now())
  on conflict (jornada_id, tipo) do nothing;
  insert into public.retos (semana, tipo, monedas)
  select s, t.tipo, t.monedas
  from (values (public.semana_de(now())), (public.semana_de(now() - interval '7 days'))) x(s)
  join public.retos_tipos t on t.activo and t.ambito = 'semana'
  on conflict (semana, tipo) where semana is not null do nothing;

  create temp table if not exists _resueltos (reto_id integer, usuario_id uuid, logrado boolean) on commit drop;
  truncate _resueltos;

  -- Gánale a Pronos: con la jornada cerrada, más puntos que él. El empate no cobra.
  insert into _resueltos
  select r2.id, pj.usuario_id, pj.puntos > ia.puntos
  from public.retos r2
  join public.puntajes_jornada ia on ia.jornada_id = r2.jornada_id and ia.usuario_id = v_ia
  join public.puntajes_jornada pj on pj.jornada_id = r2.jornada_id and pj.usuario_id <> v_ia
  where r2.tipo = 'ganale' and public.jornada_cerrada(r2.jornada_id);

  -- El que él falló: un exacto mío en un partido donde Pronos sacó 0 o 1. Se pierde al cerrar la jornada.
  insert into _resueltos
  select r2.id, pj.usuario_id, true
  from public.retos r2 join public.puntajes_jornada pj on pj.jornada_id = r2.jornada_id and pj.usuario_id <> v_ia
  where r2.tipo = 'el_que_fallo'
    and exists (select 1 from public.puntajes_partido mio join public.partidos p on p.id = mio.partido_id and p.jornada_id = r2.jornada_id
                join public.puntajes_partido suyo on suyo.partido_id = mio.partido_id and suyo.usuario_id = v_ia
                where mio.usuario_id = pj.usuario_id and mio.exacto and suyo.total <= 1);
  insert into _resueltos
  select r2.id, pj.usuario_id, false
  from public.retos r2 join public.puntajes_jornada pj on pj.jornada_id = r2.jornada_id and pj.usuario_id <> v_ia
  where r2.tipo = 'el_que_fallo' and public.jornada_cerrada(r2.jornada_id)
    and not exists (select 1 from _resueltos x where x.reto_id = r2.id and x.usuario_id = pj.usuario_id);

  -- Todo a tiempo: al empezar el primer partido, todos los de la jornada ya estaban llenos.
  insert into _resueltos
  select r2.id, u.usuario_id, u.a_tiempo = jo.partidos
  from public.retos r2
  join lateral (select min(p.inicia_en) as primero, count(*) as partidos from public.partidos p
                where p.jornada_id = r2.jornada_id and p.estatus not in ('cancelado', 'pospuesto')) jo on jo.primero <= now()
  join lateral (select pr.usuario_id, count(*) filter (where pr.creado_en < jo.primero) as a_tiempo
                from public.predicciones pr join public.partidos p on p.id = pr.partido_id
                where p.jornada_id = r2.jornada_id and p.estatus not in ('cancelado', 'pospuesto') and pr.usuario_id <> v_ia
                group by pr.usuario_id) u on true
  where r2.tipo = 'todo_a_tiempo';

  -- Cinco resultados en la semana, entre todas las ligas. Se pierde dos días después de acabar la semana.
  insert into _resueltos
  select r2.id, x.usuario_id, true
  from public.retos r2
  join lateral (select pp.usuario_id from public.puntajes_partido pp join public.partidos p on p.id = pp.partido_id
                where public.semana_de(p.inicia_en) = r2.semana and pp.usuario_id <> v_ia
                group by pp.usuario_id having sum(pp.pts_resultado) >= 5) x on true
  where r2.tipo = 'cinco_resultados';
  insert into _resueltos
  select r2.id, x.usuario_id, false
  from public.retos r2
  join lateral (select distinct pp.usuario_id from public.puntajes_partido pp join public.partidos p on p.id = pp.partido_id
                where public.semana_de(p.inicia_en) = r2.semana and pp.usuario_id <> v_ia) x on true
  where r2.tipo = 'cinco_resultados' and r2.semana + 9 <= (now() at time zone 'America/Mexico_City')::date
    and not exists (select 1 from _resueltos y where y.reto_id = r2.id and y.usuario_id = x.usuario_id);

  for r in
    with nuevos as (
      insert into public.retos_usuario (reto_id, usuario_id, logrado)
      select distinct on (reto_id, usuario_id) reto_id, usuario_id, logrado from _resueltos order by reto_id, usuario_id, logrado desc
      on conflict (reto_id, usuario_id) do nothing
      returning reto_id, usuario_id, logrado
    )
    select nu.reto_id, nu.usuario_id, nu.logrado, re.monedas from nuevos nu join public.retos re on re.id = nu.reto_id
  loop
    n := n + 1;
    if r.logrado and r.monedas > 0 and public.monedas_asentar(r.usuario_id, r.monedas, 'reto', r.reto_id::text) then n_pagos := n_pagos + 1; end if;
  end loop;
  return jsonb_build_object('resueltos', n, 'pagados', n_pagos);
end;
$$;

-- ── El resumen de la jornada ────────────────────────────────────────────────

-- Las jornadas cerradas en la última semana que aún no tienen resumen, con los
-- hechos de los que se escribe: nada se inventa fuera de este jsonb.
create or replace function public.resumenes_pendientes()
returns table (jornada_id integer, liga text, deporte text, jornada text, hechos jsonb)
language sql stable security definer set search_path = '' as $$
  with ia as (select public.pronos_id() as id)
  select j.id, l.nombre, d.clave, j.nombre,
    jsonb_build_object(
      'puntos', pj.puntos, 'exactos', pj.exactos, 'resultados', pj.resultados,
      'posibles', 3 * (select count(*) from public.partidos p where p.jornada_id = j.id and p.estatus = 'final'),
      'jugadores', (select count(*) from public.puntajes_jornada x where x.jornada_id = j.id and x.usuario_id <> (select id from ia)),
      'le_ganaron', (select count(*) from public.puntajes_jornada x where x.jornada_id = j.id and x.usuario_id <> (select id from ia) and x.puntos > pj.puntos),
      'mejor_humano', (select max(x.puntos) from public.puntajes_jornada x where x.jornada_id = j.id and x.usuario_id <> (select id from ia)),
      'partidos', (select jsonb_agg(jsonb_build_object('local', el.nombre_corto, 'visitante', ev.nombre_corto, 'real', p.goles_local || '-' || p.goles_visitante,
                                                       'puso', pr.local || '-' || pr.visitante, 'puntos', pp.total) order by p.inicia_en)
                   from public.partidos p join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
                   join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = (select id from ia)
                   left join public.puntajes_partido pp on pp.partido_id = p.id and pp.usuario_id = (select id from ia)
                   where p.jornada_id = j.id and p.estatus = 'final'))
  from public.jornadas j
  join public.temporadas t on t.id = j.temporada_id and t.vigente
  join public.ligas l on l.id = t.liga_id and l.activa
  join public.deportes d on d.id = l.deporte_id
  join public.puntajes_jornada pj on pj.jornada_id = j.id and pj.usuario_id = (select id from ia)
  where public.jornada_cerrada(j.id)
    and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en > now() - interval '8 days')
    and not exists (select 1 from public.ia_resumenes r where r.jornada_id = j.id and r.idioma = 'es');
$$;

create or replace function public.guardar_resumenes(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.ia_resumenes (jornada_id, idioma, titulo, cuerpo, datos)
  select x.jornada_id, x.idioma, left(x.titulo, 120), left(x.cuerpo, 900), x.datos
  from jsonb_to_recordset(p) as x(jornada_id integer, idioma text, titulo text, cuerpo text, datos jsonb)
  where x.idioma in ('es', 'en') and char_length(x.titulo) > 0 and char_length(x.cuerpo) > 0
  on conflict (jornada_id, idioma) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ── La pestaña ──────────────────────────────────────────────────────────────
-- Una llamada: mis ligas, el duelo de la temporada, la jornada partido a partido
-- (lo de Pronos solo si el partido ya empezó), los retos y el resumen.
create or replace function public.pronos_abierto(p_liga text default null, p_jornada integer default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id, public.pronos_id() as ia),
  mias as (
    select l.id, l.clave, l.nombre, l.orden, d.clave as deporte, d.marcador_max, t.id as temporada_id
    from public.ligas_usuario lu
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    where lu.usuario_id = (select id from yo)
  ),
  liga as (select * from mias where clave = coalesce(p_liga, (select clave from mias order by orden limit 1))),
  jor as (
    select j.id, j.numero, j.nombre, j.tipo from public.jornadas j, liga
    where j.temporada_id = liga.temporada_id and j.id = coalesce(p_jornada, public.jornada_en_curso(liga.temporada_id))
  ),
  partidos as (
    select p.*, (p.estatus <> 'programado' or p.inicia_en <= now()) as empezo
    from public.partidos p where p.jornada_id = (select id from jor)
  ),
  -- El duelo: las jornadas cerradas que jugamos LOS DOS. Una que no llené no es una derrota.
  duelo as (
    select j.numero, mio.puntos as mios, suyo.puntos as suyos
    from public.jornadas j, liga
    join public.puntajes_jornada mio on mio.usuario_id = (select id from yo)
    join public.puntajes_jornada suyo on suyo.usuario_id = (select ia from yo)
    where j.temporada_id = liga.temporada_id and j.cuenta_para_tabla and mio.jornada_id = j.id and suyo.jornada_id = j.id
      and public.jornada_cerrada(j.id)
  ),
  semana as (select public.semana_de(now()) as s)
  select case when exists (select 1 from liga) then jsonb_build_object(
    'ligas', (select jsonb_agg(jsonb_build_object('clave', clave, 'nombre', nombre) order by orden) from mias),
    'liga', (select jsonb_build_object('clave', clave, 'nombre', nombre, 'deporte', deporte, 'marcador_max', marcador_max) from liga),
    'pronos', (select jsonb_build_object('usuario', pf.usuario, 'juega', exists (select 1 from public.predicciones pr where pr.usuario_id = pf.id))
               from public.perfiles pf where pf.id = (select ia from yo)),
    'temporada', jsonb_build_object(
      'mios', coalesce((select pt.puntos from public.puntajes_temporada pt, liga where pt.usuario_id = (select id from yo) and pt.temporada_id = liga.temporada_id), 0),
      'suyos', coalesce((select pt.puntos from public.puntajes_temporada pt, liga where pt.usuario_id = (select ia from yo) and pt.temporada_id = liga.temporada_id), 0),
      'jornadas', coalesce((select jsonb_agg(jsonb_build_array(numero, mios, suyos) order by numero) from duelo), '[]'::jsonb)),
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) order by j.numero)
                          from public.jornadas j, liga where j.temporada_id = liga.temporada_id and j.cuenta_para_tabla), '[]'::jsonb),
    'jornada', (select jsonb_build_object('id', id, 'numero', numero, 'nombre', nombre, 'cerrada', public.jornada_cerrada(id),
                                          'empezo', exists (select 1 from partidos where empezo)) from jor),
    'partidos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'partido_id', p.id, 'inicia_en', p.inicia_en, 'estatus', p.estatus, 'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante,
        'penales', case when p.ganador_penales_id = p.local_id then 'local' when p.ganador_penales_id = p.visitante_id then 'visitante' end,
        'minuto', p.minuto,
        'local', el.abreviatura, 'local_nombre', el.nombre_corto, 'local_color1', el.color_primario, 'local_color2', el.color_secundario, 'local_patron', el.patron,
        'visitante', ev.abreviatura, 'visitante_nombre', ev.nombre_corto, 'visitante_color1', ev.color_primario, 'visitante_color2', ev.color_secundario, 'visitante_patron', ev.patron,
        'mi_local', mio.local, 'mi_visitante', mio.visitante, 'puntos', mp.total,
        -- Lo de Pronos se abre cuando el partido empieza. Antes solo se sabe si ya llenó.
        'pronos', case when p.empezo and suyo.partido_id is not null then
                    jsonb_build_object('local', suyo.local, 'visitante', suyo.visitante, 'puntos', sp.total, 'razon', ip.razon) end,
        'pronos_lleno', suyo.partido_id is not null
      ) order by p.inicia_en, p.id)
      from partidos p
      join public.equipos el on el.id = p.local_id
      join public.equipos ev on ev.id = p.visitante_id
      left join public.predicciones mio on mio.partido_id = p.id and mio.usuario_id = (select id from yo)
      left join public.puntajes_partido mp on mp.partido_id = p.id and mp.usuario_id = (select id from yo)
      left join public.predicciones suyo on suyo.partido_id = p.id and suyo.usuario_id = (select ia from yo)
      left join public.puntajes_partido sp on sp.partido_id = p.id and sp.usuario_id = (select ia from yo)
      left join public.ia_pronosticos ip on ip.partido_id = p.id), '[]'::jsonb),
    'retos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tipo', t.tipo, 'monedas', coalesce(r.monedas, t.monedas),
        'estado', case when ru.logrado then 'logrado' when ru.logrado = false then 'perdido' else 'abierto' end,
        'avance', case t.tipo
          when 'ganale' then (select pj.puntos from public.puntajes_jornada pj where pj.usuario_id = (select id from yo) and pj.jornada_id = (select id from jor))
          when 'cinco_resultados' then (select coalesce(sum(pp.pts_resultado), 0) from public.puntajes_partido pp join public.partidos p on p.id = pp.partido_id
                                        where pp.usuario_id = (select id from yo) and public.semana_de(p.inicia_en) = (select s from semana))
          when 'todo_a_tiempo' then (select count(*) from partidos p join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = (select id from yo)
                                     where p.estatus not in ('cancelado', 'pospuesto'))
          else null end,
        'meta', case t.tipo
          when 'ganale' then (select pj.puntos from public.puntajes_jornada pj where pj.usuario_id = (select ia from yo) and pj.jornada_id = (select id from jor))
          when 'cinco_resultados' then 5
          when 'todo_a_tiempo' then (select count(*) from partidos p where p.estatus not in ('cancelado', 'pospuesto'))
          else null end
      ) order by t.orden)
      from public.retos_tipos t
      left join public.retos r on r.tipo = t.tipo and case when t.ambito = 'semana' then r.semana = (select s from semana) else r.jornada_id = (select id from jor) end
      left join public.retos_usuario ru on ru.reto_id = r.id and ru.usuario_id = (select id from yo)
      where t.activo), '[]'::jsonb),
    'resumen', (select jsonb_build_object('titulo', r.titulo, 'cuerpo', r.cuerpo, 'publicado_en', r.publicado_en)
                from public.ia_resumenes r
                where r.jornada_id = (select id from jor)
                  and r.idioma = coalesce((select pp.idioma from public.perfiles_privado pp where pp.id = (select id from yo)), 'es'))
  ) end;
$$;

revoke execute on function public.pronos_id, public.pronos_pendientes, public.guardar_mercado, public.guardar_pronosticos, public.semana_de, public.jornada_cerrada,
  public.resolver_retos, public.resumenes_pendientes, public.guardar_resumenes, public.pronos_abierto from public, anon, authenticated;
grant execute on function public.pronos_abierto to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('pronos_id', 'pronos_pendientes', 'guardar_mercado', 'guardar_pronosticos', 'resolver_retos', 'resumenes_pendientes', 'guardar_resumenes', 'pronos_abierto')
order by 1;
