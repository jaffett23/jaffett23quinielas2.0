-- 026 · Panel de administración, entrega 2: operación
-- Decidido por Braulio el 30 de noviembre de 2026 (docs/etapa-4/23-panel-operacion.html):
--   · Variante A: un tablero de salud con las incidencias como franja arriba;
--     corregir y mover viven en «Partidos», con el detalle a la derecha.
--   · Un marcador corregido a mano queda FIJADO: la ingesta no lo toca hasta que
--     alguien lo suelte desde el panel.
--   · Corregir es silencioso mientras no existan las notificaciones.
--   · «Correr la ingesta ahora»: una por liga cada 5 minutos.
--   · Dos incidencias mandan correo a quien administra: una liga sin corrida buena
--     en 30 minutos con partidos en juego, y el cupo arriba del 85 %. Las demás
--     solo se ven en el panel.
--   · El medidor sale de «Yo» y queda solo en el panel.
-- Mismas reglas que la entrega 1: `admin_ok()` (rol y segundo factor) en cada
-- función, motivo obligatorio en lo que cambia algo y todo a la auditoría.

do $$ begin
  if to_regprocedure('public.admin_ok()') is null then
    raise exception 'Proyecto equivocado: falta admin_ok (024). Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.partidos add column if not exists marcador_fijado boolean not null default false;

-- ── La ingesta respeta un marcador fijado ───────────────────────────────────
-- Se parcha `ingesta_liga` (009) sobre su definición vigente; si el texto que
-- busca ya no está, la migración falla en vez de dejarla a medias.
do $$
declare v text; n text;
begin
  v := pg_get_functiondef('public.ingesta_liga(jsonb)'::regprocedure);
  if position('marcador_fijado' in v) > 0 then return; end if;
  n := v;
  n := replace(n, 'estatus = (v_par->>''estatus'')::public.estatus_partido,',
                  'estatus = case when marcador_fijado then estatus else (v_par->>''estatus'')::public.estatus_partido end,');
  n := replace(n, 'goles_local = (v_par->>''goles_local'')::smallint, goles_visitante = (v_par->>''goles_visitante'')::smallint,',
                  'goles_local = case when marcador_fijado then goles_local else (v_par->>''goles_local'')::smallint end,'
                  || ' goles_visitante = case when marcador_fijado then goles_visitante else (v_par->>''goles_visitante'')::smallint end,');
  n := replace(n, 'ganador_penales_id = v_penales, minuto = v_par->>''minuto'',',
                  'ganador_penales_id = case when marcador_fijado then ganador_penales_id else v_penales end, minuto = case when marcador_fijado then minuto else v_par->>''minuto'' end,');
  n := replace(n, 'calificado_en = case' || E'\n' || '            when estatus',
                  'calificado_en = case' || E'\n' || '            when marcador_fijado then calificado_en' || E'\n' || '            when estatus');
  if (length(n) - length(replace(n, 'marcador_fijado', ''))) / length('marcador_fijado') <> 6 then
    raise exception 'ingesta_liga cambió: no encuentro todos los lugares donde poner el candado';
  end if;
  execute n;
end $$;

