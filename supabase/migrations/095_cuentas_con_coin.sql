-- 095 · Panel › Coin: las cuentas que ya tienen Coin
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 28 de diciembre de 2026: al abrir Coin en el panel, que salgan las cuentas que ya
-- tienen, sin tener que escribir el usuario. docs/etapa-6/decisiones.md, tema 3.
--
--   `admin_coin_cuentas()`: quien tiene saldo, quien debe por un reembolso y quien compró y ya lo gastó. Por
--   saldo, de más a menos. `comprado` son los Coin de sus compras acreditadas; `de_prueba`, los que
--   vinieron de una compra sin cobro (TestFlight, Sandbox). Solo lee, y solo con rol y segundo factor
--   (`admin_ok()`). Hasta 200 filas; los totales cuentan a todas.
--
-- Idempotente.

do $$ begin
  if to_regclass('public.coin_saldo') is null or to_regclass('public.compras_tienda') is null
     or to_regprocedure('public.admin_ok()') is null then
    raise exception 'Proyecto equivocado: faltan coin_saldo, compras_tienda o admin_ok. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.admin_coin_cuentas()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return (
    with compras as (
      select c.usuario_id, count(*) as compras, max(c.comprada_en) as ultima,
        coalesce(sum(c.coin) filter (where c.estado = 'acreditada'), 0) as comprado,
        coalesce(sum(c.coin) filter (where c.estado = 'acreditada' and c.entorno = 'pruebas'), 0) as de_prueba
      from public.compras_tienda c where c.usuario_id is not null group by c.usuario_id
    ), cuentas as (
      select p.id, p.usuario, coalesce(s.saldo, 0) as saldo, coalesce(s.deuda, 0) as deuda,
        coalesce(k.compras, 0) as compras, coalesce(k.comprado, 0) as comprado, coalesce(k.de_prueba, 0) as de_prueba, k.ultima
      from public.perfiles p
      left join public.coin_saldo s on s.usuario_id = p.id
      left join compras k on k.usuario_id = p.id
      where s.saldo > 0 or s.deuda > 0 or k.compras > 0
    )
    select jsonb_build_object(
      'circulacion', (select coalesce(sum(saldo), 0) from cuentas),
      'con_saldo', (select count(*) from cuentas where saldo > 0),
      'filas', coalesce((select jsonb_agg(to_jsonb(f) order by f.saldo desc, f.ultima desc nulls last, f.usuario)
                         from (select * from cuentas order by saldo desc, ultima desc nulls last, usuario limit 200) f), '[]'::jsonb)));
end;
$$;
revoke all on function public.admin_coin_cuentas() from public, anon;
grant execute on function public.admin_coin_cuentas() to authenticated;

-- Todo debe salir true.
select
  not has_function_privilege('anon', 'public.admin_coin_cuentas()', 'execute') as sin_sesion_no_ejecuta,
  has_function_privilege('authenticated', 'public.admin_coin_cuentas()', 'execute') as el_panel_la_llama,
  (select prosecdef from pg_proc where oid = 'public.admin_coin_cuentas()'::regprocedure) as corre_como_duena,
  position('admin_ok' in pg_get_functiondef('public.admin_coin_cuentas()'::regprocedure)) > 0 as pide_rol_y_segundo_factor;
