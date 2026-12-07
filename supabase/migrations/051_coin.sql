-- 051 · Coin, la moneda de pago: su libro, las compras de las tiendas y el corazón extra.
--
-- Decidido por Braulio el 7 de diciembre de 2026 (docs/etapa-6/decisiones.md, tema 3;
-- docs/etapa-6/43-coin-paso-1.md y 44-coin.html):
--   · Coin es una moneda con **libro propio**, aparte de las Chispas. Se compra en las tiendas
--     de Apple y Google, no caduca, no se canjea, no se transfiere y **nunca** entra a un pozo,
--     a una cuota ni a la quiniela.
--   · Paquetes (precio base en pesos, IVA incluido, lo pone la tienda): coin_10 a $100,
--     coin_20 a $180 y coin_30 a $240.
--   · El corazón extra de Último en pie vale 10 Coin. **Promoción de lanzamiento: 5 Coin** hasta
--     que arranque la vuelta 2 (aquí, el 17 de enero de 2027, primer partido de la J20 de LaLiga;
--     se cambia con un update a `config.corazon_promo`).
--   · Dos corazones por temporada en cada liga, de uno en uno, contados sobre la temporada entera
--     (LaLiga, la Premier y la Serie A tienen dos ediciones). Lo compra cualquiera, **también con
--     cero vidas y siendo espectador**. **Nunca mientras se juega su partido.** Pronos no compra.
--   · Quien vuelve desde fuera vuelve con exactamente un corazón: lo perdido de más mientras
--     estaba fuera (jornadas sin elegir) se perdona (`uep_estado.perdon`).
--   · El logro «Corazón en pie» no cuenta si sin los comprados habrías caído.
--   · Los retos de Último en pie pagan aunque te haya salvado un corazón comprado (no cambia nada).
--   · Si la tienda reembolsa Coin ya gastada, **se pierde lo comprado con ella**, del más nuevo al
--     más viejo. El saldo nunca baja de cero: lo que no alcance queda como deuda y se cobra de la
--     siguiente compra; con deuda no se compra nada.
--   · Los corazones comprados cuentan en la tabla del país (uep_estado). En los grupos, como hasta
--     hoy, las vidas se cuentan sin ellos (grupo_uep da 'compradas' 0).
--
-- Qué cambia:
--   1. Interruptor `coin` (apagado) y dos filas de `config`.
--   2. `articulos.moneda` ('chispas' | 'coin'); `vida_extra` pasa a 10 Coin. Las 42 piezas de hoy
--      siguen en Chispas. `monedas_libro` ya no admite asientos 'comprada': las Chispas no se
--      compran, y Coin vive en su libro.
--   3. Tablas: `coin_productos`, `compras_tienda`, `coin_libro` (inmutable) y `coin_saldo`
--      (derivada, nunca negativa, con su deuda).
--   4. `uep_estado.perdon`, `uep_perdidas()` y `recalcular_uep` reescrita (sobre la de 015).
--   5. `comprar_articulo` reescrita (sobre la de 004): cobra solo Chispas ganadas y rechaza lo
--      que se paga con Coin. `tienda_abierta` reescrita (sobre la de 025): no enseña lo de Coin,
--      así ninguna app instalada ve un precio de Coin como si fuera de Chispas.
--   6. Funciones nuevas. La app: `coin_abierto`, `corazon_estado`, `comprar_corazon`,
--      `comprar_con_coin`. Solo el servidor (llave secreta): `coin_acreditar`, `coin_reembolsar`.
--      El panel: `admin_coin`, `admin_ajustar_coin`.
--   7. `otorgar_logros` se parcha (ancla de una línea) para el logro «Corazón en pie».
-- La regla vive también en packages/reglas/src/coin.ts, con sus pruebas. Idempotente.

do $$ begin
  if to_regclass('public.uep_estado') is null or to_regclass('public.monedas_libro') is null or to_regclass('public.articulos') is null
     or to_regprocedure('public.recalcular_uep(integer)') is null or to_regprocedure('public.otorgar_logros()') is null
     or to_regprocedure('public.uep_edicion_de_jornada(integer)') is null or to_regprocedure('public.jornada_en_curso(integer)') is null
     or to_regprocedure('public.admin_ok()') is null or to_regprocedure('public.admin_motivo(text)') is null then
    raise exception 'Proyecto equivocado: faltan uep_estado, monedas_libro, recalcular_uep, otorgar_logros o admin_ok. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Interruptor y configuración ─────────────────────────────────────────

insert into public.funciones_activas (clave, pais_codigo, activa) values ('coin', null, false)
on conflict (clave, pais_codigo) do nothing;

