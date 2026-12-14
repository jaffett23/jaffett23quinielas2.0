-- 061 · Una tarjeta por partido: de cada persona y plataforma, solo la instalación más reciente.
--
-- Pedido por Braulio el 14 de diciembre de 2026 («las tarjetas salen repetidas y se tardan mucho
-- después de un partido en quitarse»). Lo que pasaba (medido en la base ese día):
--   · Su iPhone tenía DOS instalaciones registradas: la de la compilación interna (vista por última
--     vez el 11 dic) y la de la 2.1.0 de TestFlight (la de hoy). El token de arranque de la vieja
--     seguía vivo en Apple, así que el servidor arrancaba dos tarjetas por partido en el mismo
--     teléfono.
--   · La de la instalación vieja nunca recibía su token de actualización (la app ya entrega con el
--     id nuevo): 17 de 19 filas sin token desde el 12 dic. Sin ese token no hay actualización ni
--     final: se quedaba congelada en el primer minuto hasta que iOS la quitaba, horas después.
--   · Dos tarjetas nuevas a la vez además bloquean a la buena (la app no sabe cuál es la del
--     servidor y ninguna entrega su token).
--
-- Lo que hace:
--   1. actividades_candidatas(): de cada persona y plataforma solo cuenta la instalación que se vio
--      al último. Quien use dos iPhone con la misma cuenta ve la tarjeta en el que abrió más
--      reciente (lectura mía: es raro y es el mismo criterio de «la cuenta está aquí»).
--   2. Cierra lo que tengan abierto las instalaciones que quedan fuera (motivo «apagado»).
-- Idempotente; reescribe la función de la 056 sin tocar nada más.

do $$ begin
  if to_regclass('public.actividades_aparatos') is null or to_regprocedure('public.actividades_candidatas()') is null
     or to_regprocedure('public.fantasy_actividad(uuid)') is null then
    raise exception 'Proyecto equivocado o falta la 056: no hay actividades_aparatos, actividades_candidatas o fantasy_actividad. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Solo la instalación más reciente ────────────────────────────────────