-- ── Las incidencias ─────────────────────────────────────────────────────────
-- Lo que pide atención, calculado al momento. `correo`: de las que se avisan por
-- correo a quien administra.
create or replace function public.incidencias()
returns table (clave text, tipo text, titulo text, detalle text, liga text, partido_id bigint, desde timestamptz, correo boolean)
language sql stable security definer set search_path = '' as $$
  with ligas as (select l.id, l.clave, l.nombre from public.ligas l where l.activa),
  -- Una liga con partidos en juego y sin corrida buena en 30 minutos.
  sin_ingesta as (
    select 'sin_ingesta:' || l.clave as clave, 'sin_ingesta' as tipo, l.nombre || ' sin ingesta buena en 30 min' as titulo,
           coalesce('Última corrida buena: ' || to_char((select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null) at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), 'Nunca ha corrido bien') as detalle,
           l.clave as liga, null::bigint as partido_id,
           coalesce((select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null), now()) as desde, true as correo
    from ligas l
    where exists (select 1 from public.partidos p where p.liga_id = l.id and (p.estatus = 'en_curso' or (p.estatus = 'programado' and p.inicia_en between now() - interval '3 hours' and now())))
      and not exists (select 1 from public.ingesta_corridas c where c.liga_id = l.id and c.error is null and c.empezo_en > now() - interval '30 minutes')
  ),
  -- Las tres últimas corridas de una liga fallaron.
  error_repetido as (
    select 'error:' || l.clave, 'error_repetido', l.nombre || ': las últimas 3 corridas fallaron', left(u.error, 300), l.clave, null::bigint, u.primera, false
    from ligas l
    join lateral (select min(x.empezo_en) as primera, (array_agg(x.error order by x.empezo_en desc))[1] as error, bool_and(x.error is not null) as todas, count(*) as n
                  from (select * from public.ingesta_corridas c where c.liga_id = l.id order by c.empezo_en desc limit 3) x) u on u.n = 3 and u.todas
  ),
  -- El cupo de hoy arriba del 85 %.
  cupo as (
    select 'cupo:' || c.api, 'cupo', 'Cupo de ' || case c.api when 'futbol' then 'futbol' else 'NFL' end || ' al ' || round(100.0 * c.usadas / nullif(c.limite, 0)) || ' %',
           c.usadas || ' de ' || c.limite || ' consultas hoy', null::text, null::bigint, c.actualizado_en, true
    from public.consumo_api c where c.dia = (now() at time zone 'utc')::date and c.limite > 0 and c.usadas >= 0.85 * c.limite
  ),
  -- Un partido que empezó hace más de 4 horas y sigue en juego.
  atorado as (
    select 'atorado:' || p.id, 'atorado', el.nombre_corto || ' – ' || ev.nombre_corto || ' sigue en juego', 'Empezó hace ' || floor(extract(epoch from now() - p.inicia_en) / 3600) || ' h', l.clave, p.id, p.inicia_en, false
    from public.partidos p join ligas l on l.id = p.liga_id
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    where p.estatus = 'en_curso' and p.inicia_en < now() - interval '4 hours'
  ),
  -- Un partido a más de 10 días del resto de su jornada: un aplazado sin fijar.
  lejano as (
    select 'lejano:' || p.id, 'lejano', el.nombre_corto || ' – ' || ev.nombre_corto || ' lejos de su jornada', j.nombre || ': ' || abs(extract(day from p.inicia_en - m.mediana))::int || ' días del resto', l.clave, p.id, p.inicia_en, false
    from public.partidos p join ligas l on l.id = p.liga_id join public.jornadas j on j.id = p.jornada_id
    join public.temporadas t on t.id = j.temporada_id and t.vigente
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    join lateral (select percentile_disc(0.5) within group (order by x.inicia_en) as mediana from public.partidos x where x.jornada_id = p.jornada_id and x.estatus <> 'cancelado') m on true
    where not p.jornada_fijada and p.estatus <> 'cancelado' and abs(extract(epoch from p.inicia_en - m.mediana)) > 10 * 86400
      and p.inicia_en > now() - interval '30 days'
  ),
  -- Pronos sin línea en un partido que empieza en 6 horas.
  sin_linea as (
    select 'sin_linea:' || x.partido_id, 'sin_linea', 'Pronos sin línea: ' || x.local || ' – ' || x.visitante, 'Empieza ' || to_char(x.inicia_en at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), null::text, x.partido_id, x.inicia_en, false
    from public.pronos_pendientes(6) x where x.mercado is null
  )
  select * from sin_ingesta union all select * from error_repetido union all select * from cupo
  union all select * from atorado union all select * from lejano union all select * from sin_linea;
$$;