insert into public.config (clave, valor, nota) values
  ('corazones_por_temporada', '2', 'Corazones extra de Último en pie que una persona compra por temporada en cada liga (7 dic 2026)'),
  ('corazon_promo', '{"precio": 5, "hasta": "2027-01-17T16:00:00Z"}', 'Promoción de lanzamiento del corazón: precio en Coin y hasta cuándo (UTC). null en hasta = sin fin. Borrar la fila = sin promoción')
on conflict (clave) do nothing;

-- ── 2. La moneda de cada artículo ──────────────────────────────────────────

alter table public.articulos add column if not exists moneda text not null default 'chispas';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'articulos_moneda') then
    alter table public.articulos add constraint articulos_moneda check (moneda in ('chispas', 'coin'));
  end if;
end $$;
update public.articulos set precio = 10, moneda = 'coin' where clave = 'vida_extra' and (precio is distinct from 10 or moneda <> 'coin');

-- Las Chispas no se compran: el libro de Chispas solo lleva lo ganado. (Antes de esta migración,
-- 0 asientos 'comprada' en la base, leído el 7 dic 2026.)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'monedas_libro_solo_ganadas') then
    alter table public.monedas_libro add constraint monedas_libro_solo_ganadas check (origen = 'ganada') not valid;
    alter table public.monedas_libro validate constraint monedas_libro_solo_ganadas;
  end if;
end $$;

-- ── 3. Las tablas de Coin ──────────────────────────────────────────────────

-- Los productos de las tiendas. La clave es el identificador en App Store Connect y Play Console.
create table if not exists public.coin_productos (
  clave text primary key,
  coin integer not null check (coin > 0),
  orden smallint not null default 0,
  activo boolean not null default true
);
insert into public.coin_productos (clave, coin, orden) values ('coin_10', 10, 1), ('coin_20', 20, 2), ('coin_30', 30, 3)
on conflict (clave) do nothing;

-- Cada compra que una tienda confirmó. La llave única (tienda, transaccion) impide acreditar dos
-- veces la misma compra. Si la cuenta se borra, la compra se queda (sin dueño) como registro.
create table if not exists public.compras_tienda (
  id bigint generated always as identity primary key,
  usuario_id uuid references public.perfiles on delete set null,
  tienda text not null check (tienda in ('apple', 'google')),
  transaccion text not null,
  producto text not null references public.coin_productos,
  coin integer not null check (coin > 0),
  entorno text not null default 'produccion' check (entorno in ('produccion', 'pruebas')),
  precio_micros bigint,
  moneda_pago text,
  pais text,
  comprada_en timestamptz not null,
  acreditada_en timestamptz not null default now(),
  estado text not null default 'acreditada' check (estado in ('acreditada', 'reembolsada')),
  reembolsada_en timestamptz,
  unique (tienda, transaccion)
);
create index if not exists compras_tienda_usuario on public.compras_tienda (usuario_id, acreditada_en desc);

create table if not exists public.coin_libro (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfiles on delete cascade,
  monto integer not null check (monto <> 0),
  motivo text not null check (motivo in ('compra_tienda', 'corazon', 'articulo', 'reembolso', 'retiro', 'deuda', 'ajuste_admin')),
  referencia text not null,
  compra_id bigint references public.compras_tienda on delete set null,
  creado_en timestamptz not null default now(),
  unique (usuario_id, motivo, referencia)
);
create index if not exists coin_libro_usuario on public.coin_libro (usuario_id, creado_en desc);

create table if not exists public.coin_saldo (
  usuario_id uuid primary key references public.perfiles on delete cascade,
  saldo integer not null default 0 check (saldo >= 0),
  deuda integer not null default 0 check (deuda >= 0)
);

create or replace function public.coin_libro_inmutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'el_libro_no_se_modifica';
end;
$$;
drop trigger if exists inmutable on public.coin_libro;
create trigger inmutable before update or delete on public.coin_libro
  for each row when (pg_trigger_depth() = 0) execute function public.coin_libro_inmutable();

create or replace function public.coin_libro_a_saldo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.coin_saldo (usuario_id) values (new.usuario_id) on conflict do nothing;
  update public.coin_saldo set saldo = saldo + new.monto where usuario_id = new.usuario_id;
  return new;
end;
$$;
drop trigger if exists a_saldo on public.coin_libro;
create trigger a_saldo after insert on public.coin_libro
  for each row execute function public.coin_libro_a_saldo();
revoke execute on function public.coin_libro_inmutable, public.coin_libro_a_saldo from public, anon, authenticated;

