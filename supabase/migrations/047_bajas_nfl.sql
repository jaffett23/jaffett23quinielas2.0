-- 047 · Las bajas de la NFL en la previa.
--
-- Decidido por Braulio el 7 de diciembre de 2026 (docs/etapa-6/decisiones.md):
--   · El proveedor las da por equipo (`/injuries?team=N`), no por partido. Se piden tres
--     veces antes de cada partido: a 48 h (para que Pronos las tenga al llenar), a 24 h y a
--     75 min (después de los inactivos, que salen 90 min antes de la patada).
--   · Se pide la posición de cada jugador con la plantilla (`/players`), una vez por semana
--     y equipo. Se guarda aquí, en `nfl_posiciones`.
--   · Una respuesta vacía no borra lo que ya había: `detalle_pendiente` devuelve las bajas
--     guardadas para que la ingesta las conserve.
--
-- Qué cambia:
--   1. `nfl_posiciones` (tabla cerrada) con `guardar_nfl_posiciones` y `nfl_posiciones`.
--   2. `detalle_pendiente` se reescribe (sobre la de 016) con cuatro columnas nuevas al
--      final: bajas_nfl, inicia_en, jornada y bajas_previas. Lo del futbol no cambia.
-- Idempotente.

do $$ begin
  if to_regclass('public.partido_detalle') is null or to_regclass('public.liga_datos') is null then
    raise exception 'Proyecto equivocado: faltan partido_detalle (012) o liga_datos (016). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Las posiciones ─────────────────────────────────────────────────────

create table if not exists public.nfl_posiciones (
  jugador integer primary key,          -- id del jugador en API-Sports
  equipo integer not null,              -- id del equipo en API-Sports
  posicion text,
  actualizado_en timestamptz not null default now()
);
create index if not exists nfl_posiciones_equipo on public.nfl_posiciones (equipo);
alter table public.nfl_posiciones enable row level security;
revoke all on table public.nfl_posiciones from public, anon, authenticated;

-- La plantilla entera de un equipo: lo que ya no viene, sale (cambios de equipo, cortes).
create or replace function public.guardar_nfl_posiciones(p_equipo integer, p jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) = 0 then return 0; end if;
  delete from public.nfl_posiciones
   where equipo = p_equipo and jugador not in (select (e->>'jugador')::integer from jsonb_array_elements(p) e);
  insert into public.nfl_posiciones (jugador, equipo, posicion, actualizado_en)
  select distinct on ((e->>'jugador')::integer) (e->>'jugador')::integer, p_equipo, nullif(left(e->>'posicion', 6), ''), now()
  from jsonb_array_elements(p) e where (e->>'jugador') ~ '^\d+$'
  on conflict (jugador) do update set equipo = excluded.equipo, posicion = excluded.posicion, actualizado_en = now();
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.nfl_posiciones(p_equipos integer[])
returns table (equipo integer, jugador integer, posicion text, actualizado_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.equipo, n.jugador, n.posicion, n.actualizado_en from public.nfl_posiciones n where n.equipo = any (p_equipos);
$$;

-- ── 2. Qué partidos necesitan que se les pida algo ────────────────────────
-- Igual que 016, más:
--   bajas_nfl → NFL a menos de 48 h; otra vez a menos de 24 h; otra vez a menos de 75 min.

drop function if exists public.detalle_pendiente();
create function public.detalle_pendiente()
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
         case when d.clave = 'americano' then pd.datos->'bajas' end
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

revoke execute on function public.detalle_pendiente, public.guardar_nfl_posiciones, public.nfl_posiciones from public, anon, authenticated;

select 'nfl_posiciones' as objeto, to_regclass('public.nfl_posiciones') is not null as bien
union all select 'nfl_posiciones cerrada a autenticados', not has_table_privilege('authenticated', 'public.nfl_posiciones', 'select')
union all select 'guardar_nfl_posiciones cerrada', not has_function_privilege('authenticated', 'public.guardar_nfl_posiciones(integer,jsonb)', 'execute')
union all select 'detalle_pendiente cerrada', not has_function_privilege('authenticated', 'public.detalle_pendiente()', 'execute')
union all select 'detalle_pendiente trae bajas_nfl', exists (
  select 1 from pg_proc where proname = 'detalle_pendiente' and pronamespace = 'public'::regnamespace and 'bajas_nfl' = any (proargnames));
