-- 016 · Datos de liga (fase 1): posiciones oficiales, líderes, predicción y bajas
-- · `liga_datos` guarda, por temporada, la tabla de posiciones del proveedor y
--   las cuatro listas de líderes. Los equipos van con el id del proveedor y se
--   traducen a los nuestros al leer.
-- · La predicción y las bajas de cada partido viven en `partido_detalle`, como
--   los eventos; `detalle_pendiente` dice cuándo toca pedirlas.
-- La línea del mercado NO se guarda aquí: es solo para Pronos (decidido).

do $$ begin
  if to_regclass('public.partido_detalle') is null then
    raise exception 'Proyecto equivocado: falta partido_detalle (012). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create table if not exists public.liga_datos (
  temporada_id integer not null references public.temporadas on delete cascade,
  tipo text not null check (tipo in ('posiciones', 'goles', 'asistencias', 'amarillas', 'rojas')),
  datos jsonb not null,
  actualizado_en timestamptz not null default now(),
  primary key (temporada_id, tipo)
);
alter table public.liga_datos enable row level security;
revoke all on table public.liga_datos from public, anon, authenticated;

create or replace function public.guardar_liga_datos(p_liga text, p_tipo text, p_datos jsonb)
returns void
language sql security definer set search_path = '' as $$
  insert into public.liga_datos (temporada_id, tipo, datos)
  select t.id, p_tipo, p_datos from public.temporadas t join public.ligas l on l.id = t.liga_id where l.clave = p_liga and t.vigente
  on conflict (temporada_id, tipo) do update set datos = excluded.datos, actualizado_en = now();
$$;

-- Qué tan viejo está cada dato, para que la ingesta decida qué refrescar.
create or replace function public.liga_datos_edad()
returns table (liga text, tipo text, actualizado_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.clave, d.tipo, d.actualizado_en
  from public.liga_datos d join public.temporadas t on t.id = d.temporada_id and t.vigente join public.ligas l on l.id = t.liga_id;
$$;

-- Lo que pinta la pestaña de equipos: posiciones y líderes, ya con nuestros
-- equipos (abreviatura, colores) y con los últimos cinco que calculamos aquí,
-- cuyo orden sí conocemos (el más reciente primero).
create or replace function public.liga_equipos(p_liga text)
returns jsonb
language sql stable security definer set search_path = '' as $$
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
    from public.liga_datos d where d.temporada_id = (select id from t)
  )
  select case when exists (select 1 from t) then jsonb_build_object(
    'posiciones', coalesce((select filas from con_equipo where tipo = 'posiciones'), '[]'::jsonb),
    'actualizado_en', (select actualizado_en from con_equipo where tipo = 'posiciones'),
    'lideres', coalesce((select jsonb_object_agg(tipo, filas) from con_equipo where tipo <> 'posiciones'), '{}'::jsonb)
  ) end;
$$;

-- Qué partidos necesitan que se les pida algo, y qué. Añade a la 012:
--   prediccion → futbol, a menos de 48 h; se vuelve a pedir una vez a menos de 2 h
--   bajas      → futbol salvo Liga MX (el proveedor no tiene), a menos de 24 h; otra vez a menos de 1 h
drop function if exists public.detalle_pendiente();
create function public.detalle_pendiente()
returns table (partido_id bigint, externo text, liga text, deporte text, local_externo text, visitante_externo text,
               detalle boolean, previos boolean, termino boolean, prediccion boolean, bajas boolean)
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
                or (p.inicia_en < now() + interval '1 hour' and (pd.datos->>'bajas_en')::timestamptz < p.inicia_en - interval '1 hour')))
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

revoke execute on function public.guardar_liga_datos, public.liga_datos_edad, public.liga_equipos, public.detalle_pendiente from public, anon, authenticated;
grant execute on function public.liga_equipos to authenticated;

select 'liga_datos' as objeto, to_regclass('public.liga_datos') is not null as bien
union all select 'liga_equipos para autenticados', has_function_privilege('authenticated', 'public.liga_equipos(text)', 'execute')
union all select 'guardar cerrado', not has_function_privilege('authenticated', 'public.guardar_liga_datos(text,text,jsonb)', 'execute');