alter table public.coin_productos enable row level security;
alter table public.compras_tienda enable row level security;
alter table public.coin_libro enable row level security;
alter table public.coin_saldo enable row level security;
drop policy if exists lectura_propia on public.coin_libro;
create policy lectura_propia on public.coin_libro for select to authenticated using (usuario_id = (select auth.uid()));
drop policy if exists lectura_propia on public.coin_saldo;
create policy lectura_propia on public.coin_saldo for select to authenticated using (usuario_id = (select auth.uid()));
drop policy if exists lectura_propia on public.compras_tienda;
create policy lectura_propia on public.compras_tienda for select to authenticated using (usuario_id = (select auth.uid()));
drop policy if exists lectura on public.coin_productos;
create policy lectura on public.coin_productos for select to authenticated using (activo);

-- Asentar en el libro de Coin: solo desde otras funciones. Devuelve el id, o null si ya estaba.
create or replace function public.coin_asentar(p_usuario uuid, p_monto integer, p_motivo text, p_referencia text, p_compra bigint default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  insert into public.coin_libro (usuario_id, monto, motivo, referencia, compra_id)
  values (p_usuario, p_monto, p_motivo, p_referencia, p_compra)
  on conflict (usuario_id, motivo, referencia) do nothing
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.coin_asentar from public, anon, authenticated;

-- ── 4. Volver desde fuera: el perdón y las vidas ───────────────────────────

alter table public.uep_estado add column if not exists perdon smallint not null default 0;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'uep_estado_perdon') then
    alter table public.uep_estado add constraint uep_estado_perdon check (perdon >= 0);
  end if;
end $$;

-- Las vidas perdidas de una persona en una edición: elecciones falladas más jornadas cerradas
-- sin elegir, desde su primera elección. Es la cuenta que hacía recalcular_uep (015), ahora en
-- un solo lugar para que comprar_corazon la use igual.
create or replace function public.uep_perdidas(p_usuario uuid, p_edicion integer)
returns integer language sql stable security definer set search_path = '' as $$
  with ed as (select * from public.uep_ediciones where id = p_edicion),
  desde as (
    select min(j.numero) as d from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
    where e.usuario_id = p_usuario and e.edicion_id = p_edicion
  ),
  cerradas as (
    select j.id, j.numero from public.jornadas j, ed
    where j.temporada_id = ed.temporada_id and j.tipo = 'regular'
      and exists (select 1 from public.partidos p where p.jornada_id = j.id)
      and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en > now() and p.estatus <> 'cancelado')
  )
  select (
    (select count(*) from public.uep_elecciones e where e.usuario_id = p_usuario and e.edicion_id = p_edicion and e.resultado = 'fallo' and not e.anulada)
    + (select count(*) from cerradas c, ed, desde
        where c.numero between desde.d and ed.ultima
          and not exists (select 1 from public.uep_elecciones e where e.usuario_id = p_usuario and e.jornada_id = c.id and not e.anulada))
  )::integer;
$$;
revoke execute on function public.uep_perdidas from public, anon, authenticated;

-- Reescrita sobre la de 015: la misma cuenta, más el perdón de quien volvió con un corazón.
create or replace function public.recalcular_uep(p_temporada integer)
returns void language sql security definer set search_path = '' as $$
  with jugadores as (
    select distinct e.usuario_id, e.edicion_id
    from public.uep_elecciones e where e.temporada_id = p_temporada
  ),
  cuentas as (
    select g.usuario_id, g.edicion_id, public.uep_perdidas(g.usuario_id, g.edicion_id) as perdidas,
      (select coalesce(sum(case when e.equipo_id = p.local_id then p.goles_local - p.goles_visitante else p.goles_visitante - p.goles_local end), 0)
         from public.uep_elecciones e join public.partidos p on p.id = e.partido_id
         where e.usuario_id = g.usuario_id and e.edicion_id = g.edicion_id and e.resultado is not null and not e.anulada) as diferencia
    from jugadores g
  )
  update public.uep_estado s set
    vidas = greatest(0, 5 + s.vidas_compradas + s.perdon - c.perdidas),
    diferencia_goles = c.diferencia,
    eliminado_en = case when greatest(0, 5 + s.vidas_compradas + s.perdon - c.perdidas) = 0 then coalesce(s.eliminado_en, now()) end
  from cuentas c
  where s.usuario_id = c.usuario_id and s.edicion_id = c.edicion_id;
$$;
revoke execute on function public.recalcular_uep from public, anon, authenticated;

-- ── 5. La tienda de Chispas no toca Coin ───────────────────────────────────

