-- 007 · Lo que lee Home
-- Una llamada por pantalla, no una por tarjeta. Todo se calcula con el reloj de la base.

-- El patrón del jersey: con los dos colores, es lo que dibuja la prenda del equipo.
alter table public.equipos add column if not exists patron text not null default 'liso'
  check (patron in ('liso', 'rayas', 'aros', 'banda', 'mitades', 'chevron'));

-- La jornada en curso de una temporada: la primera con partidos sin terminar;
-- si ya terminaron todas, la última.
create or replace function public.jornada_en_curso(p_temporada integer)
returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.jornada_id from public.partidos p
       join public.jornadas j on j.id = p.jornada_id
      where j.temporada_id = p_temporada and p.estatus in ('programado', 'en_curso', 'pospuesto')
      order by p.inicia_en limit 1),
    (select j.id from public.jornadas j where j.temporada_id = p_temporada order by j.numero desc limit 1)
  );
$$;

-- Una fila por liga que juega quien pregunta, con lo que enseña Home en los dos modos.
create or replace function public.resumen_home()
returns table (
  liga_id smallint, clave text, nombre text, deporte text, orden smallint, modalidades public.modalidad[],
  jornada_id integer, jornada text,
  partidos integer, llenos integer, cierra_en timestamptz,
  puntos integer, puesto integer,
  uep_vidas smallint, uep_en_pie integer, uep_jugadores integer, uep_puesto integer,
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

-- Los partidos que cierran pronto y aún no tienen tu marcador.
create or replace function public.cierran_pronto(p_minutos integer default 30)
returns table (
  partido_id bigint, liga_id smallint, deporte text, inicia_en timestamptz,
  local text, local_color1 text, local_color2 text, local_patron text,
  visitante text, visitante_color1 text, visitante_color2 text, visitante_patron text
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.liga_id, d.clave, p.inicia_en,
         el.abreviatura, el.color_primario, el.color_secundario, el.patron,
         ev.abreviatura, ev.color_primario, ev.color_secundario, ev.patron
  from public.partidos p
  join public.ligas_usuario lu on lu.liga_id = p.liga_id and lu.usuario_id = (select auth.uid())
  join public.ligas l on l.id = p.liga_id
  join public.deportes d on d.id = l.deporte_id
  join public.equipos el on el.id = p.local_id
  join public.equipos ev on ev.id = p.visitante_id
  where p.estatus = 'programado'
    and p.inicia_en > now() and p.inicia_en <= now() + make_interval(mins => least(greatest(p_minutos, 1), 1440))
    and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = (select auth.uid()))
  order by p.inicia_en;
$$;

revoke execute on function public.jornada_en_curso, public.resumen_home, public.cierran_pronto from public, anon;
grant execute on function public.resumen_home, public.cierran_pronto to authenticated;
