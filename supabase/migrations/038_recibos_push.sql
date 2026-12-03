-- 038 · Los recibos de las notificaciones
-- Al mandar, Expo contesta un TICKET: «lo recibí». Si de verdad lo entregó a Apple o a Firebase
-- lo dice el RECIBO, que está listo unos quince minutos después y se guarda un día. Hasta hoy
-- solo se leía el ticket: un teléfono que desinstaló la app seguía dado de alta y una llave de
-- APNs o de FCM vencida no la veía nadie.
--   · avisos_tickets_guardar   apunta cada ticket con su teléfono y sus avisos.
--   · avisos_recibos_pendientes los que ya tienen quince minutos y aún no se leyeron (y limpia
--                               los de más de un día).
--   · avisos_recibos_resultado  ok → el teléfono vuelve a cero errores · baja → el teléfono se va
--                               (DeviceNotRegistered) · falla → no se entregó por algo que NO es
--                               del teléfono (credenciales, tamaño, ritmo): no lo castiga.
--                               Un aviso queda en 'error' solo si no llegó a NINGUNO de sus teléfonos.

do $$ begin
  if to_regclass('public.avisos_log') is null or to_regprocedure('public.avisos_resultado(jsonb)') is null then
    raise exception 'Proyecto equivocado: faltan avisos_log o avisos_resultado. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create table if not exists public.avisos_recibos (
  ticket text primary key,
  token text not null,
  ids bigint[] not null,
  creado_en timestamptz not null default now(),
  resultado text check (resultado in ('ok', 'baja', 'falla')),
  motivo text
);
create index if not exists avisos_recibos_pendientes on public.avisos_recibos (creado_en) where resultado is null;
alter table public.avisos_recibos enable row level security;
revoke all on table public.avisos_recibos from anon, authenticated;

create or replace function public.avisos_tickets_guardar(p jsonb)
returns integer language sql security definer set search_path = '' as $$
  with nuevos as (
    insert into public.avisos_recibos (ticket, token, ids)
    select x->>'ticket', x->>'token', array(select jsonb_array_elements_text(x->'ids')::bigint)
    from jsonb_array_elements(coalesce(p, '[]'::jsonb)) x
    where coalesce(x->>'ticket', '') <> '' and coalesce(x->>'token', '') <> ''
    on conflict (ticket) do nothing
    returning 1)
  select count(*)::integer from nuevos;
$$;

create or replace function public.avisos_recibos_pendientes()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  delete from public.avisos_recibos where creado_en < now() - interval '1 day';
  return coalesce((select jsonb_agg(ticket) from (
    select ticket from public.avisos_recibos
    where resultado is null and creado_en < now() - interval '15 minutes'
    order by creado_en limit 1000) x), '[]'::jsonb);
end;
$$;

create or replace function public.avisos_recibos_resultado(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n_ok integer; n_baja integer; n_falla integer; n_error integer;
begin
  update public.avisos_recibos r set resultado = 'ok'
  where r.resultado is null and r.ticket in (select jsonb_array_elements_text(coalesce(p->'ok', '[]'::jsonb)));
  get diagnostics n_ok = row_count;
  update public.avisos_recibos r set resultado = 'baja', motivo = 'DeviceNotRegistered'
  where r.resultado is null and r.ticket in (select jsonb_array_elements_text(coalesce(p->'bajas', '[]'::jsonb)));
  get diagnostics n_baja = row_count;
  update public.avisos_recibos r set resultado = 'falla', motivo = left(f->>'motivo', 200)
  from jsonb_array_elements(coalesce(p->'fallas', '[]'::jsonb)) f
  where r.resultado is null and r.ticket = f->>'ticket';
  get diagnostics n_falla = row_count;

  -- El teléfono que recibió está sano; el que ya no existe se va.
  update public.aparatos a set errores = 0
  where a.errores > 0 and a.token in (select r.token from public.avisos_recibos r where r.resultado = 'ok' and r.ticket in (select jsonb_array_elements_text(coalesce(p->'ok', '[]'::jsonb))));
  delete from public.aparatos a
  where a.token in (select r.token from public.avisos_recibos r where r.resultado = 'baja' and r.ticket in (select jsonb_array_elements_text(coalesce(p->'bajas', '[]'::jsonb))));

  -- El aviso es 'error' solo si ya contestaron TODOS sus tickets y ninguno fue ok.
  update public.avisos_log l set estado = 'error'
  where l.estado = 'enviado'
    and l.id in (select unnest(r.ids) from public.avisos_recibos r
                 where r.resultado in ('baja', 'falla')
                   and r.ticket in (select jsonb_array_elements_text(coalesce(p->'bajas', '[]'::jsonb)) union all select f->>'ticket' from jsonb_array_elements(coalesce(p->'fallas', '[]'::jsonb)) f))
    and not exists (select 1 from public.avisos_recibos o where o.ids @> array[l.id] and (o.resultado is null or o.resultado = 'ok'));
  get diagnostics n_error = row_count;

  return jsonb_build_object('ok', n_ok, 'bajas', n_baja, 'fallas', n_falla, 'avisos_en_error', n_error);
end;
$$;

revoke all on function public.avisos_tickets_guardar(jsonb), public.avisos_recibos_pendientes(), public.avisos_recibos_resultado(jsonb) from public, anon, authenticated;
grant execute on function public.avisos_tickets_guardar(jsonb), public.avisos_recibos_pendientes(), public.avisos_recibos_resultado(jsonb) to service_role;

select to_regclass('public.avisos_recibos') is not null as tabla,
       (select relrowsecurity from pg_class where oid = 'public.avisos_recibos'::regclass) as rls,
       has_function_privilege('authenticated', 'public.avisos_recibos_resultado(jsonb)', 'execute') as authenticated_puede,
       has_function_privilege('service_role', 'public.avisos_recibos_resultado(jsonb)', 'execute') as servicio_puede;