-- Reescrita sobre la de 004: cobra solo Chispas ganadas. Lo que se paga con Coin va por
-- comprar_con_coin.
create or replace function public.comprar_articulo(p_articulo integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_precio integer;
  v_saldo integer;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select precio into v_precio from public.articulos
  where id = p_articulo and activo and obtencion = 'tienda' and tipo <> 'vida' and moneda = 'chispas';
  if v_precio is null then raise exception 'articulo_no_disponible'; end if;
  if exists (select 1 from public.inventario where usuario_id = v_yo and articulo_id = p_articulo) then
    raise exception 'ya_lo_tienes';
  end if;
  select ganadas into v_saldo from public.monedas_saldo where usuario_id = v_yo for update;
  if not found or v_saldo < v_precio then raise exception 'saldo_insuficiente'; end if;
  insert into public.monedas_libro (usuario_id, monto, origen, motivo, referencia)
  values (v_yo, -v_precio, 'ganada', 'compra_articulo_g', p_articulo::text);
  insert into public.inventario (usuario_id, articulo_id) values (v_yo, p_articulo);
end;
$$;
revoke execute on function public.comprar_articulo from public, anon;
grant execute on function public.comprar_articulo to authenticated;

-- Reescrita sobre la de 025: lo mismo, sin lo que se paga con Coin (eso lo da coin_abierto).
create or replace function public.tienda_abierta()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'chispas', coalesce((select s.ganadas from public.monedas_saldo s where s.usuario_id = (select auth.uid())), 0),
    'articulos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'clave', a.clave, 'tipo', a.tipo, 'ranura', a.ranura, 'rareza', a.rareza, 'precio', a.precio, 'obtencion', a.obtencion,
        'tengo', i.articulo_id is not null,
        'puesto', coalesce((select b.equipados->'puestos' ? a.clave from public.blobatares b where b.usuario_id = (select auth.uid())), false))
        order by array_position(array['cabeza', 'cara', 'cuello', 'mano', 'marco', 'efecto', 'fondo'], a.ranura), a.obtencion desc, a.precio nulls last, a.id)
      from public.articulos a
      left join public.inventario i on i.articulo_id = a.id and i.usuario_id = (select auth.uid())
      where a.activo and a.tipo <> 'vida' and a.moneda = 'chispas'), '[]'::jsonb));
$$;
revoke execute on function public.tienda_abierta from public, anon;
grant execute on function public.tienda_abierta to authenticated;

-- ── 6. El corazón ──────────────────────────────────────────────────────────

-- Lo que cuesta un corazón ahora (10, o el de la promoción si sigue vigente).
create or replace function public.corazon_precio()
returns jsonb language sql stable security definer set search_path = '' as $$
  with a as (select precio from public.articulos where clave = 'vida_extra'),
  p as (select (valor->>'precio')::int as precio, nullif(valor->>'hasta', '')::timestamptz as hasta from public.config where clave = 'corazon_promo')
  select jsonb_build_object(
    'normal', (select precio from a),
    'precio', case when exists (select 1 from p where p.precio < (select precio from a) and (p.hasta is null or now() < p.hasta))
                   then (select precio from p) else (select precio from a) end,
    'promo_hasta', (select hasta from p where p.precio < (select precio from a) and (p.hasta is null or now() < p.hasta)));
$$;

