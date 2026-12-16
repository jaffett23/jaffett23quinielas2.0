-- 077 · Simuladores de la Champions y de la Liga MX · paso 4: la entrada y la lectura
-- ---------------------------------------------------------------------------
-- Decidido el 15 de diciembre de 2026 (docs/etapa-6/65-simuladores-ligas-paso-1.md,
-- D1–D10 validadas a las 14:00 CDMX), artefacto 68 elegido el 16 de diciembre
-- (10:40 CDMX) y paso 3 validado el 16 de diciembre (14:38 CDMX). Gemela de la 072.
--
-- · La simulación (10,000 vueltas, desempates oficiales, llave con su sorteo o
--   Liguilla con re-siembra) la corre el SERVIDOR al final de la ingesta y se
--   guarda en `liga_datos` con tipo 'simulacion' (ya admitido por la 072; la 074
--   ya lo excluye de `liga_equipos`). El teléfono y la web solo la leen.
-- · Relleno de cada pendiente (D6): la probabilidad del proveedor
--   (`partido_detalle.datos->prediccion`, rotulada) y, si no la hay, Fuerza 23.
--   La línea del mercado de `partido_contexto` NO se lee aquí, a propósito.
-- · El escenario de cada persona no se guarda: vive en su teléfono y en el enlace.
--
-- Dos piezas, cada una con `p_liga` ('champions' o 'liga-mx'; otra liga = null):
--   1. `simulacion_futbol_entrada(p_liga)`: equipos, partidos de la fase regular
--      (jugados y pendientes con la predicción del proveedor), la llave
--      (partidos de eliminatoria publicados, jugados o no, en orden de fecha), la
--      temporada anterior (Fuerza 23 de la Liga MX arranca con el arrastre) y una
--      huella para no repetir la corrida si nada cambió. Solo service_role.
--   2. `simulador_futbol(p_liga)`: lo que pintan la app y la web sin cuenta (la
--      simulación guardada + la prenda de cada equipo). anon y authenticated:
--      nada personal, nada de Pronos, nada del mercado.
--
-- Idempotente: se puede correr dos veces.

do $$ begin
  if to_regclass('public.liga_datos') is null or to_regprocedure('public.simulador_nfl()') is null then
    raise exception 'Proyecto equivocado o falta la 072 (simulador_nfl). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- 1 · La entrada de la ingesta ----------------------------------------------
