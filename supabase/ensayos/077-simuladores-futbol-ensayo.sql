-- Ensayo de la 077 en producción: corre la migración y la deshace (termina con «ENSAYO {…}»).
begin;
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

do $$
declare u jsonb := public.simulacion_futbol_entrada('champions'); m jsonb := public.simulacion_futbol_entrada('liga-mx'); r jsonb;
begin
  r := jsonb_build_object(
    'ucl_equipos_36', jsonb_array_length(u->'equipos') = 36,
    'ucl_jugados', jsonb_array_length(u->'jugados'),
    'ucl_pendientes', jsonb_array_length(u->'pendientes'),
    'ucl_llave_0', jsonb_array_length(u->'llave') = 0,
    'mx_equipos_18', jsonb_array_length(m->'equipos') = 18,
    'mx_pendientes_153', jsonb_array_length(m->'pendientes') = 153,
    'mx_previos_153', jsonb_array_length(m->'previos') = 153,
    'huellas', (u->>'huella') is not null and (m->>'huella') is not null,
    'otra_liga_null', public.simulacion_futbol_entrada('laliga') is null and public.simulador_futbol('nfl') is null,
    'sin_simulacion_aun', public.simulador_futbol('champions') is null,
    'anon_no_entrada', not has_function_privilege('anon', 'public.simulacion_futbol_entrada(text)', 'execute'),
    'auth_no_entrada', not has_function_privilege('authenticated', 'public.simulacion_futbol_entrada(text)', 'execute'),
    'anon_lee', has_function_privilege('anon', 'public.simulador_futbol(text)', 'execute'),
    'nfl_intacto', (public.simulador_nfl() is not null));
  raise exception 'ENSAYO %', r;
end $$;
