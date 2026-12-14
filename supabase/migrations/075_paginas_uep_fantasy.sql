-- 075 · Las páginas públicas de Último en pie y Fantasy por liga
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 14 de diciembre de 2026; artefacto 66 elegido y D1–D8
-- validadas ese día a las 17:27 CDMX (docs/etapa-6/decisiones.md §11):
-- Último en pie A «Elige uno», Fantasy C «El once de la jornada».
--
-- Dos lecturas para el sitio sin sesión, como `liga_publica` (041). Las dos son
-- de solo lectura y llevan SOLO datos de partidos, equipos y jugadores reales:
--
-- · Nada de personas (D6): ni tablas, ni elecciones ajenas, ni cifras agregadas
--   («el 40 % eligió…»), que con tan pocas cuentas delatarían a alguien.
--   La única cuenta que aparece es Pronos, en Último en pie, y solo con su
--   partido ya empezado: la misma regla con la que se ve su marcador (041).
-- · La probabilidad (D4): en futbol, la del proveedor (`partido_detalle.datos
--   ->prediccion`), rotulada en la página; en la NFL, la de Fuerza 23 que ya es
--   pública en `simulador_nfl()` (072). La línea del mercado de
--   `partido_contexto` NO se lee aquí, a propósito: nunca sale a la app.
-- · Fantasy de práctica (D5): precios de la edición vigente y los puntos de la
--   última jornada que contó y terminó, para «cuánto habría hecho este once».
--   Si la edición todavía no juega ninguna (Liga MX antes del 8 de enero), la
--   referencia es la última jornada que contó de la liga, y lo dice.
-- · Con la mecánica apagada en `funciones_activas`, o sin la liga, devuelven null.
--
-- Idempotente. Se aplica en el SQL Editor.

do $$ begin
  if to_regprocedure('public.uep_jornada(integer)') is null
     or to_regprocedure('public.fantasy_cuenta(integer)') is null
     or to_regprocedure('public.simulador_nfl()') is null then
    raise exception 'Proyecto equivocado: faltan uep_jornada, fantasy_cuenta o simulador_nfl. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- 1 · Último en pie ---------------------------------------------------------
create or replace function public.uep_publica(p_clave text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (
    select l.id, l.clave, l.nombre, d.clave as deporte
    from public.ligas l join public.deportes d on d.id = l.deporte_id
    where l.clave = p_clave and l.activa and 'ultimo_en_pie' = any (l.modalidades)
      and public.funcion_activa('ultimo_en_pie')
  ), t as (
    select t.id, t.nombre from public.temporadas t join l on l.id = t.liga_id where t.vigente order by t.inicia desc limit 1
  ), j as (
    select j.id, j.numero, j.nombre from public.jornadas j where j.id = (select public.uep_jornada(t.id) from t)
  ), ed as (
    select e.* from public.uep_ediciones e where e.id = (select public.uep_edicion_actual(t.id) from t)
  ), sim as (
    -- Fuerza 23, solo para la NFL: la probabilidad de que gane el local en cada partido pendiente.
    select (x ->> 'partido')::bigint as partido_id, (x ->> 'prob')::numeric as prob
    from public.liga_datos ld cross join lateral jsonb_array_elements(ld.datos -> 'pendientes') x
    where ld.tipo = 'simulacion' and ld.temporada_id = (select id from t) and (select deporte from l) = 'americano'
  ), pr as (
    select e.partido_id, e.equipo_id from public.uep_elecciones e
    where e.usuario_id = public.pronos_id() and e.jornada_id = (select id from j) and not e.anulada
  ), lado as (
    select eq.id, jsonb_build_object('id', eq.id, 'abr', eq.abreviatura, 'nombre', eq.nombre_corto,
                                     'c1', eq.color_primario, 'c2', eq.color_secundario, 'patron', eq.patron) as js
    from public.equipos eq where eq.liga_id = (select id from l)
  )
  select jsonb_build_object(
    'clave', l.clave, 'nombre', l.nombre, 'deporte', l.deporte, 'temporada', (select nombre from t),
    'ahora', now(), 'vidas', 5,
    'jornada', (select jsonb_build_object('numero', j.numero, 'nombre', j.nombre) from j),
    'edicion', (select jsonb_build_object(
                  'numero', ed.numero,
                  'de', (select count(*) from public.uep_ediciones x where x.temporada_id = ed.temporada_id),
                  'primera', (select jj.nombre from public.jornadas jj where jj.temporada_id = ed.temporada_id and jj.numero = ed.primera),
                  'ultima', (select jj.nombre from public.jornadas jj where jj.temporada_id = ed.temporada_id and jj.numero = ed.ultima))
                from ed),
    'partidos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'inicia_en', p.inicia_en, 'estatus', p.estatus, 'minuto', p.minuto,
        'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante, 'empezo', p.inicia_en <= now(),
        'local', el.js, 'visitante', ev.js,
        'prob', case
          when s.prob is not null then jsonb_build_object('fuente', 'fuerza23', 'local', round(s.prob * 100), 'empate', null, 'visitante', 100 - round(s.prob * 100))
          when pd.datos -> 'prediccion' ->> 'local' is not null then jsonb_build_object('fuente', 'proveedor',
                 'local', (pd.datos -> 'prediccion' ->> 'local')::numeric, 'empate', (pd.datos -> 'prediccion' ->> 'empate')::numeric,
                 'visitante', (pd.datos -> 'prediccion' ->> 'visitante')::numeric)
        end,
        'pronos', case when p.inicia_en <= now() and pr.equipo_id is not null then pr.equipo_id end
      ) order by p.inicia_en, p.id)
      from public.partidos p
      join lado el on el.id = p.local_id
      join lado ev on ev.id = p.visitante_id
      left join sim s on s.partido_id = p.id
      left join public.partido_detalle pd on pd.partido_id = p.id and (select deporte from l) = 'futbol'
      left join pr on pr.partido_id = p.id
      where p.jornada_id = (select id from j) and p.estatus <> 'cancelado'
    ), '[]'::jsonb)
  ) from l;
