-- 053 · Lo que la app lee para el partido fuera de la app (Etapa 6, widgets y Live Activities,
-- paso 4). Braulio validó el paso 3 el 8 de diciembre de 2026 y pidió seguir con la app.
--
-- Tres huecos que dejó la 052 y que aparecieron al escribir la app:
--   1. `actividad_token_actual`: una Live Activity que arrancó el servidor (push-to-start,
--      iOS 17.2+) le da su token a la app, pero la app no puede leer de qué partido es
--      (expo-widgets 58 no expone sus props ni su URL). Cada aparato lleva una a la vez por
--      tipo, así que el token se anota en la que el servidor tiene abierta de ese tipo.
--   2. `actividad_mia`: en iOS 16.4–17.1 no hay arranque desde el servidor (D3); la app la arranca
--      al abrirse. Para elegir qué partido usa la misma regla pura que el servidor
--      (`elegirTurno`), con los mismos datos que `actividades_candidatas`, solo los tuyos.
--   3. `duelos_jornada`: el widget mediano (C «Mixto») enseña tus puntos de la jornada en
--      curso contra los de Pronos. Una sola llamada para todas tus ligas.
-- Solo lecturas y una escritura acotada al aparato propio. Idempotente.

do $$ begin
  if to_regclass('public.actividades') is null or to_regclass('public.actividades_aparatos') is null
     or to_regprocedure('public.actividades_candidatas()') is null or to_regprocedure('public.pronos_id()') is null
     or to_regprocedure('public.jornada_en_curso(integer)') is null then
    raise exception 'Proyecto equivocado o falta la 052: no hay actividades, actividades_candidatas, pronos_id o jornada_en_curso. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. El token de la actividad que arrancó el servidor ────────────────────
create or replace function public.actividad_token_actual(p_instalacion uuid, p_tipo text, p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_id bigint;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from public.actividades_aparatos where instalacion = p_instalacion and usuario_id = v_yo) then raise exception 'aparato_ajeno'; end if;
  if p_tipo not in ('quiniela', 'uep') or p_token is null or char_length(p_token) > 400 then raise exception 'datos_invalidos'; end if;
  select id into v_id from public.actividades
  where instalacion = p_instalacion and tipo = p_tipo and terminada_en is null
  order by iniciada_en desc limit 1;
  if v_id is null then return false; end if;
  update public.actividades set token = p_token where id = v_id;
  return true;
end;
$$;

-- ── 2. Tu actividad, para que la app la arranque (iOS 16.4–17.1) ───────────
-- Misma forma que una fila de `actividades_candidatas`, sin el aparato: { encendido, idioma,
-- cerradas, partidos }. Con `actividades` apagado contesta null y la app no arranca nada.
create or replace function public.actividad_mia(p_instalacion uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (
    select (select auth.uid()) as id
  ),
  puede as (
    select coalesce((select f.activa from public.funciones_activas f where f.clave = 'actividades' and f.pais_codigo is null), false) as activa,
           coalesce((select pa.en_pantalla from public.preferencias_avisos pa where pa.usuario_id = (select id from yo)), true) as encendido
  ),
  partidos_de as (
    select p.id, p.local_id, p.visitante_id, p.inicia_en, p.estatus, p.goles_local, p.goles_visitante,
           p.ganador_penales_id, p.minuto, l.clave as liga, d.clave as deporte,
           pr.local as mi_local, pr.visitante as mi_visitante,
           e.equipo_id as uep_equipo, e.edicion_id as uep_edicion,
           exists (select 1 from public.equipos_favoritos f where f.usuario_id = (select id from yo) and f.equipo_id in (p.local_id, p.visitante_id)) as favorito
    from public.ligas_usuario lu
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.deportes d on d.id = l.deporte_id
    join public.partidos p on p.liga_id = l.id
    left join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = (select id from yo)
    left join public.uep_elecciones e on e.partido_id = p.id and e.usuario_id = (select id from yo) and not e.anulada
    where lu.usuario_id = (select id from yo)
      and p.estatus = 'en_curso'
      and (pr.partido_id is not null or e.id is not null)
  )
  select case when (select id from yo) is null or not (select activa from puede) then null else jsonb_build_object(
    'encendido', (select encendido from puede),
    'idioma', coalesce((select pp.idioma from public.perfiles_privado pp where pp.id = (select id from yo)), 'es'),
    'cerradas', coalesce((select jsonb_agg(jsonb_build_object('partido_id', x.partido_id, 'tipo', x.tipo))
                          from public.actividades x
                          join public.actividades_aparatos a on a.instalacion = x.instalacion and a.usuario_id = (select id from yo)
                          where x.instalacion = p_instalacion and x.terminada_en is not null and x.motivo_fin = 'usuario'
                            and x.iniciada_en > now() - interval '1 day'), '[]'::jsonb),
    'partidos', coalesce((select jsonb_agg(jsonb_build_object(
        'partido_id', c.id, 'liga', c.liga, 'deporte', c.deporte, 'inicia_en', c.inicia_en, 'estatus', c.estatus,
        'goles_local', c.goles_local, 'goles_visitante', c.goles_visitante,
        'penales', case when c.ganador_penales_id = c.local_id then 'local' when c.ganador_penales_id = c.visitante_id then 'visitante' end,
        'minuto', c.minuto,
        'local', jsonb_build_object('abrev', el.abreviatura, 'c1', el.color_primario, 'c2', el.color_secundario, 'patron', el.patron),
        'visitante', jsonb_build_object('abrev', ev.abreviatura, 'c1', ev.color_primario, 'c2', ev.color_secundario, 'patron', ev.patron),
        'mi_local', c.mi_local, 'mi_visitante', c.mi_visitante, 'favorito', c.favorito,
        'uep', case when c.uep_equipo = c.local_id then 'local' when c.uep_equipo = c.visitante_id then 'visitante' end,
        'vidas', (select ue.vidas from public.uep_estado ue where ue.usuario_id = (select id from yo) and ue.edicion_id = c.uep_edicion)
      ) order by c.inicia_en, c.id)
      from partidos_de c join public.equipos el on el.id = c.local_id join public.equipos ev on ev.id = c.visitante_id), '[]'::jsonb)
  ) end;
$$;

-- ── 3. Tú contra Pronos en la jornada en curso de cada liga tuya ───────────
create or replace function public.duelos_jornada()
returns table (clave text, mios integer, pronos integer)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id, public.pronos_id() as ia),
  mias as (
    select l.clave, public.jornada_en_curso(t.id) as jornada_id
    from public.ligas_usuario lu
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.temporadas t on t.liga_id = l.id and t.vigente
    where lu.usuario_id = (select id from yo)
  )
  select m.clave,
    coalesce((select sum(pp.total)::int from public.puntajes_partido pp join public.partidos p on p.id = pp.partido_id
              where p.jornada_id = m.jornada_id and pp.usuario_id = (select id from yo)), 0),
    coalesce((select sum(pp.total)::int from public.puntajes_partido pp join public.partidos p on p.id = pp.partido_id
              where p.jornada_id = m.jornada_id and pp.usuario_id = (select ia from yo)), 0)
  from mias m
  where m.jornada_id is not null;
$$;

revoke execute on function public.actividad_token_actual(uuid, text, text), public.actividad_mia(uuid), public.duelos_jornada() from public, anon;
grant execute on function public.actividad_token_actual(uuid, text, text), public.actividad_mia(uuid), public.duelos_jornada() to authenticated;