-- Qué incidencias de correo aún no se avisaron (una vez cada 6 horas como mucho), y
-- a quién. Las marca como avisadas al devolverlas. Solo la ingesta (llave secreta).
create table if not exists public.incidencias_avisadas (clave text primary key, avisada_en timestamptz not null default now());
alter table public.incidencias_avisadas enable row level security;

create or replace function public.incidencias_por_avisar()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  with nuevas as (
    select i.* from public.incidencias() i
    where i.correo and not exists (select 1 from public.incidencias_avisadas a where a.clave = i.clave and a.avisada_en > now() - interval '6 hours')
  ), marcadas as (
    insert into public.incidencias_avisadas (clave) select clave from nuevas
    on conflict (clave) do update set avisada_en = now()
    returning clave
  )
  select jsonb_build_object(
    'incidencias', coalesce((select jsonb_agg(jsonb_build_object('titulo', n.titulo, 'detalle', n.detalle)) from nuevas n where n.clave in (select clave from marcadas)), '[]'::jsonb),
    'a', coalesce((select jsonb_agg(u.email) from public.perfiles_privado pp join auth.users u on u.id = pp.id where pp.es_admin and u.email is not null), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;

-- ── La salud ────────────────────────────────────────────────────────────────
create or replace function public.admin_salud()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return jsonb_build_object(
    'ahora', now(),
    'consumo', jsonb_build_object('ahora', now(), 'reinicia', ((now() at time zone 'utc')::date + 1)::timestamp at time zone 'utc',
      'dias', coalesce((select jsonb_agg(jsonb_build_object('dia', c.dia, 'api', c.api, 'usadas', c.usadas, 'limite', c.limite, 'plan', c.plan, 'vence', c.vence, 'actualizado_en', c.actualizado_en) order by c.dia, c.api)
                        from public.consumo_api c where c.dia >= (now() at time zone 'utc')::date - 13), '[]'::jsonb)),
    'incidencias', coalesce((select jsonb_agg(to_jsonb(i) order by i.correo desc, i.desde) from public.incidencias() i), '[]'::jsonb),
    'ligas', (select jsonb_agg(jsonb_build_object(
        'clave', l.clave, 'nombre', l.nombre,
        'ultima', (select jsonb_build_object('en', c.empezo_en, 'modo', c.modo, 'ms', c.duro_ms, 'partidos', c.partidos, 'cambios', c.cambios, 'error', left(c.error, 300))
                   from public.ingesta_corridas c where c.liga_id = l.id order by c.empezo_en desc limit 1),
        'ultima_buena', (select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null),
        'fallas_24h', (select count(*) from public.ingesta_corridas c where c.liga_id = l.id and c.error is not null and c.empezo_en > now() - interval '24 hours'),
        'corridas_24h', (select count(*) from public.ingesta_corridas c where c.liga_id = l.id and c.empezo_en > now() - interval '24 hours'),
        'en_juego', (select count(*) from public.partidos p where p.liga_id = l.id and p.estatus = 'en_curso'),
        'proximo', (select min(p.inicia_en) from public.partidos p where p.liga_id = l.id and p.estatus = 'programado' and p.inicia_en > now()),
        'fijados', (select count(*) from public.partidos p where p.liga_id = l.id and p.marcador_fijado)
      ) order by l.orden) from public.ligas l where l.activa),
    'pronos', jsonb_build_object(
      'llenados_24h', (select count(*) from public.ia_pronosticos where creado_en > now() - interval '24 hours'),
      'con_voz_24h', (select count(*) from public.ia_pronosticos where creado_en > now() - interval '24 hours' and modelo like '%+%'),
      'por_llenar_48h', (select count(*) from public.pronos_pendientes(48)),
      'sin_linea_48h', (select count(*) from public.pronos_pendientes(48) x where x.mercado is null),
      'ultimo', (select max(creado_en) from public.ia_pronosticos)),
    'noticias', jsonb_build_object('ultima', (select max(guardada_en) from public.noticias), 'en_24h', (select count(*) from public.noticias where guardada_en > now() - interval '24 hours')),
    'otros', jsonb_build_object(
      'retos_pagados_24h', (select count(*) from public.monedas_libro where motivo = 'reto' and creado_en > now() - interval '24 hours'),
      'logros_24h', (select count(*) from public.inventario i join public.articulos a on a.id = i.articulo_id where a.obtencion <> 'tienda' and i.obtenido_en > now() - interval '24 hours'),
      'cuentas_por_borrar', (select count(*) from public.perfiles_privado where borrado_solicitado_en is not null))
  );
end;
$$;

-- ── Correr la ingesta ahora ─────────────────────────────────────────────────
-- La base solo da permiso y lo anota: una por liga cada 5 minutos. La corrida la
-- hace el servidor del panel, con la llave secreta que solo él tiene.
create or replace function public.admin_pedir_ingesta(p_liga text, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo);
begin
  if not exists (select 1 from public.ligas where clave = p_liga and activa) then raise exception 'liga_no_encontrada'; end if;
  if exists (select 1 from public.auditoria a where a.accion = 'ingesta_manual' and a.detalle->>'liga' = p_liga and a.creado_en > now() - interval '5 minutes') then
    raise exception 'muy_pronto';
  end if;
  perform public.admin_anotar(v_yo, 'ingesta_manual', v_motivo, jsonb_build_object('liga', p_liga));
end;
$$;

-- ── Partidos ────────────────────────────────────────────────────────────────
create or replace function public.admin_partidos(p_liga text, p_jornada integer default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_temp integer; v_jornada integer;
begin
  perform public.admin_ok();
  select t.id into v_temp from public.ligas l join public.temporadas t on t.liga_id = l.id and t.vigente where l.clave = p_liga;
  if v_temp is null then return null; end if;
  v_jornada := coalesce(p_jornada, public.jornada_en_curso(v_temp));
  return jsonb_build_object(
    'liga', p_liga, 'jornada', v_jornada,
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'nombre', j.nombre, 'numero', j.numero,
                          'partidos', (select count(*) from public.partidos p where p.jornada_id = j.id)) order by j.numero)
                          from public.jornadas j where j.temporada_id = v_temp), '[]'::jsonb),
    'partidos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'inicia_en', p.inicia_en, 'estatus', p.estatus, 'minuto', p.minuto,
        'local', el.nombre_corto, 'visitante', ev.nombre_corto, 'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante,
        'marcador_fijado', p.marcador_fijado, 'jornada_fijada', p.jornada_fijada, 'calificado_en', p.calificado_en) order by p.inicia_en, p.id)
      from public.partidos p join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
      where p.jornada_id = v_jornada), '[]'::jsonb));
