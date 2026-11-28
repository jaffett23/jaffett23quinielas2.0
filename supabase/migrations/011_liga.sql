-- 011 · Dentro de una liga: la jornada, la ficha del partido y la tabla
-- Cuatro lecturas, una por pantalla. Postgres decide qué se puede ver: los
-- marcadores ajenos solo salen cuando el partido ya cerró (empezó).

do $$ begin
  if to_regprocedure('public.jornada_en_curso(integer)') is null then
    raise exception 'Proyecto equivocado: falta jornada_en_curso (007). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── Abrir una liga: sus jornadas, cuál toca y cómo voy ──────────────────────
create or replace function public.liga_abierta(p_liga text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (
    select l.id, l.clave, l.nombre, d.clave as deporte, d.marcador_max, t.id as temporada_id, t.nombre as temporada
    from public.ligas l join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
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
    'en_curso', public.jornada_en_curso(l.temporada_id),
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) order by j.numero)
                          from public.jornadas j where j.temporada_id = l.temporada_id), '[]'::jsonb),
    'puntos', coalesce((select puntos from tabla where usuario_id = (select id from yo)), 0),
    'puesto', (select puesto from tabla where usuario_id = (select id from yo))
  ) from l;
$$;

-- ── Los partidos de una jornada, con mi marcador y mis puntos ───────────────
create or replace function public.jornada_partidos(p_jornada integer)
returns table (
  partido_id bigint, inicia_en timestamptz, estatus public.estatus_partido,
  goles_local smallint, goles_visitante smallint, penales text, minuto text,
  local text, local_nombre text, local_color1 text, local_color2 text, local_patron text,
  visitante text, visitante_nombre text, visitante_color1 text, visitante_color2 text, visitante_patron text,
  mi_local smallint, mi_visitante smallint, puntos smallint
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.inicia_en, p.estatus, p.goles_local, p.goles_visitante,
         case when p.ganador_penales_id = p.local_id then 'local' when p.ganador_penales_id = p.visitante_id then 'visitante' end,
         p.minuto,
         el.abreviatura, el.nombre_corto, el.color_primario, el.color_secundario, el.patron,
         ev.abreviatura, ev.nombre_corto, ev.color_primario, ev.color_secundario, ev.patron,
         pr.local, pr.visitante, pp.total
  from public.partidos p
  join public.equipos el on el.id = p.local_id
  join public.equipos ev on ev.id = p.visitante_id
  left join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = (select auth.uid())
  left join public.puntajes_partido pp on pp.partido_id = p.id and pp.usuario_id = (select auth.uid())
  where p.jornada_id = p_jornada
  order by p.inicia_en, p.id;
$$;

-- ── La ficha de un partido ──────────────────────────────────────────────────
-- Cómo llegan los dos equipos (posición, récord y últimos cinco en la temporada)
-- y lo que pusieron Pronos y mis amigos. Antes del cierre solo se dice cuántos
-- ya llenaron; los marcadores salen cuando el partido empezó.
create or replace function public.ficha_partido(p_partido bigint)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_p public.partidos%rowtype;
  v_temporada integer;
  v_cerrado boolean;
  v_equipos jsonb;
  v_otros jsonb;
  v_reparto jsonb;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select * into v_p from public.partidos where id = p_partido;
  if not found then raise exception 'partido_no_existe'; end if;
  select temporada_id into v_temporada from public.jornadas where id = v_p.jornada_id;
  v_cerrado := v_p.estatus not in ('programado', 'pospuesto') or now() >= v_p.inicia_en;

  with jugados as (
    select q.id, q.inicia_en, q.local_id, q.visitante_id, q.goles_local gl, q.goles_visitante gv, j.tipo
    from public.partidos q join public.jornadas j on j.id = q.jornada_id
    where j.temporada_id = v_temporada and q.estatus = 'final' and q.goles_local is not null and q.goles_visitante is not null
  ),
  lados as (
    select local_id as equipo_id, inicia_en, tipo, gl as gf, gv as gc from jugados
    union all
    select visitante_id, inicia_en, tipo, gv, gl from jugados
  ),
  cuenta as (
    select equipo_id,
           count(*) filter (where gf > gc) g, count(*) filter (where gf = gc) e, count(*) filter (where gf < gc) p,
           sum(gf - gc) dif, sum(gf) gf
    from lados where tipo = 'regular' group by equipo_id
  ),
  puestos as (
    select equipo_id, g, e, p, rank() over (order by g * 3 + e desc, dif desc, gf desc) puesto from cuenta
  ),
  forma as (
    select equipo_id, string_agg(case when gf > gc then 'G' when gf = gc then 'E' else 'P' end, '' order by inicia_en desc) f
    from (select *, row_number() over (partition by equipo_id order by inicia_en desc) n from lados) x
    where n <= 5 group by equipo_id
  )
  select jsonb_object_agg(case when eq.id = v_p.local_id then 'local' else 'visitante' end,
           jsonb_build_object('puesto', pu.puesto, 'g', coalesce(pu.g, 0), 'e', coalesce(pu.e, 0), 'p', coalesce(pu.p, 0), 'forma', coalesce(fo.f, '')))
  into v_equipos
  from public.equipos eq
  left join puestos pu on pu.equipo_id = eq.id
  left join forma fo on fo.equipo_id = eq.id
  where eq.id in (v_p.local_id, v_p.visitante_id);

  -- Pronos y mis amigos.
  with circulo as (
    select pf.id, pf.usuario, pf.es_ia
    from public.perfiles pf
    where pf.id <> v_yo and (
      pf.es_ia
      or exists (select 1 from public.amistades a where a.estatus = 'aceptada'
                 and ((a.solicitante_id = v_yo and a.receptor_id = pf.id) or (a.receptor_id = v_yo and a.solicitante_id = pf.id))))
  )
  select case when v_cerrado then
           coalesce(jsonb_agg(jsonb_build_object('usuario', c.usuario, 'es_ia', c.es_ia, 'semilla', b.semilla,
                              'local', pr.local, 'visitante', pr.visitante, 'puntos', pp.total)
                    order by c.es_ia desc, pp.total desc nulls last, c.usuario), '[]'::jsonb)
         else jsonb_build_object('llenaron', count(*)) end
  into v_otros
  from circulo c
  join public.predicciones pr on pr.usuario_id = c.id and pr.partido_id = p_partido
  left join public.puntajes_partido pp on pp.usuario_id = c.id and pp.partido_id = p_partido
  left join public.blobatares b on b.usuario_id = c.id;

  -- Qué dijo mi país: local, empate o visitante. Solo desde el cierre.
  if v_cerrado then
    select jsonb_build_object(
      'local', count(*) filter (where pr.local > pr.visitante),
      'empate', count(*) filter (where pr.local = pr.visitante),
      'visitante', count(*) filter (where pr.local < pr.visitante))
    into v_reparto
    from public.predicciones pr
    join public.perfiles pf on pf.id = pr.usuario_id
    where pr.partido_id = p_partido and pf.pais_codigo = (select pais_codigo from public.perfiles where id = v_yo);
  end if;

  return jsonb_build_object(
    'cerrado', v_cerrado, 'estadio', v_p.estadio, 'ciudad', v_p.ciudad,
    'equipos', coalesce(v_equipos, '{}'::jsonb),
    'otros', v_otros, 'reparto', v_reparto,
    'desglose', (select jsonb_build_object('local', pp.pts_local, 'visitante', pp.pts_visitante, 'resultado', pp.pts_resultado)
                 from public.puntajes_partido pp where pp.partido_id = p_partido and pp.usuario_id = v_yo));
end;
$$;

-- ── La tabla de una liga ────────────────────────────────────────────────────
-- Ámbito: 'pais' (mi país) o 'amigos' (mis amigos, Pronos y yo). Ordena por la
-- temporada o por la jornada pedida. Devuelve los primeros 100 y siempre mi fila.
create or replace function public.tabla_liga(p_liga text, p_jornada integer, p_ambito text default 'pais', p_orden text default 'temporada')
returns table (puesto integer, usuario_id uuid, usuario text, es_ia boolean, semilla bigint, jornada integer, total integer, soy_yo boolean, jugadores integer)
language sql stable security definer set search_path = '' as $$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  temp as (
    select t.id from public.temporadas t join public.ligas l on l.id = t.liga_id
    where l.clave = p_liga and t.vigente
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
    -- Sale quien ya juega esta liga; yo, siempre.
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

revoke execute on function public.liga_abierta, public.jornada_partidos, public.ficha_partido, public.tabla_liga from public, anon;
grant execute on function public.liga_abierta, public.jornada_partidos, public.ficha_partido, public.tabla_liga to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('liga_abierta', 'jornada_partidos', 'ficha_partido', 'tabla_liga') order by 1;
