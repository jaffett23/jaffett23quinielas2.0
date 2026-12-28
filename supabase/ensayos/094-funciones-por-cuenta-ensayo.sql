-- Ensayo de la 094: corre todo, truena con «ENSAYO n de n bien» y no deja nada.
begin;
-- 094 · Encender una función solo en cuentas elegidas
-- ---------------------------------------------------------------------------
-- Decidido por Braulio el 28 de diciembre de 2026 (tarjeta «Sí, por cuentas elegidas»): Coin sigue apagado
-- para todos, pero la cuenta de quien lo prueba lo ve encendido. Servirá igual para la cuenta con la que
-- Apple revisa la compra. docs/etapa-6/decisiones.md, tema 3.
--
--   1. `funciones_cuentas`: qué cuenta ve encendida qué función. Sin políticas: no se lee ni se escribe
--      desde la app.
--   2. `funcion_activa(clave)` reescrita (sobre la de 036): encendida para todos, o para quien pregunta.
--      Las tareas del servidor no traen cuenta, así que para ellas nada cambia.
--   3. `mis_funciones()`: las claves encendidas solo para ti. La app las suma a `funciones_activas`.
--
-- Agregar una cuenta:  insert into public.funciones_cuentas select 'coin', id from public.perfiles where usuario = '…';
-- Quitarla:            delete from public.funciones_cuentas where clave = 'coin' and usuario_id = (select id from public.perfiles where usuario = '…');
--
-- Solo enciende: no puede apagar algo que está abierto para todos. Idempotente.

do $$ begin
  if to_regclass('public.funciones_activas') is null or to_regprocedure('public.funcion_activa(text)') is null
     or to_regprocedure('public.coin_abierto()') is null then
    raise exception 'Proyecto equivocado: faltan funciones_activas, funcion_activa o coin_abierto. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create table if not exists public.funciones_cuentas (
  clave text not null,
  usuario_id uuid not null references public.perfiles on delete cascade,
  creada_en timestamptz not null default now(),
  primary key (clave, usuario_id)
);
alter table public.funciones_cuentas enable row level security;
revoke all on table public.funciones_cuentas from public, anon, authenticated;

create or replace function public.funcion_activa(p_clave text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select f.activa from public.funciones_activas f where f.clave = p_clave and f.pais_codigo is null), true)
      or exists (select 1 from public.funciones_cuentas c where c.clave = p_clave and c.usuario_id = (select auth.uid()));
$$;
grant execute on function public.funcion_activa(text) to anon, authenticated;

create or replace function public.mis_funciones()
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(c.clave order by c.clave), '{}') from public.funciones_cuentas c where c.usuario_id = (select auth.uid());
$$;
revoke all on function public.mis_funciones() from public, anon;
grant execute on function public.mis_funciones() to authenticated;

insert into public.funciones_cuentas (clave, usuario_id)
select 'coin', id from public.perfiles where usuario = 'brauliorobles23' and not es_ia
on conflict do nothing;

-- Todo debe salir true.
select
  (select not activa from public.funciones_activas where clave = 'coin' and pais_codigo is null) as coin_apagado_para_todos,
  not public.funcion_activa('coin') as sin_cuenta_sigue_apagado,
  (select count(*) = 1 from public.funciones_cuentas where clave = 'coin') as una_cuenta_lo_prueba,
  (select relrowsecurity from pg_class where oid = 'public.funciones_cuentas'::regclass) as rls,
  not has_table_privilege('authenticated', 'public.funciones_cuentas', 'select') as nadie_lee_la_lista,
  not has_function_privilege('anon', 'public.mis_funciones()', 'execute') as sin_sesion_no_ejecuta;

