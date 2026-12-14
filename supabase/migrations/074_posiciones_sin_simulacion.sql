-- 074 · Las posiciones vuelven a la pestaña Liga
--
-- 14 de diciembre de 2026. Braulio vio «Aún no hay posiciones de esta liga» en la NFL. Causa: la
-- 072 guardó en liga_datos una fila tipo 'simulacion' que es un OBJETO, y liga_equipos() (016)
-- hacía jsonb_array_elements sobre TODAS las filas de la temporada: «cannot extract elements
-- from an object», la llamada fallaba y la app pintaba el vacío. Además la simulación se habría
-- colado en «lideres». Arreglo: liga_equipos solo lee filas que son arreglo y nunca la
-- simulación (esa tiene su lectura propia, simulador_nfl()). Mismo cuerpo que la 016 en lo demás.
--
-- Idempotente: se puede correr dos veces.

do $$ begin
  if to_regclass('public.liga_datos') is null or to_regprocedure('public.liga_equipos(text)') is null then
    raise exception 'Proyecto equivocado: falta liga_datos o liga_equipos (016). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.liga_equipos(p_liga text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with t as (
    select tt.id, l.clave from public.temporadas tt join public.ligas l on l.id = tt.liga_id where l.clave = p_liga and tt.vigente and l.activa
  ),
  eq as (
    select split_part(ip.id_externo, ':', 2) as externo,
           jsonb_build_object('abrev', e.abreviatura, 'nombre', e.nombre_corto, 'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron,
                              'forma', coalesce(pos.forma, '')) as j
    from public.equipos e
    join public.ids_proveedor ip on ip.entidad = 'equipo' and ip.proveedor = 'api-sports' and ip.id_interno = e.id
    left join public.posiciones_temporada((select id from t)) pos on pos.equipo_id = e.id
    where e.liga_id = (select l.id from public.ligas l where l.clave = p_liga)
  ),
  con_equipo as (
    select d.tipo, d.actualizado_en,
           (select coalesce(jsonb_agg(x.fila || coalesce((select eq.j from eq where eq.externo = x.fila->>'equipo'), '{}'::jsonb) order by x.n), '[]'::jsonb)
            from jsonb_array_elements(d.datos) with ordinality as x(fila, n)) as filas
    from public.liga_datos d
    where d.temporada_id = (select id from t) and d.tipo <> 'simulacion' and jsonb_typeof(d.datos) = 'array'
  )
  select case when exists (select 1 from t) then jsonb_build_object(
    'posiciones', coalesce((select filas from con_equipo where tipo = 'posiciones'), '[]'::jsonb),
    'actualizado_en', (select actualizado_en from con_equipo where tipo = 'posiciones'),
    'lideres', coalesce((select jsonb_object_agg(tipo, filas) from con_equipo where tipo <> 'posiciones'), '{}'::jsonb)
  ) end;
$$;

revoke execute on function public.liga_equipos(text) from public, anon;
grant execute on function public.liga_equipos(text) to authenticated;
