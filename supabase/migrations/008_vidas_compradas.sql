-- 008 · Las vidas compradas de Último en pie
-- Home las pinta de otro color, así que el resumen las trae aparte.
-- Cambia la forma de lo que devuelve resumen_home: hay que borrarla y crearla otra vez.

drop function if exists public.resumen_home();

create function public.resumen_home()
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
    select l.*, d.clave as deporte_clave, t.id as temporada_id, public.jornada_en_curso(t.id) as jornada_id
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
  uep as (
    select e.temporada_id, e.usuario_id, e.vidas,
           rank() over (partition by e.temporada_id order by e.vidas desc, e.diferencia_goles desc) as puesto
    from public.uep_estado e
    join public.perfiles pf on pf.id = e.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where e.temporada_id in (select temporada_id from mias)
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
    (select count(*)::int from uep u where u.temporada_id = m.temporada_id and u.vidas > 0),
    (select count(*)::int from uep u where u.temporada_id = m.temporada_id),
    (select u.puesto::int from uep u where u.temporada_id = m.temporada_id and u.usuario_id = (select id from yo)),
    eq.abreviatura, eq.color_primario, eq.color_secundario, eq.patron,
    (select max(p.inicia_en) from public.partidos p
      where p.jornada_id = m.jornada_id and p.estatus = 'programado' and p.inicia_en > now())
  from mias m
  left join public.jornadas j on j.id = m.jornada_id
  left join public.puntajes_temporada pt on pt.temporada_id = m.temporada_id and pt.usuario_id = (select id from yo)
  left join tabla tb on tb.temporada_id = m.temporada_id and tb.usuario_id = (select id from yo)
  left join public.uep_estado ue on ue.temporada_id = m.temporada_id and ue.usuario_id = (select id from yo)
  left join public.uep_elecciones el on el.jornada_id = m.jornada_id and el.usuario_id = (select id from yo) and not el.anulada
  left join public.equipos eq on eq.id = el.equipo_id
  order by m.orden;
$$;

revoke execute on function public.resumen_home from public, anon;
grant execute on function public.resumen_home to authenticated;
