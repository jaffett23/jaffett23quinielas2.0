-- 090 · Minijuegos: cuánta gente los juega y cuánto tiempo
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 26 de diciembre de 2026 (15:21 CDMX): «En la app mide cuánta gente lo juega
-- y cuánto tiempo». docs/etapa-6/decisiones.md §24.
--
--   · minijuegos_dias: una fila por persona, día (Ciudad de México), juego y modo, con partidas,
--     terminadas y segundos. No guarda partidas sueltas, marcadores ni a qué hora se jugó.
--     Se guarda 90 días, como las visitas (076): cada quien borra lo suyo viejo al anotar.
--   · anotar_minijuego · authenticated. Suma lo de quien llama. No paga ni decide nada: si alguien la
--     llama de más, solo ensucia su propia fila, y tiene tope.
--   · admin_minijuegos · detrás de admin_ok(). Solo lee. Cuenta a la misma gente que el tablero:
--     sin Pronos, cuentas internas, la de revisión ni las que esperan su borrado.
--
-- Idempotente. No toca nada de lo que ya existe.

do $$ begin
  if to_regclass('public.visitas') is null or to_regprocedure('public.admin_ok()') is null then
    raise exception 'Proyecto equivocado: faltan visitas (076) o admin_ok. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create table if not exists public.minijuegos_dias (
  usuario_id uuid not null references public.perfiles on delete cascade,
  dia date not null,                       -- el día de Ciudad de México
  juego text not null check (juego in ('ultimo-hilo')),
  modo text not null check (modo in ('mira', 'mueve', 'tiros')),
  partidas integer not null default 0 check (partidas between 0 and 5000),
  terminadas integer not null default 0 check (terminadas between 0 and 5000),
  segundos integer not null default 0 check (segundos between 0 and 86400),
  primary key (usuario_id, dia, juego, modo)
);
create index if not exists minijuegos_dias_dia on public.minijuegos_dias (dia);
alter table public.minijuegos_dias enable row level security;
-- Sin políticas: nadie la lee ni la escribe directo. Solo las dos funciones de abajo.
revoke all on table public.minijuegos_dias from public, anon, authenticated;

-- Se llama al empezar (así cuenta aunque se cierre la app a media partida) y al acabar o salir.
create or replace function public.anotar_minijuego(p_juego text, p_modo text, p_empieza boolean, p_termina boolean, p_segundos integer)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_p integer := coalesce(p_empieza, false)::int;
  v_t integer := coalesce(p_termina, false)::int;
  v_s integer := greatest(0, least(600, coalesce(p_segundos, 0)));
begin
  if v_yo is null or not exists (select 1 from public.perfiles where id = v_yo) then return; end if;
  if v_p + v_t + v_s = 0 then return; end if;
  insert into public.minijuegos_dias as m (usuario_id, dia, juego, modo, partidas, terminadas, segundos)
  values (v_yo, v_hoy, p_juego, p_modo, v_p, v_t, v_s)
  on conflict (usuario_id, dia, juego, modo) do update
    set partidas = least(5000, m.partidas + v_p), terminadas = least(5000, m.terminadas + v_t), segundos = least(86400, m.segundos + v_s);
  delete from public.minijuegos_dias where usuario_id = v_yo and dia < v_hoy - 90;
end;
$$;
revoke all on function public.anotar_minijuego(text, text, boolean, boolean, integer) from public, anon, authenticated;
grant execute on function public.anotar_minijuego(text, text, boolean, boolean, integer) to authenticated;

create or replace function public.admin_minijuegos()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  r jsonb;
begin
  perform public.admin_ok();
  with d as (
    select m.* from public.minijuegos_dias m
    join public.perfiles p on p.id = m.usuario_id
    join public.perfiles_privado pp on pp.id = p.id
    where not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null
  ),
  semana as (select * from d where dia > v_hoy - 7),
  antes as (select * from d where dia <= v_hoy - 7 and dia > v_hoy - 14),
  persona as (select usuario_id, sum(segundos) as s from semana group by usuario_id)
  select jsonb_build_object(
    'hoy', v_hoy,
    'desde', (select min(dia) from d),
    'personas', (select count(*) from persona),
    'personas_antes', (select count(distinct usuario_id) from antes),
    'personas_hoy', (select count(distinct usuario_id) from d where dia = v_hoy),
    'partidas', (select coalesce(sum(partidas), 0) from semana),
    'partidas_antes', (select coalesce(sum(partidas), 0) from antes),
    'segundos', (select coalesce(sum(segundos), 0) from semana),
    'segundos_antes', (select coalesce(sum(segundos), 0) from antes),
    -- La mediana: con poca gente, una sola persona que juega mucho mueve el promedio.
    'mediana', (select coalesce(round(percentile_cont(0.5) within group (order by s)), 0) from persona),
    'serie', (select jsonb_agg((select count(distinct d.usuario_id) from d where d.dia = v_hoy - 29 + i) order by i) from generate_series(0, 29) i),
    'modos', coalesce((select jsonb_agg(jsonb_build_object('modo', x.modo, 'personas', x.n, 'partidas', x.p, 'terminadas', x.t, 'segundos', x.s) order by x.p desc, x.modo)
                       from (select modo, count(distinct usuario_id) as n, sum(partidas) as p, sum(terminadas) as t, sum(segundos) as s from semana group by modo) x), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;
revoke all on function public.admin_minijuegos() from public, anon, authenticated;
grant execute on function public.admin_minijuegos() to authenticated;

-- ── Verificación: todo en true ──────────────────────────────────────────────
select
  (select relrowsecurity from pg_class where oid = 'public.minijuegos_dias'::regclass) as rls,
  not has_table_privilege('authenticated', 'public.minijuegos_dias', 'select') as nadie_lee_directo,
  not has_table_privilege('authenticated', 'public.minijuegos_dias', 'insert') as nadie_escribe_directo,
  has_function_privilege('authenticated', 'public.anotar_minijuego(text, text, boolean, boolean, integer)', 'execute') as la_app_anota,
  not has_function_privilege('anon', 'public.anotar_minijuego(text, text, boolean, boolean, integer)', 'execute') as anon_no_anota,
  not has_function_privilege('anon', 'public.admin_minijuegos()', 'execute') as anon_no_lee;