create or replace function public.simulacion_futbol_entrada(p_liga text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (
    select l.id from public.ligas l where l.clave = p_liga and p_liga in ('champions', 'liga-mx') and l.activa
  ),
  t as (
    select tt.id, tt.inicia from public.temporadas tt where tt.liga_id = (select id from l) and tt.vigente
  ),
  previa as (
    select tt.id from public.temporadas tt
    where tt.liga_id = (select id from l) and not tt.vigente and tt.inicia < (select inicia from t)
    order by tt.inicia desc limit 1
  ),
  pa as (
    select p.id, p.local_id, p.visitante_id, p.inicia_en, p.estatus, p.goles_local, p.goles_visitante,
           p.ganador_penales_id, j.tipo, j.numero, j.nombre
    from public.partidos p join public.jornadas j on j.id = p.jornada_id
    where j.temporada_id = (select id from t) and p.estatus <> 'cancelado' and j.tipo in ('regular', 'eliminatoria')
  ),
  jugados as (
    select coalesce(jsonb_agg(jsonb_build_array(local_id::text, visitante_id::text, goles_local, goles_visitante) order by inicia_en, id), '[]'::jsonb) as j
    from pa where tipo = 'regular' and estatus = 'final' and goles_local is not null and goles_visitante is not null
  ),
  pendientes as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'partido', pa.id, 'local', pa.local_id::text, 'visita', pa.visitante_id::text,
             'inicia_en', pa.inicia_en, 'jornada', pa.numero, 'nombre', pa.nombre,
             'proveedor', case when d.datos -> 'prediccion' ? 'local' then jsonb_build_object(
                            'local', d.datos -> 'prediccion' -> 'local', 'empate', d.datos -> 'prediccion' -> 'empate',
                            'visita', d.datos -> 'prediccion' -> 'visitante') end
           ) order by pa.inicia_en, pa.id), '[]'::jsonb) as j
    from pa left join public.partido_detalle d on d.partido_id = pa.id
    where pa.tipo = 'regular' and not (pa.estatus = 'final' and pa.goles_local is not null and pa.goles_visitante is not null)
  ),
  llave as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'partido', id, 'local', local_id::text, 'visita', visitante_id::text, 'inicia_en', inicia_en, 'nombre', nombre,
             'gl', case when estatus = 'final' then goles_local end,
             'gv', case when estatus = 'final' then goles_visitante end,
             'penales', case when estatus = 'final' then ganador_penales_id::text end
           ) order by inicia_en, id), '[]'::jsonb) as j
    from pa where tipo = 'eliminatoria'
  ),
  previos as (
    select coalesce(jsonb_agg(jsonb_build_array(p.local_id::text, p.visitante_id::text, p.goles_local, p.goles_visitante) order by p.inicia_en, p.id), '[]'::jsonb) as j
    from public.partidos p join public.jornadas j on j.id = p.jornada_id
    where j.temporada_id = (select id from previa) and j.tipo = 'regular' and p.estatus = 'final'
      and p.goles_local is not null and p.goles_visitante is not null
  ),
  equipos as (
    select coalesce(jsonb_agg(x.id::text order by x.id), '[]'::jsonb) as j
    from (select local_id as id from pa where tipo = 'regular' union select visitante_id from pa where tipo = 'regular') x
  )
  select case when exists (select 1 from t) then jsonb_build_object(
    'liga', p_liga,
    'temporada', (select id from t),
    'equipos', (select j from equipos),
    'jugados', (select j from jugados),
    'pendientes', (select j from pendientes),
    'llave', (select j from llave),
    'previos', (select j from previos),
    'huella', md5((select j::text from equipos) || (select j::text from jugados) || (select j::text from pendientes)
                  || (select j::text from llave) || (select j::text from previos)),
    'huella_guardada', (select d.datos ->> 'huella' from public.liga_datos d where d.temporada_id = (select id from t) and d.tipo = 'simulacion')
  ) end;
$$;

-- 2 · La lectura de la app y la web -----------------------------------------
create or replace function public.simulador_futbol(p_liga text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (
    select l.id from public.ligas l where l.clave = p_liga and p_liga in ('champions', 'liga-mx') and l.activa
  ),
  t as (
    select tt.id, tt.nombre from public.temporadas tt where tt.liga_id = (select id from l) and tt.vigente
  ),
  d as (
    select ld.datos, ld.actualizado_en from public.liga_datos ld where ld.temporada_id = (select id from t) and ld.tipo = 'simulacion'
  )
  select case when exists (select 1 from d) then jsonb_build_object(
    'liga', p_liga,
    'temporada', (select nombre from t),
    'actualizado_en', (select actualizado_en from d),
    'equipos', (select coalesce(jsonb_agg(jsonb_build_object(
                   'id', e.id::text, 'abrev', e.abreviatura, 'nombre', e.nombre, 'corto', e.nombre_corto,
                   'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron) order by e.id), '[]'::jsonb)
                from public.equipos e
                where e.id in (select k::int from d cross join lateral jsonb_object_keys(d.datos -> 'equipos') k)),
    'simulacion', (select datos - 'huella' from d)
  ) end;
$$;

revoke execute on function public.simulacion_futbol_entrada(text), public.simulador_futbol(text) from public, anon, authenticated;
grant execute on function public.simulador_futbol(text) to anon, authenticated;

select 'entrada cerrada a anon' as objeto, not has_function_privilege('anon', 'public.simulacion_futbol_entrada(text)', 'execute') as bien
union all select 'entrada cerrada a authenticated', not has_function_privilege('authenticated', 'public.simulacion_futbol_entrada(text)', 'execute')
union all select 'lectura para anon', has_function_privilege('anon', 'public.simulador_futbol(text)', 'execute')
union all select 'lectura para authenticated', has_function_privilege('authenticated', 'public.simulador_futbol(text)', 'execute')
union all select 'otra liga = null', public.simulacion_futbol_entrada('nfl') is null and public.simulador_futbol('laliga') is null
union all select 'champions con 36 equipos', jsonb_array_length(public.simulacion_futbol_entrada('champions') -> 'equipos') = 36
union all select 'liga mx con 18 equipos', jsonb_array_length(public.simulacion_futbol_entrada('liga-mx') -> 'equipos') = 18;
