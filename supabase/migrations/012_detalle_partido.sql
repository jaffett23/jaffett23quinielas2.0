-- 012 · El detalle de un partido: eventos, estadísticas, alineaciones y enfrentamientos previos
-- Lo escribe la ingesta (service_role) como un solo JSON por partido; la app lo
-- lee por `detalle_partido`. Es información pública del partido: no hay nada
-- que esconder antes del cierre.

do $$ begin
  if to_regprocedure('public.ingesta_liga(jsonb)') is null then
    raise exception 'Proyecto equivocado: falta ingesta_liga (009). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create table if not exists public.partido_detalle (
  partido_id bigint primary key references public.partidos on delete cascade,
  datos jsonb not null default '{}',
  -- Ya se guardó con el partido terminado: no se vuelve a pedir.
  cerrado boolean not null default false,
  actualizado_en timestamptz not null default now()
);
alter table public.partido_detalle enable row level security;
revoke all on table public.partido_detalle from public, anon, authenticated;

-- Qué partidos necesitan que se les pida algo, y qué:
--   detalle  → está en juego, empieza en menos de una hora (alineaciones) o acaba de terminar
--   previos  → empieza en menos de 48 horas y aún no tiene sus enfrentamientos anteriores (futbol)
create or replace function public.detalle_pendiente()
returns table (partido_id bigint, externo text, liga text, deporte text, local_externo text, visitante_externo text, detalle boolean, previos boolean, termino boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, ip.id_externo, l.clave, d.clave,
         split_part(il.id_externo, ':', 2), split_part(iv.id_externo, ':', 2),
         (p.estatus = 'en_curso'
           or (p.estatus = 'programado' and p.inicia_en between now() - interval '4 hours' and now() + interval '1 hour')
           or (p.estatus = 'final' and p.inicia_en > now() - interval '8 hours' and not coalesce(pd.cerrado, false))),
         (d.clave = 'futbol' and p.estatus = 'programado' and p.inicia_en between now() and now() + interval '48 hours'
           and not coalesce(pd.datos ? 'previos', false)),
         p.estatus = 'final'
  from public.partidos p
  join public.ligas l on l.id = p.liga_id and l.activa
  join public.deportes d on d.id = l.deporte_id
  join public.ids_proveedor ip on ip.entidad = 'partido' and ip.proveedor = 'api-sports' and ip.id_interno = p.id
  join public.ids_proveedor il on il.entidad = 'equipo' and il.proveedor = 'api-sports' and il.id_interno = p.local_id
  join public.ids_proveedor iv on iv.entidad = 'equipo' and iv.proveedor = 'api-sports' and iv.id_interno = p.visitante_id
  left join public.partido_detalle pd on pd.partido_id = p.id
  where p.estatus = 'en_curso'
     or (p.estatus = 'programado' and p.inicia_en between now() - interval '4 hours' and now() + interval '48 hours')
     or (p.estatus = 'final' and p.inicia_en > now() - interval '8 hours' and not coalesce(pd.cerrado, false))
  order by p.inicia_en;
$$;

-- Guardar lo pedido. Cada elemento: { partido_id, datos, cerrado }. Lo nuevo se
-- funde con lo que había: pedir los eventos no borra los enfrentamientos previos.
create or replace function public.guardar_detalle(p jsonb)
returns integer
language sql security definer set search_path = '' as $$
  with x as (
    insert into public.partido_detalle (partido_id, datos, cerrado)
    select (e->>'partido_id')::bigint, e->'datos', coalesce((e->>'cerrado')::boolean, false)
    from jsonb_array_elements(p) e
    on conflict (partido_id) do update
      set datos = public.partido_detalle.datos || excluded.datos,
          cerrado = public.partido_detalle.cerrado or excluded.cerrado,
          actualizado_en = now()
    returning 1
  ) select count(*)::int from x;
$$;

create or replace function public.detalle_partido(p_partido bigint)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select datos from public.partido_detalle where partido_id = p_partido), '{}'::jsonb);
$$;

revoke execute on function public.detalle_pendiente, public.guardar_detalle, public.detalle_partido from public, anon, authenticated;
grant execute on function public.detalle_partido to authenticated;

select 'partido_detalle' as objeto, to_regclass('public.partido_detalle') is not null as existe
union all select 'detalle_partido para autenticados', has_function_privilege('authenticated', 'public.detalle_partido(bigint)', 'execute')
union all select 'guardar_detalle cerrado a autenticados', not has_function_privilege('authenticated', 'public.guardar_detalle(jsonb)', 'execute');