end;
$$;

create or replace function public.admin_partido(p_partido bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return (
    select jsonb_build_object('id', p.id, 'liga', l.clave, 'liga_nombre', l.nombre, 'deporte', d.clave, 'marcador_max', d.marcador_max,
      'jornada', jsonb_build_object('id', j.id, 'nombre', j.nombre, 'tipo', j.tipo),
      'inicia_en', p.inicia_en, 'estatus', p.estatus, 'minuto', p.minuto, 'local', el.nombre_corto, 'visitante', ev.nombre_corto,
      'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante,
      'penales', case when p.ganador_penales_id = p.local_id then 'local' when p.ganador_penales_id = p.visitante_id then 'visitante' end,
      'marcador_fijado', p.marcador_fijado, 'jornada_fijada', p.jornada_fijada, 'calificado_en', p.calificado_en, 'actualizado_en', p.actualizado_en,
      'externo', (select id_externo from public.ids_proveedor where entidad = 'partido' and proveedor = 'api-sports' and id_interno = p.id),
      'predicciones', (select count(*) from public.predicciones pr where pr.partido_id = p.id),
      'elecciones_uep', (select count(*) from public.uep_elecciones e where e.partido_id = p.id and not e.anulada),
      'jornadas', (select jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre) order by x.numero) from public.jornadas x where x.temporada_id = j.temporada_id),
      'historial', coalesce((select jsonb_agg(jsonb_build_object('accion', a.accion, 'fecha', a.creado_en, 'motivo', a.detalle->>'motivo', 'por', pf.usuario) order by a.creado_en desc)
                             from public.auditoria a left join public.perfiles pf on pf.id = a.actor_id where a.detalle->>'partido' = p.id::text), '[]'::jsonb))
    from public.partidos p join public.ligas l on l.id = p.liga_id join public.deportes d on d.id = l.deporte_id
    join public.jornadas j on j.id = p.jornada_id
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    where p.id = p_partido);
end;
$$;

