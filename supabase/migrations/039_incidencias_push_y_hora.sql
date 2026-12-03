-- 039 · La incidencia también suena en el teléfono, y la hora fijada se ve en el panel
--   · incidencias_a_push(): cuando una liga lleva 30 minutos sin ingesta buena con partidos en
--     juego, cuando sus tres últimas corridas fallaron o cuando el cupo pasa del 85 %, quien
--     administra recibe una notificación URGENTE (sale a cualquier hora y no gasta el tope de
--     tres). Una por incidencia cada 6 horas: la clave lleva el tramo de 6 h y la unicidad de
--     avisos_log (usuario, clave, canal) hace el resto. El correo de la 026 sigue igual.
--     Límite que no se arregla aquí: la genera y la manda la propia corrida. Si lo que se cae es
--     la corrida entera (Vercel), no hay quien avise.
--   · admin_partido devuelve además hora_fijada, hora_fuente y hora_proveedor, para que el panel
--     pueda corregir la hora (admin_corregir_hora, 033) y enseñar qué decía el proveedor.

do $$ begin
  if to_regprocedure('public.incidencias()') is null or to_regprocedure('public.admin_corregir_hora(bigint, timestamptz, text)') is null then
    raise exception 'Proyecto equivocado: faltan incidencias (026) o admin_corregir_hora (033). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.incidencias_a_push()
returns integer language sql security definer set search_path = '' as $$
  with nuevas as (
    insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, urgente, programado_para, estado)
    select pp.id, 'operacion', 'op:' || i.clave || ':' || floor(extract(epoch from now()) / 21600)::bigint, 'push',
           left(i.titulo, 80), left(coalesce(i.detalle, 'Revisa Salud en el panel.'), 170), null, true, now(), 'pendiente'
    from public.incidencias() i
    cross join public.perfiles_privado pp
    where pp.es_admin and i.tipo in ('sin_ingesta', 'error_repetido', 'cupo')
    on conflict (usuario_id, clave, canal) do nothing
    returning 1)
  select count(*)::integer from nuevas;
$$;
revoke all on function public.incidencias_a_push() from public, anon, authenticated;
grant execute on function public.incidencias_a_push() to service_role;

do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.admin_partido(bigint)'::regprocedure);
  if position('hora_fijada' in d) = 0 then
    n := replace(d, $x$'marcador_fijado', p.marcador_fijado,$x$,
                    $x$'hora_fijada', p.hora_fijada, 'hora_fuente', p.hora_fuente, 'hora_proveedor', p.hora_proveedor, 'marcador_fijado', p.marcador_fijado,$x$);
    if n = d then raise exception 'No se pudo parchar admin_partido'; end if;
    execute n;
  end if;
end $$;

select position('hora_fijada' in pg_get_functiondef('public.admin_partido(bigint)'::regprocedure)) > 0 as panel_ve_la_hora,
       has_function_privilege('service_role', 'public.incidencias_a_push()', 'execute') as servicio_puede,
       has_function_privilege('authenticated', 'public.incidencias_a_push()', 'execute') as authenticated_puede;