-- Dónde caería un corazón comprado hoy en esta liga, y si se puede. Lo usan corazon_estado y
-- comprar_corazon, así contestan lo mismo.
create or replace function public.corazon_situacion(p_usuario uuid, p_liga text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_temporada integer; v_jornada integer; v_edicion integer;
  v_estado public.uep_estado%rowtype; v_hay boolean := false;
  v_tope integer := coalesce((select (valor #>> '{}')::int from public.config where clave = 'corazones_por_temporada'), 2);
  v_compradas integer := 0; v_en_juego boolean := false; v_activa boolean; v_razon text;
begin
  select t.id into v_temporada from public.ligas l join public.temporadas t on t.liga_id = l.id and t.vigente
  where l.clave = p_liga and 'ultimo_en_pie' = any (l.modalidades);
  if v_temporada is not null then
    v_jornada := public.jornada_en_curso(v_temporada);
    v_edicion := public.uep_edicion_de_jornada(v_jornada);
    select * into v_estado from public.uep_estado where usuario_id = p_usuario and edicion_id = v_edicion;
    v_hay := found;
    select coalesce(sum(vidas_compradas), 0) into v_compradas from public.uep_estado where usuario_id = p_usuario and temporada_id = v_temporada;
    v_en_juego := exists (
      select 1 from public.uep_elecciones e join public.partidos p on p.id = e.partido_id
      where e.usuario_id = p_usuario and e.jornada_id = v_jornada and not e.anulada
        and p.inicia_en <= now() and p.estatus in ('programado', 'en_curso'));
  end if;
  -- Un solo interruptor: `coin`. La fila vida_extra solo da el precio (su `activo` es de la
  -- tienda de Chispas, que no la enseña nunca).
  v_activa := public.funcion_activa('coin') and public.funcion_activa('ultimo_en_pie');
  v_razon := case
    when not v_activa or v_temporada is null then 'apagado'
    when p_usuario = public.pronos_id() then 'apagado'
    when not v_hay then 'sin_estado'
    when v_compradas >= v_tope then 'tope'
    when v_en_juego then 'en_juego'
  end;
  return jsonb_build_object('temporada', v_temporada, 'jornada', v_jornada, 'edicion', v_edicion,
    'vidas', case when v_hay then v_estado.vidas end, 'compradas', v_compradas, 'tope', v_tope,
    'en_juego', v_en_juego, 'razon', v_razon);
end;
$$;

-- Para la app: si enseña el «+♥» y qué dice la hoja.
create or replace function public.corazon_estado(p_liga text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); s jsonb; v_saldo public.coin_saldo%rowtype;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  s := public.corazon_situacion(v_yo, p_liga);
  select * into v_saldo from public.coin_saldo where usuario_id = v_yo;
  return jsonb_build_object(
    'puede', s->>'razon' is null, 'razon', s->'razon',
    'compradas', s->'compradas', 'tope', s->'tope', 'quedan', greatest(0, (s->>'tope')::int - (s->>'compradas')::int),
    'vidas', s->'vidas', 'saldo', coalesce(v_saldo.saldo, 0), 'deuda', coalesce(v_saldo.deuda, 0))
    || public.corazon_precio();
end;
$$;

-- Comprar un corazón. p_precio es el que la app enseñó: si cambió (terminó la promoción entre
-- que se vio y se tocó), no se cobra y la app vuelve a preguntar.
create or replace function public.comprar_corazon(p_liga text, p_precio integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  s jsonb; v_precio integer; v_saldo public.coin_saldo%rowtype; v_estado public.uep_estado%rowtype;
  v_edicion integer; v_n integer; v_perdidas integer;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  -- Primero el saldo, con candado: dos toques a la vez no compran dos.
  insert into public.coin_saldo (usuario_id) values (v_yo) on conflict do nothing;
  select * into v_saldo from public.coin_saldo where usuario_id = v_yo for update;
  if v_saldo.deuda > 0 then raise exception 'coin_con_deuda'; end if;

  s := public.corazon_situacion(v_yo, p_liga);
  if s->>'razon' is not null then raise exception 'corazon_%', s->>'razon'; end if;
  v_precio := (public.corazon_precio()->>'precio')::int;
  if v_precio is distinct from p_precio then raise exception 'precio_cambio'; end if;
  if v_saldo.saldo < v_precio then raise exception 'saldo_insuficiente'; end if;

  v_edicion := (s->>'edicion')::int;
  perform public.recalcular_uep((s->>'temporada')::int);
  select * into v_estado from public.uep_estado where usuario_id = v_yo and edicion_id = v_edicion for update;

  -- La referencia cuenta todos los corazones de esa edición, también los retirados: no choca.
  select count(*) + 1 into v_n from public.coin_libro where usuario_id = v_yo and motivo = 'corazon' and referencia like 'uep:' || v_edicion || ':%';
  perform public.coin_asentar(v_yo, -v_precio, 'corazon', 'uep:' || v_edicion || ':' || v_n);

  -- Volver desde fuera: se perdona lo perdido de más mientras estaba fuera (coin.ts, perdonAlComprar).
  v_perdidas := public.uep_perdidas(v_yo, v_edicion);
  update public.uep_estado set
    perdon = perdon + greatest(0, v_perdidas - perdon - (5 + vidas_compradas)),
    vidas_compradas = vidas_compradas + 1
  where usuario_id = v_yo and edicion_id = v_edicion;
  perform public.recalcular_uep((s->>'temporada')::int);

  return public.corazon_estado(p_liga);
end;
$$;

-- ── 7. Accesorios de Coin ──────────────────────────────────────────────────

create or replace function public.comprar_con_coin(p_articulo integer, p_precio integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_precio integer; v_saldo public.coin_saldo%rowtype; v_n integer;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('coin') then raise exception 'coin_apagado'; end if;
  insert into public.coin_saldo (usuario_id) values (v_yo) on conflict do nothing;
  select * into v_saldo from public.coin_saldo where usuario_id = v_yo for update;
  if v_saldo.deuda > 0 then raise exception 'coin_con_deuda'; end if;
  select precio into v_precio from public.articulos
  where id = p_articulo and activo and obtencion = 'tienda' and tipo <> 'vida' and moneda = 'coin';
  if v_precio is null then raise exception 'articulo_no_disponible'; end if;
  if v_precio is distinct from p_precio then raise exception 'precio_cambio'; end if;
  if exists (select 1 from public.inventario where usuario_id = v_yo and articulo_id = p_articulo) then raise exception 'ya_lo_tienes'; end if;
  if v_saldo.saldo < v_precio then raise exception 'saldo_insuficiente'; end if;
  select count(*) + 1 into v_n from public.coin_libro where usuario_id = v_yo and motivo = 'articulo' and referencia like 'art:' || p_articulo || ':%';
  perform public.coin_asentar(v_yo, -v_precio, 'articulo', 'art:' || p_articulo || ':' || v_n);
  insert into public.inventario (usuario_id, articulo_id) values (v_yo, p_articulo);
  return jsonb_build_object('saldo', v_saldo.saldo - v_precio);
end;
$$;

-- El monedero y la vitrina: saldo, paquetes, el corazón, las piezas de Coin y el libro.
create or replace function public.coin_abierto()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'activa', public.funcion_activa('coin'),
    'saldo', coalesce((select s.saldo from public.coin_saldo s where s.usuario_id = (select auth.uid())), 0),
    'deuda', coalesce((select s.deuda from public.coin_saldo s where s.usuario_id = (select auth.uid())), 0),
    'paquetes', coalesce((select jsonb_agg(jsonb_build_object('clave', p.clave, 'coin', p.coin) order by p.orden) from public.coin_productos p where p.activo), '[]'::jsonb),
    'corazon', public.corazon_precio(),
    'articulos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'clave', a.clave, 'ranura', a.ranura, 'rareza', a.rareza, 'precio', a.precio,
        'tengo', i.articulo_id is not null,
        'puesto', coalesce((select b.equipados->'puestos' ? a.clave from public.blobatares b where b.usuario_id = (select auth.uid())), false))
        order by a.precio, a.id)
      from public.articulos a
      left join public.inventario i on i.articulo_id = a.id and i.usuario_id = (select auth.uid())
      where a.activo and a.tipo <> 'vida' and a.moneda = 'coin'), '[]'::jsonb),
    'libro', coalesce((
      select jsonb_agg(jsonb_build_object('monto', l.monto, 'motivo', l.motivo, 'fecha', l.creado_en,
        'detalle', case
          when l.motivo = 'compra_tienda' then (select c.producto || ' · ' || c.tienda from public.compras_tienda c where c.id = l.compra_id)
          when l.motivo = 'corazon' then (select lg.clave from public.uep_ediciones ed join public.temporadas t on t.id = ed.temporada_id join public.ligas lg on lg.id = t.liga_id
                                          where ed.id = split_part(l.referencia, ':', 2)::int)
          when l.motivo = 'articulo' then (select a.clave from public.articulos a where a.id = split_part(l.referencia, ':', 2)::int)
        end) order by l.creado_en desc, l.id desc)
      from (select * from public.coin_libro where usuario_id = (select auth.uid()) order by creado_en desc, id desc limit 50) l), '[]'::jsonb));
$$;

-- ── 8. Lo que solo hace el servidor ────────────────────────────────────────

-- Acreditar una compra que el servidor ya verificó con la tienda. Idempotente por (tienda,
-- transaccion). Si la persona tenía deuda, se cobra primero (coin.ts, acreditar).
create or replace function public.coin_acreditar(p_usuario uuid, p_tienda text, p_transaccion text, p_producto text,
  p_comprada_en timestamptz, p_entorno text default 'produccion', p_precio_micros bigint default null, p_moneda text default null, p_pais text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_coin integer; v_compra public.compras_tienda%rowtype; v_saldo public.coin_saldo%rowtype; v_cobro integer;
begin
  if not exists (select 1 from public.perfiles where id = p_usuario and not es_ia) then raise exception 'cuenta_no_encontrada'; end if;
  select coin into v_coin from public.coin_productos where clave = p_producto;
  if v_coin is null then raise exception 'producto_desconocido'; end if;

  insert into public.coin_saldo (usuario_id) values (p_usuario) on conflict do nothing;
  select * into v_saldo from public.coin_saldo where usuario_id = p_usuario for update;

  select * into v_compra from public.compras_tienda where tienda = p_tienda and transaccion = p_transaccion for update;
  if found then
    if v_compra.usuario_id is distinct from p_usuario then raise exception 'transaccion_ajena'; end if;
    return jsonb_build_object('nueva', false, 'estado', v_compra.estado, 'saldo', v_saldo.saldo, 'deuda', v_saldo.deuda);
  end if;

  insert into public.compras_tienda (usuario_id, tienda, transaccion, producto, coin, entorno, precio_micros, moneda_pago, pais, comprada_en)
  values (p_usuario, p_tienda, p_transaccion, p_producto, v_coin, p_entorno, p_precio_micros, p_moneda, p_pais, p_comprada_en)
  returning * into v_compra;
  perform public.coin_asentar(p_usuario, v_coin, 'compra_tienda', 'compra:' || v_compra.id, v_compra.id);

  if v_saldo.deuda > 0 then
    v_cobro := least(v_saldo.deuda, v_saldo.saldo + v_coin);
    perform public.coin_asentar(p_usuario, -v_cobro, 'deuda', 'compra:' || v_compra.id, v_compra.id);
    update public.coin_saldo set deuda = deuda - v_cobro where usuario_id = p_usuario;
  end if;

  select * into v_saldo from public.coin_saldo where usuario_id = p_usuario;
  return jsonb_build_object('nueva', true, 'compra', v_compra.id, 'coin', v_coin, 'saldo', v_saldo.saldo, 'deuda', v_saldo.deuda);
end;
$$;

-- Una tienda reembolsó o revocó una compra. Se quita su Coin; si ya se gastó, se retira lo
-- comprado después de esa compra (del más nuevo al más viejo) hasta que alcance; lo que no
-- alcance queda como deuda (coin.ts, planReembolso). Idempotente.
create or replace function public.coin_reembolsar(p_tienda text, p_transaccion text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_compra public.compras_tienda%rowtype; v_saldo public.coin_saldo%rowtype; g record;
  v_retirados jsonb := '[]'::jsonb; v_debito integer; v_edicion integer; v_temporada integer; v_articulo integer; v_clave text;
begin
  select * into v_compra from public.compras_tienda where tienda = p_tienda and transaccion = p_transaccion for update;
  if not found then return jsonb_build_object('estado', 'desconocida'); end if;
  if v_compra.estado = 'reembolsada' then return jsonb_build_object('estado', 'ya_reembolsada', 'compra', v_compra.id); end if;
  update public.compras_tienda set estado = 'reembolsada', reembolsada_en = now() where id = v_compra.id;
  if v_compra.usuario_id is null then return jsonb_build_object('estado', 'sin_cuenta', 'compra', v_compra.id); end if;

  insert into public.coin_saldo (usuario_id) values (v_compra.usuario_id) on conflict do nothing;
  select * into v_saldo from public.coin_saldo where usuario_id = v_compra.usuario_id for update;

  for g in
    select l.* from public.coin_libro l
    where l.usuario_id = v_compra.usuario_id and l.motivo in ('corazon', 'articulo') and l.creado_en >= v_compra.acreditada_en
      and not exists (select 1 from public.coin_libro r where r.usuario_id = l.usuario_id and r.motivo = 'retiro' and r.referencia = 'libro:' || l.id)
    order by l.creado_en desc, l.id desc
  loop
    exit when v_saldo.saldo >= v_compra.coin;
    if g.motivo = 'corazon' then
      v_edicion := split_part(g.referencia, ':', 2)::int;
      update public.uep_estado set vidas_compradas = greatest(0, vidas_compradas - 1)
      where usuario_id = g.usuario_id and edicion_id = v_edicion returning temporada_id into v_temporada;
      if v_temporada is not null then perform public.recalcular_uep(v_temporada); end if;
    else
      v_articulo := split_part(g.referencia, ':', 2)::int;
      select clave into v_clave from public.articulos where id = v_articulo;
      delete from public.inventario where usuario_id = g.usuario_id and articulo_id = v_articulo;
      update public.blobatares set equipados = jsonb_build_object('puestos',
        (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements_text(coalesce(equipados->'puestos', '[]'::jsonb)) x where x <> v_clave))
      where usuario_id = g.usuario_id;
    end if;
    perform public.coin_asentar(g.usuario_id, -g.monto, 'retiro', 'libro:' || g.id, v_compra.id);
    v_retirados := v_retirados || jsonb_build_object('motivo', g.motivo, 'referencia', g.referencia, 'coin', -g.monto);
    select * into v_saldo from public.coin_saldo where usuario_id = v_compra.usuario_id;
  end loop;

  v_debito := least(v_saldo.saldo, v_compra.coin);
  if v_debito > 0 then perform public.coin_asentar(v_compra.usuario_id, -v_debito, 'reembolso', 'compra:' || v_compra.id, v_compra.id); end if;
  if v_compra.coin > v_debito then update public.coin_saldo set deuda = deuda + (v_compra.coin - v_debito) where usuario_id = v_compra.usuario_id; end if;

  select * into v_saldo from public.coin_saldo where usuario_id = v_compra.usuario_id;
  return jsonb_build_object('estado', 'reembolsada', 'compra', v_compra.id, 'retirados', v_retirados, 'debito', v_debito,
    'saldo', v_saldo.saldo, 'deuda', v_saldo.deuda);
end;
$$;

-- ── 9. El panel ────────────────────────────────────────────────────────────

create or replace function public.admin_coin(p_cuenta text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  perform public.admin_ok();
  v := public.admin_cuenta_id(p_cuenta);
  return (select jsonb_build_object('id', p.id, 'usuario', p.usuario,
      'saldo', coalesce(s.saldo, 0), 'deuda', coalesce(s.deuda, 0),
      'reembolsos_90', (select count(*) from public.compras_tienda c where c.usuario_id = v and c.estado = 'reembolsada' and c.reembolsada_en > now() - interval '90 days'),
      'compras', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'tienda', c.tienda, 'producto', c.producto, 'coin', c.coin, 'entorno', c.entorno,
          'estado', c.estado, 'comprada_en', c.comprada_en, 'reembolsada_en', c.reembolsada_en) order by c.acreditada_en desc)
        from (select * from public.compras_tienda where usuario_id = v order by acreditada_en desc limit 100) c), '[]'::jsonb),
      'movimientos', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'monto', l.monto, 'motivo', l.motivo, 'referencia', l.referencia, 'fecha', l.creado_en,
          'detalle', case when l.motivo = 'ajuste_admin' then (select coalesce(pa.usuario, '—') || ': ' || coalesce(au.detalle->>'motivo', '')
                     from public.auditoria au left join public.perfiles pa on pa.id = au.actor_id where 'aud:' || au.id = l.referencia) end)
          order by l.creado_en desc, l.id desc)
        from (select * from public.coin_libro where usuario_id = v order by creado_en desc, id desc limit 200) l), '[]'::jsonb))
    from public.perfiles p left join public.coin_saldo s on s.usuario_id = p.id where p.id = v);
