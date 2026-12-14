-- 071 · La temporada anterior se queda una semana en la pantalla de la liga
--
-- Pedido por Braulio el 14 de diciembre de 2026 (~14:10 de CDMX): la Liga MX pasó sola al
-- Clausura 2027 en cuanto se jugó la Final del Apertura 2026, y la pantalla de la liga dejó de
-- enseñar los resultados y los puntos de la última jornada. «Deja una semana la temporada pasada».
--
-- Regla (genérica, para todas las ligas):
--   · `temporadas.vigente` NO cambia: la ingesta la sigue calculando (la de la próxima partida) y
--     de ella dependen Inicio, avisos, Pronos, Último en pie, Fantasy y los pozos.
--   · Lo que cambia es qué temporada ENSEÑA la pantalla de la liga (`liga_abierta`) y su tabla
--     (`tabla_liga`): la anterior, mientras se cumplan las tres cosas:
--       1. su último partido empezó hace menos de `config.temporada_anterior_dias` días (7);
--       2. no le queda nada por jugar (ni programado, ni en curso, ni pospuesto);
--       3. faltan más de 3 días para el primer partido de la vigente (para poder llenarlo a tiempo).
--   · `config.temporada_anterior_dias = 0` lo apaga. Se cambia con un `update`.
--   · `tabla_liga` usa la temporada de la jornada que se pide (antes, siempre la vigente): así la
--     tabla de una jornada vieja suma la temporada correcta.
-- Liga MX: la Final terminó de empezar el 14 dic 2026 02:07 UTC → la pantalla vuelve sola al
-- Clausura el 21 dic 2026 02:07 UTC (20 dic, 20:07 de CDMX).
-- Idempotente: create or replace + insert on conflict do nothing.

do $$ begin
  if to_regprocedure('public.liga_abierta(text)') is null or to_regclass('public.temporadas') is null
     or to_regprocedure('public.tabla_liga(text, integer, text, text)') is null then
    raise exception 'Proyecto equivocado: faltan liga_abierta o tabla_liga. Esta migración es de jaffett23-v2.';
  end if;
end $$;

insert into public.config (clave, valor, nota)
values ('temporada_anterior_dias', '7'::jsonb,
        '071: días que la pantalla de la liga sigue enseñando la temporada anterior al terminar (0 = apagado).')
on conflict (clave) do nothing;

-- La temporada que enseña la pantalla de una liga.
create or replace function public.temporada_a_mostrar(p_liga smallint)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with v as (
    select t.id,
           (select min(p.inicia_en) from public.partidos p join public.jornadas j on j.id = p.jornada_id
             where j.temporada_id = t.id and p.estatus <> 'cancelado') as primero
    from public.temporadas t where t.liga_id = p_liga and t.vigente
    limit 1
  ),
  dias as (
    select coalesce((select (c.valor #>> '{}')::numeric from public.config c where c.clave = 'temporada_anterior_dias'), 7) as d
  ),
  ant as (
    select t.id, max(p.inicia_en) as ultimo
    from public.temporadas t
    join public.jornadas j on j.temporada_id = t.id
    join public.partidos p on p.jornada_id = j.id and p.estatus <> 'cancelado'
    where t.liga_id = p_liga and not t.vigente
    group by t.id
    having count(*) filter (where p.estatus in ('programado', 'en_curso', 'pospuesto')) = 0
    order by max(p.inicia_en) desc
    limit 1
  )
  select coalesce(
    (select ant.id from ant, dias
      where dias.d > 0
        and ant.ultimo <= now()
        and now() < ant.ultimo + dias.d * interval '1 day'
        and now() < coalesce((select v.primero from v), 'infinity'::timestamptz) - interval '3 days'
        and ant.ultimo < coalesce((select v.primero from v), 'infinity'::timestamptz)),
    (select v.id from v)
  );
$$;

revoke all on function public.temporada_a_mostrar(smallint) from public, anon;
grant execute on function public.temporada_a_mostrar(smallint) to authenticated, service_role;

-- liga_abierta (011): igual, salvo la temporada (y 'vigente' para que la app lo sepa).
create or replace function public.liga_abierta(p_liga text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with l as (
    select l.id, l.clave, l.nombre, d.clave as deporte, d.marcador_max, t.id as temporada_id, t.nombre as temporada,
           coalesce(t.vigente, true) as vigente
    from public.ligas l join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.id = public.temporada_a_mostrar(l.id)
    where l.clave = p_liga and l.activa
  ),
  yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  tabla as (
    select pt.usuario_id, pt.puntos,
           rank() over (order by pt.puntos desc, pt.exactos desc, pt.resultados desc) as puesto
    from public.puntajes_temporada pt
    join public.perfiles pf on pf.id = pt.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where pt.temporada_id = (select temporada_id from l)
  )
  select jsonb_build_object(
    'liga_id', l.id, 'clave', l.clave, 'nombre', l.nombre, 'deporte', l.deporte, 'marcador_max', l.marcador_max,
    'temporada', l.temporada,
    'vigente', l.vigente,
    'en_curso', public.jornada_en_curso(l.temporada_id),
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) order by j.numero)
                          from public.jornadas j where j.temporada_id = l.temporada_id), '[]'::jsonb),
    'puntos', coalesce((select puntos from tabla where usuario_id = (select id from yo)), 0),
    'puesto', (select puesto from tabla where usuario_id = (select id from yo))
  ) from l;