-- Que `calificar` rehaga una jornada entera: suelta la calificación de sus
-- partidos terminados. Lo que no cambió vuelve a dar lo mismo.
create or replace function public.recalificar_jornada(p_jornada integer)
returns void language sql security definer set search_path = '' as $$
  update public.partidos set calificado_en = null where jornada_id = p_jornada and estatus in ('final', 'cancelado');
$$;

-- Ventana de una jornada: del primer al último partido.
create or replace function public.ajustar_ventana(p_jornada integer)
returns void language sql security definer set search_path = '' as $$
  update public.jornadas j set abre_en = x.primero, cierra_en = x.ultimo
  from (select min(inicia_en) primero, max(inicia_en) ultimo from public.partidos where jornada_id = p_jornada) x
  where j.id = p_jornada and x.primero is not null;
$$;

create or replace function public.admin_corregir_marcador(p_partido bigint, p_estatus text, p_local smallint, p_visitante smallint, p_motivo text, p_penales text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); p public.partidos%rowtype; v_max smallint; v_pen integer; r jsonb;
begin
  select * into p from public.partidos where id = p_partido for update;
  if not found then raise exception 'partido_no_encontrado'; end if;
  if p_estatus not in ('programado', 'en_curso', 'final', 'pospuesto', 'cancelado') then raise exception 'estatus_invalido'; end if;
  select d.marcador_max into v_max from public.ligas l join public.deportes d on d.id = l.deporte_id where l.id = p.liga_id;
  if p_estatus in ('en_curso', 'final') and (p_local is null or p_visitante is null) then raise exception 'falta_marcador'; end if;
  if p_local < 0 or p_visitante < 0 or p_local > v_max or p_visitante > v_max then raise exception 'marcador_fuera_de_rango'; end if;
  if p_penales is not null and (p_estatus <> 'final' or p_local <> p_visitante) then raise exception 'penales_sin_empate'; end if;
  v_pen := case p_penales when 'local' then p.local_id when 'visitante' then p.visitante_id end;
  update public.partidos set estatus = p_estatus::public.estatus_partido,
    goles_local = case when p_estatus in ('programado', 'pospuesto', 'cancelado') then null else p_local end,
    goles_visitante = case when p_estatus in ('programado', 'pospuesto', 'cancelado') then null else p_visitante end,
    ganador_penales_id = v_pen, minuto = case when p_estatus = 'en_curso' then minuto end,
    marcador_fijado = true, calificado_en = null, actualizado_en = now()
  where id = p_partido;
  -- Un partido que deja de estar terminado no da puntos: se quitan y se rehace su jornada.
  if p_estatus not in ('final', 'cancelado') then delete from public.puntajes_partido where partido_id = p_partido; end if;
  perform public.recalificar_jornada(p.jornada_id);
  r := public.calificar();
  perform public.admin_anotar(v_yo, 'marcador_corregido', v_motivo, jsonb_build_object('partido', p_partido,
    'antes', jsonb_build_object('estatus', p.estatus, 'local', p.goles_local, 'visitante', p.goles_visitante),
    'ahora', jsonb_build_object('estatus', p_estatus, 'local', p_local, 'visitante', p_visitante, 'penales', p_penales)));
  return r;