create or replace function public.actividades_candidatas()
returns jsonb language sql stable security definer set search_path = '' as $$
  with encendidas as (
    select a.*, coalesce(pa.en_pantalla, true) as encendido from public.actividades_aparatos a
    left join public.preferencias_avisos pa on pa.usuario_id = a.usuario_id
    -- Sin token de arranque solo cuenta si ya lleva una que arrancó la app (iOS 16.4–17.1).
    where a.token is not null or exists (select 1 from public.actividades x where x.instalacion = a.instalacion and x.terminada_en is null and x.token is not null)
  ),
  activas as (
    select e.* from encendidas e
    where coalesce((select activa from public.funciones_activas f where f.clave = case e.plataforma when 'ios' then 'actividades' else 'actividad_android' end and f.pais_codigo is null), false)
      and e.visto_en > now() - interval '30 days' and e.errores < 3
      -- Un teléfono, una instalación: de cada persona y plataforma solo la última que se vio (061).
      and not exists (select 1 from public.actividades_aparatos o
                      where o.usuario_id = e.usuario_id and o.plataforma = e.plataforma and o.instalacion <> e.instalacion
                        and (o.visto_en, o.instalacion) > (e.visto_en, e.instalacion))
  ),
  partidos_de as (
    select ac.instalacion, p.id, p.liga_id, p.local_id, p.visitante_id, p.inicia_en, p.estatus, p.goles_local, p.goles_visitante,
           p.ganador_penales_id, p.minuto, l.clave as liga, d.clave as deporte,
           pr.local as mi_local, pr.visitante as mi_visitante,
           e.equipo_id as uep_equipo, e.edicion_id as uep_edicion,
           exists (select 1 from public.equipos_favoritos f where f.usuario_id = ac.usuario_id and f.equipo_id in (p.local_id, p.visitante_id)) as favorito
    from activas ac
    join public.ligas_usuario lu on lu.usuario_id = ac.usuario_id and ac.encendido
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.deportes d on d.id = l.deporte_id
    join public.partidos p on p.liga_id = l.id
    left join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = ac.usuario_id
    left join public.uep_elecciones e on e.partido_id = p.id and e.usuario_id = ac.usuario_id and not e.anulada
    where (p.estatus = 'en_curso' or (p.estatus = 'final' and p.actualizado_en > now() - interval '20 minutes'))
      and (pr.partido_id is not null or e.id is not null)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'instalacion', ac.instalacion, 'plataforma', ac.plataforma, 'token', ac.token, 'entorno', ac.entorno,
    'idioma', coalesce(pp.idioma, 'es'), 'encendido', ac.encendido,
    'actual', (select jsonb_build_object('partido_id', coalesce(x.partido_id, x.jornada_id), 'tipo', x.tipo, 'token', x.token, 'huella', x.huella,
                                         'reloj_desde', x.reloj_desde, 'iniciada_en', x.iniciada_en, 'envios', x.envios)
               from public.actividades x where x.instalacion = ac.instalacion and x.terminada_en is null
               order by x.iniciada_en desc limit 1),
    'cerradas', coalesce((select jsonb_agg(jsonb_build_object('partido_id', coalesce(x.partido_id, x.jornada_id), 'tipo', x.tipo))
                          from public.actividades x where x.instalacion = ac.instalacion and x.terminada_en is not null
                            and x.iniciada_en > now() - interval '1 day'
                            -- Fantasy se despide entre partidos y vuelve con el siguiente: solo cuenta si la quitaste tú.
                            and (x.tipo <> 'fantasy' or x.motivo_fin = 'usuario')), '[]'::jsonb),
    -- Tu jornada de Fantasy (solo iOS: Android aún no tiene su diseño).
    'fantasy', case when ac.plataforma = 'ios' and ac.encendido then public.fantasy_actividad(ac.usuario_id) end,
    'partidos', coalesce((select jsonb_agg(jsonb_build_object(
        'partido_id', c.id, 'liga', c.liga, 'deporte', c.deporte, 'inicia_en', c.inicia_en, 'estatus', c.estatus,
        'goles_local', c.goles_local, 'goles_visitante', c.goles_visitante,
        'penales', case when c.ganador_penales_id = c.local_id then 'local' when c.ganador_penales_id = c.visitante_id then 'visitante' end,
        'minuto', c.minuto,
        'local', jsonb_build_object('abrev', el.abreviatura, 'c1', el.color_primario, 'c2', el.color_secundario, 'patron', el.patron),
        'visitante', jsonb_build_object('abrev', ev.abreviatura, 'c1', ev.color_primario, 'c2', ev.color_secundario, 'patron', ev.patron),
        'mi_local', c.mi_local, 'mi_visitante', c.mi_visitante, 'favorito', c.favorito,
        'uep', case when c.uep_equipo = c.local_id then 'local' when c.uep_equipo = c.visitante_id then 'visitante' end,
        'vidas', (select ue.vidas from public.uep_estado ue where ue.usuario_id = ac.usuario_id and ue.edicion_id = c.uep_edicion)
      ) order by c.inicia_en, c.id)
      from partidos_de c join public.equipos el on el.id = c.local_id join public.equipos ev on ev.id = c.visitante_id
      where c.instalacion = ac.instalacion), '[]'::jsonb)
  )), '[]'::jsonb)
  from activas ac left join public.perfiles_privado pp on pp.id = ac.usuario_id;
$$;

-- ── 2. Lo abierto de las que quedan fuera se cierra ────────────────────────

update public.actividades x set terminada_en = now(), motivo_fin = 'apagado'
where x.terminada_en is null and exists (
  select 1 from public.actividades_aparatos e join public.actividades_aparatos o
    on o.usuario_id = e.usuario_id and o.plataforma = e.plataforma and o.instalacion <> e.instalacion
   and (o.visto_en, o.instalacion) > (e.visto_en, e.instalacion)
  where e.instalacion = x.instalacion);

-- ── Permisos ───────────────────────────────────────────────────────────────

revoke execute on function public.actividades_candidatas() from public, anon, authenticated;
grant execute on function public.actividades_candidatas() to service_role;