end;
$$;

-- Abonar o descontar Coin a mano (un error de una tienda, una compensación). ±1,000 como mucho,
-- con motivo y auditoría, como el de Chispas.
create or replace function public.admin_ajustar_coin(p_cuenta uuid, p_monto integer, p_motivo text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_saldo integer; v_aud bigint;
begin
  if p_monto is null or p_monto = 0 or abs(p_monto) > 1000 then raise exception 'monto_invalido'; end if;
  if not exists (select 1 from public.perfiles where id = p_cuenta) then raise exception 'cuenta_no_encontrada'; end if;
  if exists (select 1 from public.perfiles where id = p_cuenta and es_ia) then raise exception 'es_ia'; end if;
  insert into public.coin_saldo (usuario_id) values (p_cuenta) on conflict do nothing;
  select saldo into v_saldo from public.coin_saldo where usuario_id = p_cuenta for update;
  if v_saldo + p_monto < 0 then raise exception 'saldo_insuficiente'; end if;
  insert into public.auditoria (actor_id, accion, detalle)
  values (v_yo, 'coin_ajustada', jsonb_build_object('usuario', p_cuenta, 'monto', p_monto, 'antes', v_saldo, 'motivo', v_motivo))
  returning id into v_aud;
  perform public.coin_asentar(p_cuenta, p_monto, 'ajuste_admin', 'aud:' || v_aud);
  return v_saldo + p_monto;
end;
$$;

-- ── 10. El logro «Corazón en pie» ──────────────────────────────────────────

do $$
declare d text; ancla text := 'where e.vidas > 0 and coalesce(e.oficial, true) and e.usuario_id <> v_ia';
begin
  d := pg_get_functiondef('public.otorgar_logros()'::regprocedure);
  if position('e.vidas - e.vidas_compradas > 0' in d) = 0 then
    if (length(d) - length(replace(d, ancla, ''))) / length(ancla) <> 1 then
      raise exception 'otorgar_logros: el ancla del logro «Corazón en pie» no aparece exactamente una vez';
    end if;
    d := replace(d, ancla, 'where e.vidas - e.vidas_compradas > 0 and e.perdon = 0 and coalesce(e.oficial, true) and e.usuario_id <> v_ia');
    execute d;
  end if;
end $$;

-- ── Permisos ───────────────────────────────────────────────────────────────

revoke execute on function public.corazon_precio, public.corazon_situacion, public.corazon_estado, public.comprar_corazon,
  public.comprar_con_coin, public.coin_abierto, public.coin_acreditar, public.coin_reembolsar,
  public.admin_coin, public.admin_ajustar_coin from public, anon, authenticated;
grant execute on function public.corazon_estado, public.comprar_corazon, public.comprar_con_coin, public.coin_abierto,
  public.admin_coin, public.admin_ajustar_coin to authenticated;
-- coin_acreditar y coin_reembolsar: solo service_role (el servidor, con la llave secreta).
grant execute on function public.coin_acreditar, public.coin_reembolsar to service_role;