end;
$$;

-- Soltar el candado: la siguiente pasada de la ingesta vuelve a escribir lo que diga el proveedor.
create or replace function public.admin_soltar_marcador(p_partido bigint, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo);
begin
  update public.partidos set marcador_fijado = false where id = p_partido and marcador_fijado;
  if not found then raise exception 'no_fijado'; end if;
  perform public.admin_anotar(v_yo, 'marcador_soltado', v_motivo, jsonb_build_object('partido', p_partido));
end;
$$;

-- Mover un partido a otra jornada de su temporada. Queda fijado: la ingesta no lo regresa.
create or replace function public.admin_mover_partido(p_partido bigint, p_jornada integer, p_motivo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); p public.partidos%rowtype; r jsonb;
begin
  select * into p from public.partidos where id = p_partido for update;
  if not found then raise exception 'partido_no_encontrado'; end if;
  if p.jornada_id = p_jornada then raise exception 'misma_jornada'; end if;
  if not exists (select 1 from public.jornadas a join public.jornadas b on b.temporada_id = a.temporada_id where a.id = p.jornada_id and b.id = p_jornada) then
    raise exception 'otra_temporada';
  end if;
  update public.partidos set jornada_id = p_jornada, jornada_fijada = true, actualizado_en = now() where id = p_partido;
  -- Las elecciones de Último en pie van con su jornada.
  update public.uep_elecciones set jornada_id = p_jornada where partido_id = p_partido and not anulada;
  perform public.ajustar_ventana(p.jornada_id); perform public.ajustar_ventana(p_jornada);
  perform public.recalificar_jornada(p.jornada_id); perform public.recalificar_jornada(p_jornada);
  r := public.calificar();
  perform public.admin_anotar(v_yo, 'partido_movido', v_motivo, jsonb_build_object('partido', p_partido, 'de', p.jornada_id, 'a', p_jornada));
  return r;
end;
$$;

create or replace function public.admin_soltar_jornada(p_partido bigint, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo);
begin
  update public.partidos set jornada_fijada = false where id = p_partido and jornada_fijada;
  if not found then raise exception 'no_fijado'; end if;
  perform public.admin_anotar(v_yo, 'jornada_soltada', v_motivo, jsonb_build_object('partido', p_partido));
end;
$$;

-- El armazón del panel también cuenta incidencias.
create or replace function public.admin_estado()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('usuario', (select usuario from public.perfiles where id = (select auth.uid())),
    'es_admin', public.es_admin(), 'aal', coalesce((select auth.jwt()) ->> 'aal', 'aal1'),
    'pendientes', case when public.es_admin() and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' then (select count(*) from public.reportes where atendido_en is null) end,
    'incidencias', case when public.es_admin() and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' then (select count(*) from public.incidencias()) end);
$$;

revoke execute on function public.incidencias, public.incidencias_por_avisar, public.admin_salud, public.admin_pedir_ingesta, public.admin_partidos, public.admin_partido,
  public.recalificar_jornada, public.ajustar_ventana, public.admin_corregir_marcador, public.admin_soltar_marcador, public.admin_mover_partido, public.admin_soltar_jornada,
  public.admin_estado from public, anon, authenticated;
grant execute on function public.admin_salud, public.admin_pedir_ingesta, public.admin_partidos, public.admin_partido, public.admin_corregir_marcador, public.admin_soltar_marcador,
  public.admin_mover_partido, public.admin_soltar_jornada, public.admin_estado to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('incidencias', 'incidencias_por_avisar', 'admin_salud', 'admin_pedir_ingesta', 'admin_partidos', 'admin_partido', 'admin_corregir_marcador',
                    'admin_soltar_marcador', 'admin_mover_partido', 'admin_soltar_jornada', 'recalificar_jornada', 'ajustar_ventana')
order by 1;
