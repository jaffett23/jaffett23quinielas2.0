-- 013 · El medidor de consultas a API-Sports
-- Cada API (futbol y americano) tiene su propia suscripción y su propio cupo
-- diario, que se reinicia a las 00:00 UTC. La ingesta anota en cada pasada lo
-- que el propio proveedor dice que llevamos (`/status`); el medidor lo lee.
-- Solo lo ve quien administra.

do $$ begin
  if to_regprocedure('public.es_admin()') is null then
    raise exception 'Proyecto equivocado: falta es_admin (002). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create table if not exists public.consumo_api (
  dia date not null,                       -- el día UTC, como lo cuenta el proveedor
  api text not null check (api in ('futbol', 'americano')),
  usadas integer not null,
  limite integer not null,
  plan text,
  vence timestamptz,
  actualizado_en timestamptz not null default now(),
  primary key (dia, api)
);
alter table public.consumo_api enable row level security;
revoke all on table public.consumo_api from public, anon, authenticated;

-- [{ api, usadas, limite, plan, vence }]
create or replace function public.registrar_consumo(p jsonb)
returns void
language sql security definer set search_path = '' as $$
  insert into public.consumo_api (dia, api, usadas, limite, plan, vence)
  select (now() at time zone 'utc')::date, e->>'api', (e->>'usadas')::int, (e->>'limite')::int, e->>'plan', (e->>'vence')::timestamptz
  from jsonb_array_elements(p) e
  on conflict (dia, api) do update
    set usadas = excluded.usadas, limite = excluded.limite, plan = excluded.plan, vence = excluded.vence, actualizado_en = now();
  delete from public.consumo_api where dia < (now() at time zone 'utc')::date - 90;
$$;

-- Lo que pinta el medidor: hoy y los últimos catorce días por API, y el reloj
-- de la base para saber cuánto falta para el reinicio. null si no administras.
create or replace function public.consumo_api()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.es_admin() then jsonb_build_object(
    'ahora', now(),
    'reinicia', ((now() at time zone 'utc')::date + 1)::timestamp at time zone 'utc',
    'dias', coalesce((select jsonb_agg(jsonb_build_object('dia', c.dia, 'api', c.api, 'usadas', c.usadas, 'limite', c.limite,
                                                          'plan', c.plan, 'vence', c.vence, 'actualizado_en', c.actualizado_en) order by c.dia, c.api)
                      from public.consumo_api c where c.dia >= (now() at time zone 'utc')::date - 13), '[]'::jsonb)
  ) end;
$$;

revoke execute on function public.registrar_consumo, public.consumo_api from public, anon, authenticated;
grant execute on function public.consumo_api to authenticated;

select 'consumo_api (tabla)' as objeto, to_regclass('public.consumo_api') is not null as bien
union all select 'el medidor lo pueden pedir los autenticados', has_function_privilege('authenticated', 'public.consumo_api()', 'execute')
union all select 'registrar está cerrado', not has_function_privilege('authenticated', 'public.registrar_consumo(jsonb)', 'execute');