$$;

-- tabla_liga: la temporada de la jornada pedida; sin jornada, la que enseña la pantalla.
create or replace function public.tabla_liga(p_liga text, p_jornada integer, p_ambito text default 'pais', p_orden text default 'temporada')
returns table(puesto integer, usuario_id uuid, usuario text, es_ia boolean, semilla bigint, jornada integer, total integer, soy_yo boolean, jugadores integer)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  temp as (
    select coalesce(
      (select j.temporada_id from public.jornadas j join public.temporadas t on t.id = j.temporada_id
         join public.ligas l on l.id = t.liga_id where j.id = p_jornada and l.clave = p_liga),
      (select public.temporada_a_mostrar(l.id) from public.ligas l where l.clave = p_liga)
    ) as id
  ),
  gente as (
    select pf.id, pf.usuario::text as usuario, pf.es_ia
    from public.perfiles pf
    where case when p_ambito = 'amigos' then
            pf.id = (select id from yo) or pf.es_ia
            or exists (select 1 from public.amistades a where a.estatus = 'aceptada'
                       and ((a.solicitante_id = (select id from yo) and a.receptor_id = pf.id)
                         or (a.receptor_id = (select id from yo) and a.solicitante_id = pf.id)))
          else pf.pais_codigo = (select pais_codigo from yo) end
  ),
  filas as (
    select g.id, g.usuario, g.es_ia,
           coalesce(pj.puntos, 0) as j, coalesce(pt.puntos, 0) as t,
           coalesce(pt.exactos, 0) as ex, coalesce(pt.resultados, 0) as re, coalesce(pj.exactos, 0) as jex
    from gente g
    left join public.puntajes_temporada pt on pt.usuario_id = g.id and pt.temporada_id = (select id from temp)
    left join public.puntajes_jornada pj on pj.usuario_id = g.id and pj.jornada_id = p_jornada
    where pt.usuario_id is not null or pj.usuario_id is not null or g.id = (select id from yo)
  ),
  orden as (
    select f.*,
           rank() over (order by case when p_orden = 'jornada' then f.j else f.t end desc,
                                 case when p_orden = 'jornada' then f.jex else f.ex end desc, f.re desc)::int as puesto,
           count(*) over ()::int as jugadores
    from filas f
  )
  select o.puesto, o.id, o.usuario, o.es_ia, b.semilla, o.j, o.t, o.id = (select id from yo), o.jugadores
  from orden o left join public.blobatares b on b.usuario_id = o.id
  where o.puesto <= 100 or o.id = (select id from yo)
  order by o.puesto, o.usuario;
$$;
