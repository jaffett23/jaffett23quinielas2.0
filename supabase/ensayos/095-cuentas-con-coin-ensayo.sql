-- Ensayo de la 095: corre todo, truena con «ENSAYO n de n bien» y no deja nada.
begin;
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

do $$
declare v_admin uuid; v_c uuid[]; r jsonb := '{}'; a jsonb; b jsonb; f jsonb; v_err text;
begin
  select pp.id into v_admin from public.perfiles_privado pp join public.perfiles p on p.id = pp.id where pp.es_admin and not p.es_ia limit 1;
  select array_agg(id) into v_c from (select p.id from public.perfiles p where not p.es_ia and p.id <> v_admin
    and not exists (select 1 from public.coin_saldo s where s.usuario_id = p.id)
    and not exists (select 1 from public.compras_tienda c where c.usuario_id = p.id) order by p.creado_en limit 4) x;
  if v_admin is null or coalesce(cardinality(v_c), 0) < 4 then raise exception 'ENSAYO sin gente: hacen falta quien administre y cuatro cuentas sin Coin'; end if;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_c[1], 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.jwt.claim.sub', v_c[1]::text, true);
  begin perform public.admin_coin_cuentas(); v_err := 'paso'; exception when others then v_err := sqlerrm; end;
  r := r || jsonb_build_object('01_sin_rol_no_entra', v_err = 'no_admin');
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin perform public.admin_coin_cuentas(); v_err := 'paso'; exception when others then v_err := sqlerrm; end;
  r := r || jsonb_build_object('02_sin_segundo_factor_no_entra', v_err = 'falta_segundo_factor');
  set local role anon;
  begin perform public.admin_coin_cuentas(); v_err := 'paso'; exception when others then v_err := sqlstate; end;
  reset role;
  r := r || jsonb_build_object('03_sin_sesion_no_ejecuta', v_err = '42501');

  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  a := public.admin_coin_cuentas();
  -- 1: compró de prueba y la tiene · 2: compró y ya la gastó · 3: debe por un reembolso · 4: nunca ha tenido
  insert into public.compras_tienda (usuario_id, tienda, transaccion, producto, coin, entorno, comprada_en, estado, reembolsada_en) values
    (v_c[1], 'apple', 'ensayo-095-1', 'coin_30', 30, 'pruebas', now(), 'acreditada', null),
    (v_c[1], 'apple', 'ensayo-095-2', 'coin_10', 10, 'produccion', now(), 'acreditada', null),
    (v_c[2], 'google', 'ensayo-095-3', 'coin_10', 10, 'produccion', now(), 'acreditada', null),
    (v_c[3], 'apple', 'ensayo-095-4', 'coin_20', 20, 'produccion', now(), 'reembolsada', now());
  insert into public.coin_saldo (usuario_id, saldo, deuda) values (v_c[1], 990, 0), (v_c[2], 0, 0), (v_c[3], 0, 20), (v_c[4], 0, 0);
  b := public.admin_coin_cuentas();
  r := r || jsonb_build_object('04_circulacion_suma', (b ->> 'circulacion')::int = (a ->> 'circulacion')::int + 990);
  r := r || jsonb_build_object('05_con_saldo_cuenta_una_mas', (b ->> 'con_saldo')::int = (a ->> 'con_saldo')::int + 1);
  r := r || jsonb_build_object('06_salen_tres_mas', jsonb_array_length(b -> 'filas') = jsonb_array_length(a -> 'filas') + 3);
  select x into f from jsonb_array_elements(b -> 'filas') x where x ->> 'id' = v_c[1]::text;
  r := r || jsonb_build_object('07_comprado_y_de_prueba', (f ->> 'comprado')::int = 40 and (f ->> 'de_prueba')::int = 30 and (f ->> 'compras')::int = 2);
  select x into f from jsonb_array_elements(b -> 'filas') x where x ->> 'id' = v_c[2]::text;
  r := r || jsonb_build_object('08_quien_ya_la_gasto_sale', (f ->> 'saldo')::int = 0 and (f ->> 'comprado')::int = 10);
  select x into f from jsonb_array_elements(b -> 'filas') x where x ->> 'id' = v_c[3]::text;
  r := r || jsonb_build_object('09_lo_reembolsado_no_es_comprado', (f ->> 'deuda')::int = 20 and (f ->> 'comprado')::int = 0);
  r := r || jsonb_build_object('10_quien_nunca_tuvo_no_sale', not exists (select 1 from jsonb_array_elements(b -> 'filas') x where x ->> 'id' = v_c[4]::text));
  r := r || jsonb_build_object('11_primero_el_saldo_mayor', (select bool_and(s >= sig) from (select (x ->> 'saldo')::int as s, lead((x ->> 'saldo')::int) over (order by o) as sig
    from jsonb_array_elements(b -> 'filas') with ordinality t(x, o)) q where sig is not null));

  raise exception 'ENSAYO % de % bien · fallan: %', (select count(*) from jsonb_each(r) where value = 'true'), (select count(*) from jsonb_each(r)),
    coalesce((select string_agg(key, ', ') from jsonb_each(r) where value is distinct from 'true'), 'ninguna');
end $$;
rollback;