-- ── El ensayo: junta los resultados y truena a propósito, así que todo se deshace ──
do $$
declare v_yo uuid; v_otra uuid; r jsonb := '{}'; v_err text; v_b boolean; v_t text[];
begin
  select id into v_yo from public.perfiles where usuario = 'brauliorobles23';
  select id into v_otra from public.perfiles where not es_ia and id is distinct from v_yo order by id limit 1;
  if v_yo is null or v_otra is null then raise exception 'ENSAYO sin las dos cuentas: %, %', v_yo, v_otra; end if;
  update public.funciones_activas set activa = false where clave = 'coin' and pais_codigo is null;

  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  r := r || jsonb_build_object('01_sin_sesion_apagado', not public.funcion_activa('coin'));
  r := r || jsonb_build_object('02_otra_encendida_no_cambia', public.funcion_activa('clave_que_no_existe'));

  perform set_config('request.jwt.claim.sub', v_otra::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_otra)::text, true);
  r := r || jsonb_build_object('03_otra_cuenta_apagado', not public.funcion_activa('coin'));
  r := r || jsonb_build_object('04_otra_cuenta_monedero_cerrado', not (public.coin_abierto() ->> 'activa')::boolean);
  begin perform public.comprar_con_coin(0, 1); v_err := 'paso'; exception when others then v_err := sqlerrm; end;
  r := r || jsonb_build_object('05_otra_cuenta_no_gasta', v_err like '%coin_apagado%');
  v_t := public.mis_funciones();
  r := r || jsonb_build_object('06_otra_cuenta_sin_funciones', cardinality(v_t) = 0);

  perform set_config('request.jwt.claim.sub', v_yo::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_yo)::text, true);
  r := r || jsonb_build_object('07_mi_cuenta_encendido', public.funcion_activa('coin'));
  r := r || jsonb_build_object('08_mi_monedero_abierto', (public.coin_abierto() ->> 'activa')::boolean);
  r := r || jsonb_build_object('09_mi_monedero_trae_tres_paquetes', jsonb_array_length(public.coin_abierto() -> 'paquetes') = 3);
  begin perform public.comprar_con_coin(0, 1); v_err := 'paso'; exception when others then v_err := sqlerrm; end;
  r := r || jsonb_build_object('10_mi_cuenta_pasa_el_interruptor', v_err not like '%coin_apagado%' and v_err <> 'paso');
  v_t := public.mis_funciones();
  r := r || jsonb_build_object('11_mis_funciones_dice_coin', v_t = array['coin']);
  update public.funciones_activas set activa = false where clave = 'ritmo' and pais_codigo is null;
  insert into public.funciones_activas (clave, pais_codigo, activa) values ('ritmo', null, false) on conflict do nothing;
  v_b := public.funcion_activa('ritmo');
  r := r || jsonb_build_object('12_lo_demas_sigue_apagado', not v_b);

  set local role authenticated;
  begin insert into public.funciones_cuentas (clave, usuario_id) values ('coin', v_otra); v_err := 'paso'; exception when others then v_err := sqlstate; end;
  r := r || jsonb_build_object('13_nadie_se_agrega_solo', v_err = '42501');
  begin perform 1 from public.funciones_cuentas; v_err := 'paso'; exception when others then v_err := sqlstate; end;
  r := r || jsonb_build_object('14_nadie_lee_la_lista', v_err = '42501');
  reset role;
  set local role anon;
  begin perform public.mis_funciones(); v_err := 'paso'; exception when others then v_err := sqlstate; end;
  r := r || jsonb_build_object('15_sin_sesion_no_pregunta', v_err = '42501');
  reset role;

  delete from public.funciones_cuentas where clave = 'coin' and usuario_id = v_yo;
  v_b := public.funcion_activa('coin');
  r := r || jsonb_build_object('16_al_quitarla_se_apaga', not v_b);

  raise exception 'ENSAYO % de % bien · fallan: %', (select count(*) from jsonb_each(r) where value = 'true'), (select count(*) from jsonb_each(r)),
    coalesce((select string_agg(key, ', ') from jsonb_each(r) where value is distinct from 'true'), 'ninguna');
end $$;
rollback;
