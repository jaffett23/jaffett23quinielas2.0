-- 049 · Las bajas de la NFL en su propia llave (`bajas_nfl`).
--
-- 7 de diciembre de 2026. La 047 guardaba las bajas de la NFL en `partido_detalle.datos.bajas`,
-- la misma llave que el futbol, con otra forma ({ nfl, local, visitante }, un lado en null si
-- el proveedor no las mandó). La versión publicada de la app cuenta `bajas.visitante.length`
-- y se cerraba al abrir el Seahawks–Cowboys. Ese mismo día se movieron los datos a mano a
-- `bajas_nfl` y la ingesta escribe ahí. Esta migración alinea la base:
--   1. `detalle_pendiente` devuelve `bajas_nfl` como «lo que ya había» (para no borrar con vacío).
--   2. `pronos_pendientes` le pasa a Pronos `bajas_nfl` (con nfl: true) cuando no hay `bajas`.
--      Se parcha sobre la definición viva, como 036, 043 y 046.
--   3. Por si quedó algo con la forma vieja, se mueve.
-- Idempotente.

do $$ begin
  if to_regclass('public.nfl_posiciones') is null or to_regprocedure('public.pronos_pendientes(integer)') is null then
    raise exception 'Proyecto equivocado o falta la 047: no está nfl_posiciones o pronos_pendientes. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1 ─────────────────────────────────────────────────────────────────────
create or replace function public.detalle_pendiente()
returns table (partido_id bigint, externo text, liga text, deporte text, local_externo text, visitante_externo text,
               detalle boolean, previos boolean, termino boolean, prediccion boolean, bajas boolean,
               bajas_nfl boolean, inicia_en timestamptz, jornada text, bajas_previas jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, ip.id_externo, l.clave, d.clave,
         split_part(il.id_externo, ':', 2), split_part(iv.id_externo, ':', 2),
         (p.estatus = 'en_curso'
           or (p.estatus = 'programado' and p.inicia_en between now() - interval '4 hours' and now() + interval '1 hour')
           or (p.estatus = 'final' and p.inicia_en > now() - interval '8 hours' and not coalesce(pd.cerrado, false))),
         (d.clave = 'futbol' and p.estatus = 'programado' and p.inicia_en between now() and now() + interval '48 hours'
           and not coalesce(pd.datos ? 'previos', false)),
         p.estatus = 'final',
         (d.clave = 'futbol' and p.estatus = 'programado' and p.inicia_en between now() and now() + interval '48 hours'
           and (pd.datos->>'prediccion_en' is null
                or (p.inicia_en < now() + interval '2 hours' and (pd.datos->>'prediccion_en')::timestamptz < p.inicia_en - interval '2 hours'))),
         (d.clave = 'futbol' and l.clave <> 'liga-mx' and p.estatus = 'programado' and p.inicia_en between now() and now() + interval '24 hours'
           and (pd.datos->>'bajas_en' is null
                or (p.inicia_en < now() + interval '1 hour' and (pd.datos->>'bajas_en')::timestamptz < p.inicia_en - interval '1 hour'))),
         (d.clave = 'americano' and p.estatus = 'programado' and p.inicia_en between now() and now() + interval '48 hours'
           and (pd.datos->>'bajas_en' is null
                or (p.inicia_en < now() + interval '24 hours' and (pd.datos->>'bajas_en')::timestamptz < p.inicia_en - interval '24 hours')
                or (p.inicia_en < now() + interval '75 minutes' and (pd.datos->>'bajas_en')::timestamptz < p.inicia_en - interval '75 minutes'))),
         p.inicia_en,
         j.nombre,
         case when d.clave = 'americano' then pd.datos->'bajas_nfl' end
  from public.partidos p
  join public.ligas l on l.id = p.liga_id and l.activa
  join public.deportes d on d.id = l.deporte_id
  join public.ids_proveedor ip on ip.entidad = 'partido' and ip.proveedor = 'api-sports' and ip.id_interno = p.id
  join public.ids_proveedor il on il.entidad = 'equipo' and il.proveedor = 'api-sports' and il.id_interno = p.local_id
  join public.ids_proveedor iv on iv.entidad = 'equipo' and iv.proveedor = 'api-sports' and iv.id_interno = p.visitante_id
  left join public.jornadas j on j.id = p.jornada_id
  left join public.partido_detalle pd on pd.partido_id = p.id
  where p.estatus = 'en_curso'
     or (p.estatus = 'programado' and p.inicia_en between now() - interval '4 hours' and now() + interval '48 hours')
     or (p.estatus = 'final' and p.inicia_en > now() - interval '8 hours' and not coalesce(pd.cerrado, false))
  order by p.inicia_en;
$$;

revoke execute on function public.detalle_pendiente from public, anon, authenticated;

-- ── 2 ─────────────────────────────────────────────────────────────────────
do $$
declare
  d text; n text;
  ancla constant text := $a$'bajas', pd.datos->'bajas'$a$;
begin
  d := pg_get_functiondef('public.pronos_pendientes(integer)'::regprocedure);
  if position('049: bajas de la NFL' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo parchar pronos_pendientes: el ancla no aparece exactamente una vez';
  end if;
  n := replace(d, ancla, $p$'bajas', coalesce(pd.datos->'bajas', (pd.datos->'bajas_nfl') || '{"nfl": true}'::jsonb) /* 049: bajas de la NFL */$p$);
  execute n;
end $$;

-- ── 3 ─────────────────────────────────────────────────────────────────────
update public.partido_detalle
   set datos = (datos - 'bajas') || jsonb_build_object('bajas_nfl', jsonb_build_object('local', datos->'bajas'->'local', 'visitante', datos->'bajas'->'visitante'))
 where datos->'bajas' ? 'nfl';

select 'pronos_pendientes parchada' as objeto, position('049: bajas de la NFL' in pg_get_functiondef('public.pronos_pendientes(integer)'::regprocedure)) > 0 as bien
union all select 'detalle_pendiente lee bajas_nfl', position($a$pd.datos->'bajas_nfl'$a$ in pg_get_functiondef('public.detalle_pendiente()'::regprocedure)) > 0
union all select 'nada con la forma vieja', not exists (select 1 from public.partido_detalle where datos->'bajas' ? 'nfl')
union all select 'detalle_pendiente cerrada', not has_function_privilege('authenticated', 'public.detalle_pendiente()', 'execute');
