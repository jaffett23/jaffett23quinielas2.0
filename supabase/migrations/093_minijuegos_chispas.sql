-- 093 · Minijuegos: 5 Chispas por la primera victoria del día
-- ---------------------------------------------------------------------------
-- Decidido por Braulio el 26 de diciembre de 2026: D7 «5 por la primera victoria del día» y D13 «Solo si
-- juegas tú y contra Pronos» (o sea, nunca en «Elige y mira»). Pedido el 28 («sigue con las chispas»).
-- docs/etapa-6/decisiones.md §24.
--
-- Cómo se paga sin creerle al teléfono:
--   1. minijuego_empezar · authenticated. La BASE pone la semilla y anota modo, pelotas y Pronos antes de
--      jugar: así nadie escoge una semilla fácil ni cambia la partida después.
--   2. El teléfono juega y manda solo sus toques a jaffett23.com/api/minijuego, que vuelve a jugar la
--      partida entera con el mismo motor (packages/reglas/src/ultimo-hilo.ts).
--   3. minijuego_resolver · solo service_role. Paga si ganó, si la partida seguía abierta y si pasó al menos
--      el tiempo que dura. El asiento lleva el día de Ciudad de México: no hay segundo pago, ni a la vez.
--
-- config.minijuegos: {"chispas": 5, "solo": ["usuario", …]}. Con «solo», únicamente esas cuentas ven y
-- cobran el premio; sin esa lista (o null), todas. Nace solo para la cuenta que lo prueba.
--
-- Las partidas se borran a los 7 días, al empezar la siguiente de quien sea. Idempotente.

do $$ begin
  if to_regclass('public.minijuegos_dias') is null or to_regprocedure('public.monedas_asentar(uuid, integer, text, text, text)') is null
     or to_regprocedure('public.senales_chispas()') is null then
    raise exception 'Proyecto equivocado: faltan minijuegos_dias (090), monedas_asentar o senales_chispas. Esta migración es de jaffett23-v2.';
  end if;
end $$;

insert into public.config (clave, valor, nota)
values ('minijuegos', '{"chispas": 5, "solo": ["brauliorobles23"]}'::jsonb, '093 · Chispas por la primera victoria del día. «solo»: quién lo prueba; null, todos.')
on conflict (clave) do nothing;

create table if not exists public.minijuegos_partidas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfiles on delete cascade,
  juego text not null check (juego in ('ultimo-hilo')),
  modo text not null check (modo in ('mueve', 'tiros')),
  pelotas smallint not null check (pelotas between 3 and 8),
  de_pronos smallint not null,
  semilla bigint not null check (semilla between 0 and 4294967295),
  motor smallint not null,
  empezada_en timestamptz not null default now(),
  estado text not null default 'abierta' check (estado in ('abierta', 'pagada', 'repetida', 'perdida', 'no_coincide')),
  resuelta_en timestamptz,
  check (de_pronos between 1 and pelotas - 1)
);
create index if not exists minijuegos_partidas_de on public.minijuegos_partidas (usuario_id, empezada_en);
alter table public.minijuegos_partidas enable row level security;
-- Sin políticas: nadie la lee ni la escribe directo.
revoke all on table public.minijuegos_partidas from public, anon, authenticated;

