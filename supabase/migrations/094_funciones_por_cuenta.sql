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