$$;
revoke all on function public.uep_publica(text) from public;
grant execute on function public.uep_publica(text) to anon, authenticated, service_role;

-- 2 · Fantasy ---------------------------------------------------------------
create or replace function public.fantasy_publica(p_clave text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (
    select l.id, l.clave, l.nombre from public.ligas l
    where l.clave = p_clave and l.activa and public.funcion_activa('fantasy')
  ), t as (
    -- La edición de Fantasy es la temporada vigente con precios (como la app).
    select t.id, t.nombre from public.temporadas t join l on l.id = t.liga_id
    where t.vigente and exists (select 1 from public.fantasy_precios fp where fp.temporada_id = t.id)
    order by t.inicia desc limit 1
  ), ab as (
    select j.id, j.numero, j.nombre, j.tipo,
           (select min(p.inicia_en) from public.partidos p where p.jornada_id = j.id and p.estatus in ('programado', 'en_curso')) as cierra_en
    from public.jornadas j where j.id = (select public.fantasy_jornada_abierta(t.id) from t)
  ), ref as (
    -- La última jornada que contó y terminó: de esta edición si ya jugó alguna; si no, de la liga.
    select j.id, j.numero, j.nombre, tt.id as temporada_id, tt.nombre as temporada
    from public.jornadas j join public.temporadas tt on tt.id = j.temporada_id
    where tt.liga_id = (select id from l) and public.fantasy_cuenta(j.id)
      and exists (select 1 from public.partidos p join public.fantasy_cifras c on c.partido_id = p.id where p.jornada_id = j.id)
      and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus in ('programado', 'en_curso'))
    order by (tt.id = (select id from t)) desc, (select max(p.inicia_en) from public.partidos p where p.jornada_id = j.id) desc
    limit 1
  ), pts as (
    select c.jugador_id, sum(c.puntos)::int as puntos, sum(c.minutos)::int as minutos
    from public.fantasy_cifras c join public.partidos p on p.id = c.partido_id
    where p.jornada_id = (select id from ref) group by c.jugador_id
  ), base as (
    select j.id, j.nombre_corto, j.posicion, fp.precio, coalesce(fp.equipo_id, j.equipo_id) as eq
    from public.fantasy_precios fp join public.fantasy_jugadores j on j.id = fp.jugador_id and j.activo
    where fp.temporada_id = (select id from t)
  )
  select case when exists (select 1 from t) then jsonb_build_object(
    'clave', l.clave, 'nombre', l.nombre, 'temporada', (select nombre from t), 'ahora', now(),
    'reglas', jsonb_build_object(
      'presupuesto', public.fantasy_regla('presupuesto_inicial'),
      'por_equipo', coalesce((select public.fantasy_tope(ab.id) from ab), 3)),
    'abierta', (select jsonb_build_object('numero', ab.numero, 'nombre', ab.nombre, 'tipo', ab.tipo, 'cierra_en', ab.cierra_en) from ab),
    'primera', (select min(p.inicia_en) from public.partidos p join public.jornadas j on j.id = p.jornada_id
                where j.temporada_id = (select id from t) and p.estatus <> 'cancelado'),
    'referencia', (select jsonb_build_object('numero', ref.numero, 'nombre', ref.nombre, 'temporada', ref.temporada,
                                             'de_esta_edicion', ref.temporada_id = (select id from t)) from ref),
    'equipos', (select coalesce(jsonb_object_agg(e.id::text, jsonb_build_array(e.abreviatura, e.nombre_corto, e.color_primario, e.color_secundario, e.patron)), '{}'::jsonb)
                from public.equipos e where e.id in (select distinct eq from base)),
    -- Compacto (hasta ~1,000 jugadores): [id, nombre, posición, equipo, precio, puntos de la referencia o null, estado].
    'jugadores', coalesce((
      select jsonb_agg(jsonb_build_array(b.id, b.nombre_corto, b.posicion, b.eq, b.precio,
                                         case when x.minutos > 0 then x.puntos end,
                                         public.fantasy_estado_equipo(b.eq, (select id from ab)))
                       order by b.precio desc, b.id)
      from base b left join pts x on x.jugador_id = b.id
    ), '[]'::jsonb)
  ) end
  from l;
$$;
revoke all on function public.fantasy_publica(text) from public;
grant execute on function public.fantasy_publica(text) to anon, authenticated, service_role;

-- 3 · Comprobación ----------------------------------------------------------
select 'uep_publica para anon' as que, has_function_privilege('anon', 'public.uep_publica(text)', 'execute') as bien
union all select 'fantasy_publica para anon', has_function_privilege('anon', 'public.fantasy_publica(text)', 'execute')
union all select 'clave falsa = null', public.uep_publica('no-existe') is null and public.fantasy_publica('no-existe') is null
union all select 'Champions sin Último en pie', public.uep_publica('champions') is null
union all select 'NFL sin Fantasy', public.fantasy_publica('nfl') is null
union all select 'Pronos solo con su partido empezado', not exists (
  select 1 from public.ligas l, jsonb_array_elements(public.uep_publica(l.clave) -> 'partidos') x
  where not (x ->> 'empezo')::boolean and x -> 'pronos' <> 'null'::jsonb)
union all select 'la NFL nunca enseña la línea', not exists (
  select 1 from jsonb_array_elements(public.uep_publica('nfl') -> 'partidos') x
  where x -> 'prob' <> 'null'::jsonb and x -> 'prob' ->> 'fuente' <> 'fuerza23');