-- Cuánto le toca hoy a esa cuenta: 0 si ya cobró, si está apagado o si todavía no es para ella.
create or replace function public.minijuego_premio(p_usuario uuid, p_juego text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((
    select (c.valor ->> 'chispas')::integer
    from public.config c join public.perfiles p on p.id = p_usuario and not p.es_ia
    where c.clave = 'minijuegos' and public.funcion_activa('minijuegos')
      and (coalesce(jsonb_typeof(c.valor -> 'solo'), 'null') <> 'array' or c.valor -> 'solo' ? p.usuario::text)
      and not exists (select 1 from public.monedas_libro l where l.usuario_id = p_usuario and l.motivo = 'minijuego'
                      and l.referencia = p_juego || ':' || (now() at time zone 'America/Mexico_City')::date)), 0);
$$;
revoke all on function public.minijuego_premio(uuid, text) from public, anon, authenticated;

create or replace function public.minijuego_hoy(p_juego text)
returns integer language sql stable security definer set search_path = '' as $$
  select public.minijuego_premio((select auth.uid()), p_juego);
$$;
revoke all on function public.minijuego_hoy(text) from public, anon, authenticated;
grant execute on function public.minijuego_hoy(text) to authenticated;

-- null: esta partida no paga (ya cobró hoy, no le toca o lleva demasiadas). Se juega igual.
create or replace function public.minijuego_empezar(p_juego text, p_modo text, p_pelotas integer, p_de_pronos integer, p_motor integer)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_id uuid;
  v_semilla bigint := ('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint & 4294967295;
begin
  if v_yo is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  if public.minijuego_premio(v_yo, p_juego) = 0 then return null; end if;
  delete from public.minijuegos_partidas where empezada_en < now() - interval '7 days';
  if (select count(*) from public.minijuegos_partidas where usuario_id = v_yo and empezada_en > now() - interval '24 hours') >= 300 then return null; end if;
  insert into public.minijuegos_partidas (usuario_id, juego, modo, pelotas, de_pronos, semilla, motor)
  values (v_yo, p_juego, p_modo, p_pelotas, p_de_pronos, v_semilla, p_motor) returning id into v_id;
  return jsonb_build_object('partida', v_id, 'semilla', v_semilla);
end;
$$;
revoke all on function public.minijuego_empezar(text, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.minijuego_empezar(text, text, integer, integer, integer) to authenticated;

-- Lo que el servidor necesita para volver a jugarla. null si no es de esa cuenta.
create or replace function public.minijuego_partida(p_partida uuid, p_usuario uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('modo', m.modo, 'pelotas', m.pelotas, 'de_pronos', m.de_pronos, 'semilla', m.semilla, 'motor', m.motor, 'estado', m.estado)
  from public.minijuegos_partidas m where m.id = p_partida and m.usuario_id = p_usuario;
$$;
revoke all on function public.minijuego_partida(uuid, uuid) from public, anon, authenticated;
grant execute on function public.minijuego_partida(uuid, uuid) to service_role;

create or replace function public.minijuego_resolver(p_partida uuid, p_usuario uuid, p_resultado text, p_pasos integer)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  m public.minijuegos_partidas;
  v_premio integer;
  v_estado text;
begin
  if p_resultado not in ('gano', 'perdio', 'no_coincide') then raise exception 'resultado_invalido'; end if;
  select * into m from public.minijuegos_partidas where id = p_partida and usuario_id = p_usuario for update;
  if not found then raise exception 'partida_no_encontrada'; end if;
  -- Repetir la llamada (la red se cortó a media respuesta) contesta lo mismo y no paga otra vez.
  if m.estado <> 'abierta' then
    return jsonb_build_object('estado', m.estado, 'chispas', case when m.estado = 'pagada' then (select l.monto from public.monedas_libro l
      where l.usuario_id = p_usuario and l.motivo = 'minijuego' and l.referencia = m.juego || ':' || (m.resuelta_en at time zone 'America/Mexico_City')::date) else 0 end);
  end if;
  v_estado := case p_resultado when 'perdio' then 'perdida' when 'no_coincide' then 'no_coincide' end;
  -- Una partida corre a 120 pasos por segundo: antes de ese tiempo nadie pudo jugarla.
  if v_estado is null and (p_pasos is null or p_pasos < 1 or now() < m.empezada_en + make_interval(secs => p_pasos / 120.0 - 1) or now() > m.empezada_en + interval '1 hour') then
    v_estado := 'no_coincide';
  end if;
  if v_estado is null then
    v_premio := public.minijuego_premio(p_usuario, m.juego);
    v_estado := 'repetida';
    if v_premio > 0 and public.monedas_asentar(p_usuario, v_premio, 'minijuego', m.juego || ':' || (now() at time zone 'America/Mexico_City')::date, 'ganada') then
      v_estado := 'pagada';
    end if;
  end if;
  update public.minijuegos_partidas set estado = v_estado, resuelta_en = now() where id = m.id;
  return jsonb_build_object('estado', v_estado, 'chispas', case when v_estado = 'pagada' then v_premio else 0 end);
end;
$$;
revoke all on function public.minijuego_resolver(uuid, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.minijuego_resolver(uuid, uuid, text, integer) to service_role;

-- La señal de «gana demasiado» no cuenta los minijuegos: ya tienen tope de una vez al día, y con la mediana
-- de hoy (pocas personas) cualquiera que juegue a diario saldría marcado.
create or replace function public.senales_chispas()
returns table (usuario_id uuid, usuario text, ganado integer, mediana numeric, veces numeric, desde timestamptz)
language sql stable security definer set search_path = '' as $$
  with ganado as (
    select l.usuario_id, sum(l.monto)::int as ganado, min(l.creado_en) as desde
    from public.monedas_libro l join public.perfiles p on p.id = l.usuario_id and not p.es_ia
    where l.monto > 0 and l.origen = 'ganada' and l.motivo not in ('ajuste_admin', 'minijuego') and l.creado_en > now() - interval '7 days'
    group by l.usuario_id
  ), m as (select percentile_cont(0.5) within group (order by g.ganado) as mediana from ganado g)
  select g.usuario_id, p.usuario, g.ganado, round(m.mediana::numeric, 1), round(g.ganado / m.mediana::numeric, 1), g.desde
  from ganado g cross join m join public.perfiles p on p.id = g.usuario_id
  where m.mediana > 0 and g.ganado > 3 * m.mediana
  order by g.ganado desc;
$$;

-- ── Verificación: todo en true ──────────────────────────────────────────────
select
  (select relrowsecurity from pg_class where oid = 'public.minijuegos_partidas'::regclass) as rls,
  not has_table_privilege('authenticated', 'public.minijuegos_partidas', 'select') as nadie_lee_directo,
  has_function_privilege('authenticated', 'public.minijuego_empezar(text, text, integer, integer, integer)', 'execute') as la_app_empieza,
  not has_function_privilege('authenticated', 'public.minijuego_resolver(uuid, uuid, text, integer)', 'execute') as la_app_no_se_paga,
  has_function_privilege('service_role', 'public.minijuego_resolver(uuid, uuid, text, integer)', 'execute') as el_servidor_paga,
  not has_function_privilege('anon', 'public.minijuego_hoy(text)', 'execute') as anon_fuera,
  (select valor -> 'solo' from public.config where clave = 'minijuegos') is not null as en_prueba;
