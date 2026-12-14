-- 072 · Simulador de postemporada de la NFL · paso 4: dónde se guarda la simulación
-- ---------------------------------------------------------------------------
-- Decidido el 14 de diciembre de 2026 (docs/etapa-6/decisiones.md §9, D1–D10
-- validadas a las 14:18 CDMX; paso 3 validado a las 14:54 CDMX):
--
-- · La simulación de la temporada (10,000 vueltas, desempates oficiales) la
--   corre el SERVIDOR, al final de la ingesta, y se guarda en `liga_datos` con
--   tipo 'simulacion'. El teléfono y la web solo la leen.
-- · La probabilidad de cada partido pendiente es **Fuerza 23** (el Elo propio,
--   packages/reglas/src/fuerza.ts). La NFL no tiene predicción del proveedor
--   (la de `partido_detalle.datos->prediccion` es solo de futbol, 016) y la
--   línea del mercado de `partido_contexto` es solo de Pronos: esta migración
--   NO la lee, a propósito.
-- · El escenario de cada persona no se guarda aquí: vive en su teléfono (D6).
--
-- Tres piezas:
--   1. `liga_datos.tipo` admite 'simulacion'.
--   2. `simulacion_nfl_entrada()`: lo que necesita la ingesta (equipos con su
--      división, partidos de temporada regular y una huella para no repetir la
--      corrida si nada cambió). Solo service_role.
--   3. `simulador_nfl()`: lo que pintan la app y la web sin cuenta (la
--      simulación guardada + la prenda de cada equipo). anon y authenticated:
--      no lleva nada personal ni nada de Pronos.
--
-- Idempotente: se puede correr dos veces.

do $$ begin
  if to_regclass('public.liga_datos') is null or to_regprocedure('public.guardar_liga_datos(text,text,jsonb)') is null then
    raise exception 'Proyecto equivocado: falta liga_datos (016). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- 1 · El nuevo tipo ---------------------------------------------------------
alter table public.liga_datos drop constraint if exists liga_datos_tipo_check;
alter table public.liga_datos add constraint liga_datos_tipo_check
  check (tipo in ('posiciones', 'goles', 'asistencias', 'amarillas', 'rojas', 'simulacion'));

-- 2 · La entrada de la ingesta ----------------------------------------------
-- Devuelve null fuera de temporada. Los ids de equipo van como texto (las
-- reglas trabajan con texto). Cancelado no entra; pospuesto cuenta como
-- pendiente (se juega después). La huella cambia con cualquier resultado,
-- estatus o cambio de división: si coincide con la guardada, no hay que correr.
create or replace function public.simulacion_nfl_entrada()
returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (
    select tt.id from public.temporadas tt join public.ligas l on l.id = tt.liga_id
    where l.clave = 'nfl' and tt.vigente and l.activa
  ),
  eq as (
    select e.id, e.division from public.equipos e
    where e.liga_id = (select id from public.ligas where clave = 'nfl') and e.activo and e.division is not null
  ),
  pa as (
    select p.id, p.local_id, p.visitante_id, p.inicia_en, p.estatus, p.goles_local, p.goles_visitante, j.numero, j.nombre
    from public.partidos p join public.jornadas j on j.id = p.jornada_id
    where j.temporada_id = (select id from t) and j.tipo = 'regular' and p.estatus <> 'cancelado'
  ),
  jugados as (
    select coalesce(jsonb_agg(jsonb_build_array(local_id::text, visitante_id::text, goles_local, goles_visitante) order by inicia_en, id), '[]'::jsonb) as j
    from pa where estatus = 'final' and goles_local is not null and goles_visitante is not null
  ),
  pendientes as (
    select coalesce(jsonb_agg(jsonb_build_object('partido', id, 'local', local_id::text, 'visita', visitante_id::text,
                                                 'inicia_en', inicia_en, 'jornada', numero, 'nombre', nombre) order by inicia_en, id), '[]'::jsonb) as j
    from pa where not (estatus = 'final' and goles_local is not null and goles_visitante is not null)
  )
  select case when exists (select 1 from t) then jsonb_build_object(
    'temporada', (select id from t),
    'equipos', (select coalesce(jsonb_agg(jsonb_build_object('id', id::text, 'division', division) order by id), '[]'::jsonb) from eq),
    'jugados', (select j from jugados),
    'pendientes', (select j from pendientes),
    'huella', md5((select j::text from jugados) || (select j::text from pendientes)
                  || (select coalesce(string_agg(id || division, ',' order by id), '') from eq)),
    'huella_guardada', (select d.datos->>'huella' from public.liga_datos d where d.temporada_id = (select id from t) and d.tipo = 'simulacion')
  ) end;
$$;

-- 3 · La lectura de la app y la web -----------------------------------------
create or replace function public.simulador_nfl()
returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (
    select tt.id, tt.nombre from public.temporadas tt join public.ligas l on l.id = tt.liga_id
    where l.clave = 'nfl' and tt.vigente and l.activa
  ),
  d as (
    select ld.datos, ld.actualizado_en from public.liga_datos ld where ld.temporada_id = (select id from t) and ld.tipo = 'simulacion'
  )
  select case when exists (select 1 from d) then jsonb_build_object(
    'temporada', (select nombre from t),
    'actualizado_en', (select actualizado_en from d),
    'equipos', (select coalesce(jsonb_agg(jsonb_build_object(
                   'id', e.id::text, 'abrev', e.abreviatura, 'nombre', e.nombre, 'corto', e.nombre_corto,
                   'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron, 'division', e.division) order by e.id), '[]'::jsonb)
                from public.equipos e
                where e.liga_id = (select id from public.ligas where clave = 'nfl') and e.activo and e.division is not null),
    'simulacion', (select datos - 'huella' from d)
  ) end;
$$;

revoke execute on function public.simulacion_nfl_entrada(), public.simulador_nfl() from public, anon, authenticated;
grant execute on function public.simulador_nfl() to anon, authenticated;

select 'tipo simulacion' as objeto,
       pg_get_constraintdef((select oid from pg_constraint where conname = 'liga_datos_tipo_check' and conrelid = 'public.liga_datos'::regclass)) like '%simulacion%' as bien
union all select 'entrada cerrada a anon', not has_function_privilege('anon', 'public.simulacion_nfl_entrada()', 'execute')
union all select 'entrada cerrada a authenticated', not has_function_privilege('authenticated', 'public.simulacion_nfl_entrada()', 'execute')
union all select 'lectura para anon', has_function_privilege('anon', 'public.simulador_nfl()', 'execute')
union all select 'lectura para authenticated', has_function_privilege('authenticated', 'public.simulador_nfl()', 'execute');
