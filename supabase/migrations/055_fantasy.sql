-- 055 · Fantasy de la Liga MX: jugadores, precios, plantillas, cifras, puntos, retos y tablas.
--
-- Decidido por Braulio entre el 7 y el 8 de diciembre de 2026 (docs/etapa-6/decisiones.md §5;
-- docs/etapa-6/47-fantasy-paso-1.md y 50-fantasy.html):
--   · Liga MX, desde el Clausura 2027. Una plantilla por edición (la temporada del torneo), solo
--     jornadas regulares.
--   · 11 titulares + 3 en la banca. Un portero, de 3 a 5 defensas, de 2 a 5 medios y de 1 a 3
--     delanteros; dos porteros como mucho en los 14; máximo 3 del mismo equipo.
--   · Precios fijos toda la edición: el mejor de cada posición vale 23 y nadie baja de 5, en medios
--     puntos. Los pone un cálculo y se corrigen en el panel.
--   · Presupuesto de 150 que sube 3 por cada punto de reto, al momento, hasta 200 (16:38 CDMX).
--   · Cuatro retos por jornada: seis titulares (1), más de 25 puntos (2), muro o goleada de 3 (1) y
--     juego limpio (1). Ganarle a Pronos no sube el presupuesto: será un reto de Chispas aparte.
--   · 2 cambios gratis por jornada, que no se acumulan, y hasta 2 más a 5 Coin cada uno. Los puntos
--     que llegan con ellos cuentan en todas las tablas. Antes de su primera jornada, cada quien
--     arma sin límite.
--   · Cada jugador cierra a la hora de su partido, con el reloj de Postgres: ya no entra, no sale,
--     no cambia de lugar entre titulares y banca y no se le quita ni se le da el gafete.
--   · Capitán doble; si no juega, el vicecapitán. Si un titular termina la jornada sin minutos,
--     entra el primero de la banca que jugó y deja una formación válida.
--   · Sin desempate: los mismos puntos comparten el lugar (rank()).
--   · La tabla: país, amigos y grupos de Fantasy.
--
-- Lecturas mías, sin confirmar, escritas también en decisiones.md:
--   · Un partido pospuesto o aplazado fuera de la ventana de su jornada cuenta como «sin minutos»:
--     entra la banca y la jornada se cierra sin esperarlo. Lo que ese partido sume después no
--     cambia una jornada cerrada.
--   · Los retos se miden con los once que cuentan (quien entra de la banca cuenta en su lugar).
--   · Un cambio pagado con Coin se consume al hacerse: si la tienda reembolsa esa Coin, el cambio
--     no se deshace (coin_reembolsar no lo retira) y lo que falte queda como deuda.
--
-- La regla vive también en packages/reglas/src/fantasy.ts, con sus pruebas: si cambia una,
-- cambia la otra. La Live Activity de Fantasy lee `actividades_fantasy()` (las de quiniela y
-- Último en pie no se tocan aquí). Pronos en Fantasy va en un paso propio. Idempotente.

do $$ begin
  if to_regclass('public.coin_libro') is null or to_regclass('public.actividades') is null
     or to_regprocedure('public.coin_asentar(uuid,integer,text,text,bigint)') is null
     or to_regprocedure('public.jornada_en_curso(integer)') is null or to_regclass('public.actividades_aparatos') is null
     or to_regprocedure('public.funcion_activa(text)') is null
     or to_regprocedure('public.admin_ok()') is null or to_regprocedure('public.admin_motivo(text)') is null then
    raise exception 'Proyecto equivocado: faltan coin_libro, actividades, coin_asentar, jornada_en_curso o admin_ok. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Interruptor y reglas ────────────────────────────────────────────────

-- funcion_activa() da true si falta la fila: Fantasy nace apagado a propósito.
insert into public.funciones_activas (clave, pais_codigo, activa) values ('fantasy', null, false)
on conflict (clave, pais_codigo) do nothing;

insert into public.config (clave, valor, nota) values
  ('fantasy', '{"presupuesto_inicial": 150, "presupuesto_tope": 200, "por_punto": 3, "cambios_gratis": 2, "cambios_coin": 2, "cambio_coin": 5}',
   'Fantasy (8 dic 2026): presupuesto de 150 a 200, 3 por punto de reto, 2 cambios gratis y 2 más a 5 Coin cada uno')
on conflict (clave) do nothing;

create or replace function public.fantasy_regla(p text)
returns integer language sql stable security definer set search_path = '' as $$
  select (select (valor->>p)::int from public.config where clave = 'fantasy');
$$;

-- ── 2. Los jugadores ───────────────────────────────────────────────────────

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ids_proveedor_entidad_check'
                 and pg_get_constraintdef(oid) like '%jugador%') then
    alter table public.ids_proveedor drop constraint if exists ids_proveedor_entidad_check;
    alter table public.ids_proveedor add constraint ids_proveedor_entidad_check
      check (entidad in ('liga', 'temporada', 'jornada', 'equipo', 'partido', 'jugador'));
  end if;
end $$;

create table if not exists public.fantasy_jugadores (
  id bigint generated always as identity primary key,
  liga_id smallint not null references public.ligas,
  equipo_id integer references public.equipos,
  nombre text not null,
  nombre_corto text not null,
  posicion text not null check (posicion in ('POR', 'DEF', 'MED', 'DEL')),
  dorsal smallint,
  activo boolean not null default true,
  actualizado_en timestamptz not null default now()
);
create index if not exists fantasy_jugadores_equipo on public.fantasy_jugadores (equipo_id);

-- Precio fijo de la edición. origen 'calculo' lo pone el cálculo; 'panel', una corrección a mano.
create table if not exists public.fantasy_precios (
  temporada_id integer not null references public.temporadas on delete cascade,
  jugador_id bigint not null references public.fantasy_jugadores on delete cascade,
  precio numeric(3, 1) not null check (precio between 5 and 23 and precio * 2 = trunc(precio * 2)),
  origen text not null default 'calculo' check (origen in ('calculo', 'panel')),
  actualizado_en timestamptz not null default now(),
  primary key (temporada_id, jugador_id)
);

-- ── 3. Las cifras de cada jugador en cada partido (las escribe la ingesta) ──

create table if not exists public.fantasy_cifras (
  partido_id bigint not null references public.partidos on delete cascade,
  jugador_id bigint not null references public.fantasy_jugadores on delete cascade,
  equipo_id integer not null references public.equipos,
  titular boolean not null default false,
  minutos smallint not null default 0 check (minutos between 0 and 150),
  goles smallint not null default 0 check (goles >= 0),
  asistencias smallint not null default 0 check (asistencias >= 0),
  atajadas smallint not null default 0 check (atajadas >= 0),
  penales_atajados smallint not null default 0 check (penales_atajados >= 0),
  penales_fallados smallint not null default 0 check (penales_fallados >= 0),
  amarillas smallint not null default 0 check (amarillas between 0 and 2),
  rojas smallint not null default 0 check (rojas between 0 and 1),
  autogoles smallint not null default 0 check (autogoles >= 0),
  -- Goles que recibió su equipo mientras estuvo en la cancha (de los eventos).
  recibidos_en_cancha smallint not null default 0 check (recibidos_en_cancha >= 0),
  puntos smallint not null default 0,
  actualizado_en timestamptz not null default now(),
  primary key (partido_id, jugador_id)
);
create index if not exists fantasy_cifras_jugador on public.fantasy_cifras (jugador_id);

-- Gemela de puntosJugador (fantasy.ts): la tabla de 47 §5.2.
create or replace function public.fantasy_puntos(p_pos text, c public.fantasy_cifras)
returns integer language sql immutable set search_path = '' as $$
  select case when c.minutos <= 0 then 0 else
    (case when c.minutos >= 60 then 2 else 1 end)
    + (case p_pos when 'POR' then 6 when 'DEF' then 6 when 'MED' then 5 else 4 end) * c.goles
    + 3 * c.asistencias
    + case when c.minutos >= 60 and c.recibidos_en_cancha = 0
           then (case p_pos when 'POR' then 4 when 'DEF' then 4 when 'MED' then 1 else 0 end) else 0 end
    + case when p_pos = 'POR' then c.atajadas / 3 + 5 * c.penales_atajados else 0 end
    - case when p_pos in ('POR', 'DEF') then c.recibidos_en_cancha / 2 else 0 end
    - 2 * c.penales_fallados - c.amarillas - 3 * c.rojas - 2 * c.autogoles
  end;
$$;

create or replace function public.fantasy_cifras_puntos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.puntos := public.fantasy_puntos((select posicion from public.fantasy_jugadores where id = new.jugador_id), new);
  new.actualizado_en := now();
  return new;
end;
$$;
drop trigger if exists puntos on public.fantasy_cifras;
create trigger puntos before insert or update on public.fantasy_cifras
  for each row execute function public.fantasy_cifras_puntos();

-- ── 4. Plantillas, presupuesto y jornadas ──────────────────────────────────

-- Una fila por persona y jornada en que guardó algo. La plantilla de una jornada es la última
-- guardada en esa jornada o antes.
create table if not exists public.fantasy_plantillas (
  usuario_id uuid not null references public.perfiles on delete cascade,
  temporada_id integer not null references public.temporadas on delete cascade,
  jornada_id integer not null references public.jornadas on delete cascade,
  titulares bigint[] not null check (cardinality(titulares) = 11),
  banca bigint[] not null check (cardinality(banca) = 3),
  capitan bigint not null,
  vice bigint not null,
  cambios smallint not null default 0,
  cambios_coin smallint not null default 0 check (cambios_coin between 0 and 2),
  primera boolean not null default false,
  actualizada_en timestamptz not null default now(),
  primary key (usuario_id, jornada_id)
);
create index if not exists fantasy_plantillas_temporada on public.fantasy_plantillas (temporada_id, usuario_id);

-- El presupuesto es un libro: asientos inmutables con llave. Presupuesto = 150 + suma, hasta 200.
create table if not exists public.fantasy_presupuesto (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfiles on delete cascade,
  temporada_id integer not null references public.temporadas on delete cascade,
  monto smallint not null check (monto <> 0),
  motivo text not null check (motivo in ('reto', 'ajuste_admin')),
  referencia text not null,
  creado_en timestamptz not null default now(),
  unique (usuario_id, temporada_id, motivo, referencia)
);

create or replace function public.fantasy_presupuesto_inmutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'el_libro_no_se_modifica';
end;
$$;
drop trigger if exists inmutable on public.fantasy_presupuesto;
create trigger inmutable before update or delete on public.fantasy_presupuesto
  for each row when (pg_trigger_depth() = 0) execute function public.fantasy_presupuesto_inmutable();

-- El resultado de cada persona en cada jornada. Se recalcula en vivo hasta que la jornada se cierra.
create table if not exists public.fantasy_jornadas (
  usuario_id uuid not null references public.perfiles on delete cascade,
  jornada_id integer not null references public.jornadas on delete cascade,
  temporada_id integer not null references public.temporadas on delete cascade,
  puntos smallint not null default 0,
  once bigint[] not null default '{}',
  entraron jsonb not null default '[]',
  capitan_dobla bigint,
  retos jsonb not null default '{}',
  cerrada boolean not null default false,
  calculada_en timestamptz not null default now(),
  primary key (usuario_id, jornada_id)
);
create index if not exists fantasy_jornadas_tabla on public.fantasy_jornadas (temporada_id, jornada_id, puntos desc);

-- ── 5. RLS: se lee lo público y lo propio; nadie escribe directo ───────────

alter table public.fantasy_jugadores enable row level security;
alter table public.fantasy_precios enable row level security;
alter table public.fantasy_cifras enable row level security;
alter table public.fantasy_plantillas enable row level security;
alter table public.fantasy_presupuesto enable row level security;
alter table public.fantasy_jornadas enable row level security;
revoke all on table public.fantasy_jugadores, public.fantasy_precios, public.fantasy_cifras, public.fantasy_plantillas,
  public.fantasy_presupuesto, public.fantasy_jornadas from public, anon, authenticated;
grant select on table public.fantasy_jugadores, public.fantasy_precios, public.fantasy_cifras, public.fantasy_plantillas,
  public.fantasy_presupuesto, public.fantasy_jornadas to authenticated;

drop policy if exists lectura on public.fantasy_jugadores;
create policy lectura on public.fantasy_jugadores for select to authenticated using (true);
drop policy if exists lectura on public.fantasy_precios;
create policy lectura on public.fantasy_precios for select to authenticated using (true);
drop policy if exists lectura on public.fantasy_cifras;
create policy lectura on public.fantasy_cifras for select to authenticated using (true);
-- La plantilla ajena no se lee: la de los demás se enseña por funciones, ya cerrada.
drop policy if exists lectura_propia on public.fantasy_plantillas;
create policy lectura_propia on public.fantasy_plantillas for select to authenticated using (usuario_id = (select auth.uid()));
drop policy if exists lectura_propia on public.fantasy_presupuesto;
create policy lectura_propia on public.fantasy_presupuesto for select to authenticated using (usuario_id = (select auth.uid()));
drop policy if exists lectura_propia on public.fantasy_jornadas;
create policy lectura_propia on public.fantasy_jornadas for select to authenticated using (usuario_id = (select auth.uid()));

-- ── 6. Coin paga cambios ───────────────────────────────────────────────────

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'coin_libro_motivo_check'
                 and pg_get_constraintdef(oid) like '%fantasy_cambio%') then
    alter table public.coin_libro drop constraint if exists coin_libro_motivo_check;
    alter table public.coin_libro add constraint coin_libro_motivo_check
      check (motivo in ('compra_tienda', 'corazon', 'articulo', 'reembolso', 'retiro', 'deuda', 'ajuste_admin', 'fantasy_cambio'));
  end if;
end $$;

-- ── 7. Las piezas ──────────────────────────────────────────────────────────

create or replace function public.fantasy_presupuesto_de(p_usuario uuid, p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select least(public.fantasy_regla('presupuesto_tope'),
    public.fantasy_regla('presupuesto_inicial') + coalesce((select sum(monto) from public.fantasy_presupuesto
      where usuario_id = p_usuario and temporada_id = p_temporada), 0))::int;
$$;

-- La jornada a la que van los cambios: la que está en curso, si es regular.
create or replace function public.fantasy_jornada_abierta(p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select j.id from public.jornadas j
  where j.id = public.jornada_en_curso(p_temporada) and j.tipo = 'regular'
    -- La última jornada ya terminada no se abre otra vez.
    and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus in ('programado', 'en_curso') and not p.fuera_de_ventana);
$$;

-- Un jugador está cerrado en una jornada si su partido de esa jornada ya empezó (reloj de Postgres)
-- o si ya tiene cifras en ella (cubre a quien cambió de equipo a media jornada).
create or replace function public.fantasy_cerrado(p_jugador bigint, p_jornada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.partidos p join public.fantasy_jugadores fj on fj.id = p_jugador
    where p.jornada_id = p_jornada and fj.equipo_id in (p.local_id, p.visitante_id)
      and (p.estatus in ('en_curso', 'final') or (p.estatus = 'programado' and p.inicia_en <= now())))
  or exists (select 1 from public.fantasy_cifras c join public.partidos p on p.id = c.partido_id
             where c.jugador_id = p_jugador and p.jornada_id = p_jornada);
$$;

-- Gemela de formacionValida.
create or replace function public.fantasy_formacion_valida(p_ids bigint[])
returns boolean language sql stable security definer set search_path = '' as $$
  with c as (
    select count(*) filter (where posicion = 'POR') por, count(*) filter (where posicion = 'DEF') def,
           count(*) filter (where posicion = 'MED') med, count(*) filter (where posicion = 'DEL') del, count(*) n
    from public.fantasy_jugadores where id = any (p_ids)
  )
  select por = 1 and def between 3 and 5 and med between 2 and 5 and del between 1 and 3 and n = 11 from c;
$$;

-- La plantilla que vale para una jornada: la última guardada en esa jornada o antes.
create or replace function public.fantasy_plantilla_en(p_usuario uuid, p_jornada integer)
returns public.fantasy_plantillas language sql stable security definer set search_path = '' as $$
  select fp.* from public.fantasy_plantillas fp
  join public.jornadas j on j.id = fp.jornada_id
  join public.jornadas k on k.id = p_jornada and k.temporada_id = j.temporada_id
  where fp.usuario_id = p_usuario and j.numero <= k.numero
  order by j.numero desc limit 1;
$$;

-- ── 8. Guardar la plantilla ────────────────────────────────────────────────

-- Valida todo en la base: la app solo pregunta. p_precio_cambio es lo que la app enseñó por cambio
-- extra; si la base cobra otra cosa, no se cobra nada ('precio_cambio').
create or replace function public.fantasy_guardar(p_temporada integer, p_titulares bigint[], p_banca bigint[],
  p_capitan bigint, p_vice bigint, p_precio_cambio integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_jornada integer; v_numero smallint;
  v_todos bigint[] := coalesce(p_titulares, '{}') || coalesce(p_banca, '{}');
  v_previa public.fantasy_plantillas; v_actual public.fantasy_plantillas; v_base public.fantasy_plantillas;
  v_cambios integer := 0; v_extra integer := 0; v_pagar integer; v_precio integer;
  v_saldo public.coin_saldo%rowtype; v_primera boolean; v_costo numeric; v_presupuesto integer; v_id bigint; i integer;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('fantasy') then raise exception 'fantasy_apagado'; end if;
  if exists (select 1 from public.perfiles where id = v_yo and es_ia) then raise exception 'es_ia'; end if;
  v_jornada := public.fantasy_jornada_abierta(p_temporada);
  if v_jornada is null then raise exception 'sin_jornada'; end if;
  select numero into v_numero from public.jornadas where id = v_jornada;

  -- Un guardado a la vez por persona: dos toques no cobran dos veces.
  perform pg_advisory_xact_lock(hashtextextended('fantasy:' || v_yo::text || ':' || p_temporada, 0));

  -- La forma.
  if cardinality(p_titulares) is distinct from 11 or cardinality(p_banca) is distinct from 3 then raise exception 'tamano'; end if;
  if (select count(distinct x) from unnest(v_todos) x) <> 14 then raise exception 'repetido'; end if;
  if (select count(*) from public.fantasy_precios fp join public.fantasy_jugadores j on j.id = fp.jugador_id and j.activo
      where fp.temporada_id = p_temporada and fp.jugador_id = any (v_todos)) <> 14 then raise exception 'desconocido'; end if;
  if not public.fantasy_formacion_valida(p_titulares) then raise exception 'formacion'; end if;
  if (select count(*) from public.fantasy_jugadores where id = any (v_todos) and posicion = 'POR') > 2 then raise exception 'porteros'; end if;
  if exists (select 1 from public.fantasy_jugadores where id = any (v_todos) group by equipo_id having count(*) > 3) then raise exception 'por_equipo'; end if;
  if not p_capitan = any (p_titulares) then raise exception 'capitan'; end if;
  if not p_vice = any (p_titulares) or p_vice = p_capitan then raise exception 'vice'; end if;
  select sum(precio) into v_costo from public.fantasy_precios where temporada_id = p_temporada and jugador_id = any (v_todos);
  v_presupuesto := public.fantasy_presupuesto_de(v_yo, p_temporada);
  if v_costo > v_presupuesto then raise exception 'presupuesto'; end if;

  -- Lo de antes: la plantilla con que se llegó a esta jornada y lo ya guardado en ella.
  select fp.* into v_previa from public.fantasy_plantillas fp join public.jornadas j on j.id = fp.jornada_id
  where fp.usuario_id = v_yo and fp.temporada_id = p_temporada and j.numero < v_numero
  order by j.numero desc limit 1;
  select * into v_actual from public.fantasy_plantillas where usuario_id = v_yo and jornada_id = v_jornada;
  -- Un rowtype sin fila no es null para coalesce(): se elige a mano.
  if v_actual.usuario_id is not null then v_base := v_actual; else v_base := v_previa; end if;
  v_primera := v_previa.usuario_id is null;

  -- El cierre de cada jugador, contra el reloj de Postgres.
  if v_base.usuario_id is null then
    if exists (select 1 from unnest(v_todos) x where public.fantasy_cerrado(x, v_jornada)) then raise exception 'jugador_cerrado'; end if;
  else
    -- Un cerrado sigue donde estaba (titular o banca) y nadie cerrado entra.
    if exists (
      select 1 from unnest(v_base.titulares || v_base.banca || v_todos) x
      where public.fantasy_cerrado(x, v_jornada)
        and ((x = any (v_base.titulares)) is distinct from (x = any (p_titulares))
          or (x = any (v_base.banca)) is distinct from (x = any (p_banca)))) then
      raise exception 'jugador_cerrado';
    end if;
    -- El gafete: no se le quita a un cerrado ni se le da a uno.
    if (p_capitan <> v_base.capitan and (public.fantasy_cerrado(v_base.capitan, v_jornada) or public.fantasy_cerrado(p_capitan, v_jornada)))
       or (p_vice <> v_base.vice and (public.fantasy_cerrado(v_base.vice, v_jornada) or public.fantasy_cerrado(p_vice, v_jornada))) then
      raise exception 'gafete_cerrado';
    end if;
  end if;

  -- Los cambios: quien entra respecto a la plantilla con que se llegó a la jornada.
  if not v_primera then
    select count(*) into v_cambios from unnest(v_todos) x where not x = any (v_previa.titulares || v_previa.banca);
    v_extra := greatest(0, v_cambios - public.fantasy_regla('cambios_gratis'));
    if v_extra > public.fantasy_regla('cambios_coin') then raise exception 'sin_cambios'; end if;
  end if;

  -- Se cobra solo lo que no se pagó antes en esta jornada; lo pagado no se devuelve.
  v_pagar := greatest(0, v_extra - coalesce(v_actual.cambios_coin, 0));
  if v_pagar > 0 then
    if not public.funcion_activa('coin') then raise exception 'coin_apagado'; end if;
    v_precio := public.fantasy_regla('cambio_coin');
    if v_precio is distinct from p_precio_cambio then raise exception 'precio_cambio'; end if;
    insert into public.coin_saldo (usuario_id) values (v_yo) on conflict do nothing;
    select * into v_saldo from public.coin_saldo where usuario_id = v_yo for update;
    if v_saldo.deuda > 0 then raise exception 'coin_con_deuda'; end if;
    if v_saldo.saldo < v_precio * v_pagar then raise exception 'saldo_insuficiente'; end if;
    for i in coalesce(v_actual.cambios_coin, 0) + 1 .. coalesce(v_actual.cambios_coin, 0) + v_pagar loop
      v_id := public.coin_asentar(v_yo, -v_precio, 'fantasy_cambio', 'fantasy:' || v_jornada || ':' || i);
      if v_id is null then raise exception 'cobro_repetido'; end if;
    end loop;
  end if;

  insert into public.fantasy_plantillas as fp (usuario_id, temporada_id, jornada_id, titulares, banca, capitan, vice, cambios, cambios_coin, primera)
  values (v_yo, p_temporada, v_jornada, p_titulares, p_banca, p_capitan, p_vice, v_cambios, v_extra, v_primera)
  on conflict (usuario_id, jornada_id) do update set
    titulares = excluded.titulares, banca = excluded.banca, capitan = excluded.capitan, vice = excluded.vice,
    cambios = excluded.cambios, cambios_coin = greatest(fp.cambios_coin, excluded.cambios_coin), actualizada_en = now();

  return public.fantasy_mia(p_temporada);
end;
$$;

-- ── 9. La jornada: once final, capitán, puntos y retos ─────────────────────

-- Lo que hizo un jugador en una jornada. termino: ya no le queda partido por jugar en ella (un
-- pospuesto o un aplazado fuera de la ventana cuenta como terminado y sin minutos).
create or replace function public.fantasy_jugado(p_jugador bigint, p_jornada integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'posicion', j.posicion,
    'titular', coalesce(bool_or(c.titular), false),
    'puntos', coalesce(sum(c.puntos), 0),
    'minutos', coalesce(sum(c.minutos), 0),
    'goles', coalesce(sum(c.goles), 0),
    'tarjetas', coalesce(sum(c.amarillas + c.rojas), 0),
    'cero', coalesce(bool_or(c.minutos >= 60 and c.recibidos_en_cancha = 0), false),
    'termino', not exists (select 1 from public.partidos p
                           where p.jornada_id = p_jornada and j.equipo_id in (p.local_id, p.visitante_id)
                             and (p.estatus = 'en_curso' or (p.estatus = 'programado' and not p.fuera_de_ventana))))
  from public.fantasy_jugadores j
  left join public.fantasy_cifras c on c.jugador_id = j.id
    and c.partido_id in (select p.id from public.partidos p where p.jornada_id = p_jornada and p.estatus in ('en_curso', 'final'))
  where j.id = p_jugador
  group by j.id, j.posicion, j.equipo_id;
$$;

-- Gemela de onceFinal + capitanQueDobla + puntosJornada + retosJornada.
create or replace function public.fantasy_resultado(p public.fantasy_plantillas, p_jornada integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v jsonb := '{}'; v_once bigint[] := p.titulares; v_banca bigint[] := p.banca; v_entraron jsonb := '[]';
  x bigint; b bigint; i integer; v_prueba bigint[]; v_capi bigint; v_puntos integer := 0;
  v_seis integer; v_mas25 integer; v_muro integer; v_limpio integer; v_goles integer := 0; v_cero boolean := false; v_tarjetas integer := 0;
begin
  foreach x in array p.titulares || p.banca loop v := v || jsonb_build_object(x::text, public.fantasy_jugado(x, p_jornada)); end loop;

  for i in 1 .. 11 loop
    x := v_once[i];
    continue when not coalesce((v->x::text->>'termino')::boolean, false) or coalesce((v->x::text->>'minutos')::int, 0) > 0;
    foreach b in array v_banca loop
      continue when coalesce((v->b::text->>'minutos')::int, 0) <= 0;
      v_prueba := v_once; v_prueba[i] := b;
      if public.fantasy_formacion_valida(v_prueba) then
        v_entraron := v_entraron || jsonb_build_object('sale', x, 'entra', b);
        v_once := v_prueba;
        v_banca := array_remove(v_banca, b);
        exit;
      end if;
    end loop;
  end loop;

  v_capi := case when coalesce((v->p.capitan::text->>'minutos')::int, 0) > 0 then p.capitan
                 when coalesce((v->p.vice::text->>'minutos')::int, 0) > 0 then p.vice end;
  foreach x in array v_once loop
    v_puntos := v_puntos + coalesce((v->x::text->>'puntos')::int, 0);
    v_goles := v_goles + coalesce((v->x::text->>'goles')::int, 0);
    v_tarjetas := v_tarjetas + coalesce((v->x::text->>'tarjetas')::int, 0);
    if v->x::text->>'posicion' = 'POR' then v_cero := coalesce((v->x::text->>'cero')::boolean, false); end if;
  end loop;
  if v_capi is not null and v_capi = any (v_once) then v_puntos := v_puntos + coalesce((v->v_capi::text->>'puntos')::int, 0); end if;

  select case when count(*) filter (where (v->t::text->>'titular')::boolean) >= 6 then 1 else 0 end into v_seis from unnest(p.titulares) t;
  v_mas25 := case when v_puntos > 25 then 2 else 0 end;
  v_muro := case when v_cero or v_goles >= 3 then 1 else 0 end;
  v_limpio := case when v_tarjetas = 0 then 1 else 0 end;

  return jsonb_build_object('puntos', v_puntos, 'once', to_jsonb(v_once), 'entraron', v_entraron, 'capitan_dobla', v_capi,
    'retos', jsonb_build_object('seis_titulares', v_seis, 'mas_de_25', v_mas25, 'muro_o_goleada', v_muro, 'juego_limpio', v_limpio,
                                'total', v_seis + v_mas25 + v_muro + v_limpio));
end;
$$;

-- Calcula la jornada de todos. Si ya no queda partido por jugar, la cierra y paga los retos en
-- presupuesto (con llave: nunca dos veces). Devuelve cuántas plantillas calculó.
create or replace function public.fantasy_calcular_jornada(p_jornada integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_temporada integer; v_cierra boolean; u record; r jsonb; n integer := 0; v_sube integer;
begin
  select temporada_id into v_temporada from public.jornadas where id = p_jornada and tipo = 'regular';
  if v_temporada is null then return 0; end if;
  v_cierra := not exists (select 1 from public.partidos p where p.jornada_id = p_jornada
                          and (p.estatus = 'en_curso' or (p.estatus = 'programado' and not p.fuera_de_ventana)));
  for u in select distinct fp.usuario_id from public.fantasy_plantillas fp join public.jornadas j on j.id = fp.jornada_id
           join public.jornadas k on k.id = p_jornada
           where fp.temporada_id = v_temporada and j.numero <= k.numero
             and not exists (select 1 from public.fantasy_jornadas fj where fj.usuario_id = fp.usuario_id and fj.jornada_id = p_jornada and fj.cerrada)
  loop
    r := public.fantasy_resultado(public.fantasy_plantilla_en(u.usuario_id, p_jornada), p_jornada);
    insert into public.fantasy_jornadas as fj (usuario_id, jornada_id, temporada_id, puntos, once, entraron, capitan_dobla, retos, cerrada, calculada_en)
    values (u.usuario_id, p_jornada, v_temporada, (r->>'puntos')::int,
            array(select jsonb_array_elements_text(r->'once')::bigint), r->'entraron', (r->>'capitan_dobla')::bigint, r->'retos', v_cierra, now())
    on conflict (usuario_id, jornada_id) do update set
      puntos = excluded.puntos, once = excluded.once, entraron = excluded.entraron, capitan_dobla = excluded.capitan_dobla,
      retos = excluded.retos, cerrada = excluded.cerrada, calculada_en = now()
    where not fj.cerrada;
    if v_cierra then
      v_sube := least((r->'retos'->>'total')::int * public.fantasy_regla('por_punto'),
                      public.fantasy_regla('presupuesto_tope') - public.fantasy_presupuesto_de(u.usuario_id, v_temporada));
      if v_sube > 0 then
        insert into public.fantasy_presupuesto (usuario_id, temporada_id, monto, motivo, referencia)
        values (u.usuario_id, v_temporada, v_sube, 'reto', 'jornada:' || p_jornada)
        on conflict do nothing;
      end if;
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- La pasada de la ingesta: cada jornada con Fantasy que tenga algo que contar.
create or replace function public.fantasy_calcular_vivo()
returns integer language plpgsql security definer set search_path = '' as $$
declare j record; n integer := 0;
begin
  for j in select distinct p.jornada_id from public.partidos p
           join public.jornadas jj on jj.id = p.jornada_id and jj.tipo = 'regular'
           where exists (select 1 from public.fantasy_precios fp where fp.temporada_id = jj.temporada_id)
             and (p.estatus = 'en_curso' or (p.estatus = 'final' and p.actualizado_en > now() - interval '1 day'))
  loop
    n := n + public.fantasy_calcular_jornada(j.jornada_id);
  end loop;
  return n;
end;
$$;

-- ── 10. La ingesta: jugadores y cifras ─────────────────────────────────────

-- Cada elemento: { partido_id, externo, nombre, nombre_corto, posicion, dorsal, equipo_id, titular,
-- minutos, goles, asistencias, atajadas, penales_atajados, penales_fallados, amarillas, rojas,
-- autogoles, recibidos_en_cancha }. externo es el id de API-Sports. Devuelve cuántas filas guardó.
create or replace function public.fantasy_guardar_cifras(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare e jsonb; v_jugador bigint; v_liga smallint; n integer := 0;
begin
  for e in select * from jsonb_array_elements(p) loop
    select liga_id into v_liga from public.partidos where id = (e->>'partido_id')::bigint;
    continue when v_liga is null;
    select id_interno into v_jugador from public.ids_proveedor where entidad = 'jugador' and proveedor = 'api-sports' and id_externo = e->>'externo';
    if v_jugador is null then
      insert into public.fantasy_jugadores (liga_id, equipo_id, nombre, nombre_corto, posicion, dorsal)
      values (v_liga, (e->>'equipo_id')::int, e->>'nombre', coalesce(e->>'nombre_corto', e->>'nombre'), e->>'posicion', (e->>'dorsal')::smallint)
      returning id into v_jugador;
      insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo) values ('jugador', v_jugador, 'api-sports', e->>'externo');
    else
      -- El equipo puede cambiar (un traspaso); la posición se queda la del alta, la corrige el panel.
      update public.fantasy_jugadores set equipo_id = (e->>'equipo_id')::int, actualizado_en = now()
      where id = v_jugador and equipo_id is distinct from (e->>'equipo_id')::int;
    end if;
    insert into public.fantasy_cifras as c (partido_id, jugador_id, equipo_id, titular, minutos, goles, asistencias, atajadas,
      penales_atajados, penales_fallados, amarillas, rojas, autogoles, recibidos_en_cancha)
    values ((e->>'partido_id')::bigint, v_jugador, (e->>'equipo_id')::int, coalesce((e->>'titular')::boolean, false),
      coalesce((e->>'minutos')::int, 0), coalesce((e->>'goles')::int, 0), coalesce((e->>'asistencias')::int, 0),
      coalesce((e->>'atajadas')::int, 0), coalesce((e->>'penales_atajados')::int, 0), coalesce((e->>'penales_fallados')::int, 0),
      coalesce((e->>'amarillas')::int, 0), coalesce((e->>'rojas')::int, 0), coalesce((e->>'autogoles')::int, 0),
      coalesce((e->>'recibidos_en_cancha')::int, 0))
    on conflict (partido_id, jugador_id) do update set
      equipo_id = excluded.equipo_id, titular = excluded.titular, minutos = excluded.minutos, goles = excluded.goles,
      asistencias = excluded.asistencias, atajadas = excluded.atajadas, penales_atajados = excluded.penales_atajados,
      penales_fallados = excluded.penales_fallados, amarillas = excluded.amarillas, rojas = excluded.rojas,
      autogoles = excluded.autogoles, recibidos_en_cancha = excluded.recibidos_en_cancha
    where (c.titular, c.minutos, c.goles, c.asistencias, c.atajadas, c.penales_atajados, c.penales_fallados, c.amarillas, c.rojas, c.autogoles, c.recibidos_en_cancha)
      is distinct from (excluded.titular, excluded.minutos, excluded.goles, excluded.asistencias, excluded.atajadas, excluded.penales_atajados,
                        excluded.penales_fallados, excluded.amarillas, excluded.rojas, excluded.autogoles, excluded.recibidos_en_cancha);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Los precios de una edición. Cada elemento: { jugador_id, precio }. No pisa una corrección del panel.
create or replace function public.fantasy_cargar_precios(p_temporada integer, p jsonb)
returns integer language sql security definer set search_path = '' as $$
  with x as (
    insert into public.fantasy_precios as fp (temporada_id, jugador_id, precio, origen)
    select p_temporada, (e->>'jugador_id')::bigint, (e->>'precio')::numeric, 'calculo' from jsonb_array_elements(p) e
    on conflict (temporada_id, jugador_id) do update set precio = excluded.precio, actualizado_en = now()
    where fp.origen = 'calculo' and fp.precio <> excluded.precio
    returning 1
  ) select count(*)::int from x;
$$;

-- ── 11. Lo que lee la app ──────────────────────────────────────────────────

-- Mi Fantasy: presupuesto, la plantilla que vale, cambios, cierres y la jornada en vivo.
create or replace function public.fantasy_mia(p_temporada integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_jornada integer; v_pl public.fantasy_plantillas; v_previa public.fantasy_plantillas; v_numero smallint;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  v_jornada := coalesce(public.fantasy_jornada_abierta(p_temporada), public.jornada_en_curso(p_temporada));
  select numero into v_numero from public.jornadas where id = v_jornada;
  v_pl := public.fantasy_plantilla_en(v_yo, v_jornada);
  select fp.* into v_previa from public.fantasy_plantillas fp join public.jornadas j on j.id = fp.jornada_id
  where fp.usuario_id = v_yo and fp.temporada_id = p_temporada and j.numero < v_numero order by j.numero desc limit 1;
  return jsonb_build_object(
    'activo', public.funcion_activa('fantasy'),
    'jornada', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'abierta', public.fantasy_jornada_abierta(p_temporada) is not null)
                from public.jornadas j where j.id = v_jornada),
    'presupuesto', public.fantasy_presupuesto_de(v_yo, p_temporada),
    'presupuesto_tope', public.fantasy_regla('presupuesto_tope'),
    'cambio_coin', public.fantasy_regla('cambio_coin'),
    'cambios', jsonb_build_object(
      'primera', v_previa.usuario_id is null,
      'hechos', coalesce((select cambios from public.fantasy_plantillas where usuario_id = v_yo and jornada_id = v_jornada), 0),
      'pagados', coalesce((select cambios_coin from public.fantasy_plantillas where usuario_id = v_yo and jornada_id = v_jornada), 0),
      'gratis', public.fantasy_regla('cambios_gratis'), 'coin', public.fantasy_regla('cambios_coin'),
      'antes', case when v_previa.usuario_id is null then null else to_jsonb(v_previa.titulares || v_previa.banca) end),
    'plantilla', case when v_pl.usuario_id is null then null else jsonb_build_object(
      'titulares', to_jsonb(v_pl.titulares), 'banca', to_jsonb(v_pl.banca), 'capitan', v_pl.capitan, 'vice', v_pl.vice,
      'cerrados', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(v_pl.titulares || v_pl.banca) x where public.fantasy_cerrado(x, v_jornada))) end,
    'vivo', (select jsonb_build_object('puntos', fj.puntos, 'once', to_jsonb(fj.once), 'entraron', fj.entraron, 'capitan_dobla', fj.capitan_dobla,
                                       'retos', fj.retos, 'cerrada', fj.cerrada)
             from public.fantasy_jornadas fj where fj.usuario_id = v_yo and fj.jornada_id = v_jornada),
    'total', coalesce((select sum(puntos) from public.fantasy_jornadas where usuario_id = v_yo and temporada_id = p_temporada), 0));
end;
$$;

-- El mercado: cada jugador con su precio, su equipo, sus puntos de la edición y si ya cerró.
create or replace function public.fantasy_mercado(p_temporada integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with jor as (select coalesce(public.fantasy_jornada_abierta(p_temporada), public.jornada_en_curso(p_temporada)) id)
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', j.id, 'nombre', j.nombre_corto, 'posicion', j.posicion, 'dorsal', j.dorsal, 'precio', fp.precio,
    'equipo', jsonb_build_object('id', e.id, 'abrev', e.abreviatura, 'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron),
    'puntos', coalesce((select sum(c.puntos) from public.fantasy_cifras c join public.partidos p on p.id = c.partido_id
                        join public.jornadas jj on jj.id = p.jornada_id where c.jugador_id = j.id and jj.temporada_id = p_temporada), 0),
    'cerrado', public.fantasy_cerrado(j.id, (select id from jor))
  ) order by fp.precio desc, j.nombre_corto), '[]'::jsonb)
  from public.fantasy_precios fp
  join public.fantasy_jugadores j on j.id = fp.jugador_id and j.activo
  left join public.equipos e on e.id = j.equipo_id
  where fp.temporada_id = p_temporada and (select auth.uid()) is not null;
$$;

-- La tabla: país, amigos o un grupo de Fantasy; de la edición o de una jornada. Sin desempate:
-- rank(). Devuelve los tres primeros con Blobatar, mi fila y los que tengo cerca.
create or replace function public.fantasy_tabla(p_temporada integer, p_ambito text default 'pais', p_grupo uuid default null, p_jornada integer default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_pais char(2);
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_ambito not in ('pais', 'amigos', 'grupo') then raise exception 'ambito_invalido'; end if;
  if p_ambito = 'grupo' and not exists (
      select 1 from public.grupo_miembros gm join public.grupos g on g.id = gm.grupo_id
      join public.temporadas t on t.id = p_temporada and t.liga_id = g.liga_id
      where gm.grupo_id = p_grupo and gm.usuario_id = v_yo and g.modalidad = 'fantasy') then
    raise exception 'no_es_tu_grupo';
  end if;
  select pais_codigo into v_pais from public.perfiles where id = v_yo;
  return (
    with quien as (
      select p.id, p.usuario::text as usuario from public.perfiles p
      where case p_ambito
        when 'pais' then p.pais_codigo = v_pais or p.es_ia
        when 'amigos' then p.id = v_yo or p.es_ia or exists (select 1 from public.amistades a where a.estatus = 'aceptada'
                             and ((a.solicitante_id = v_yo and a.receptor_id = p.id) or (a.receptor_id = v_yo and a.solicitante_id = p.id)))
        else exists (select 1 from public.grupo_miembros gm where gm.grupo_id = p_grupo and gm.usuario_id = p.id) end
    ),
    t as (
      select q.id, q.usuario, sum(fj.puntos)::int as puntos
      from quien q join public.fantasy_jornadas fj on fj.usuario_id = q.id and fj.temporada_id = p_temporada
        and (p_jornada is null or fj.jornada_id = p_jornada)
      group by q.id, q.usuario
    ),
    o as (select t.*, rank() over (order by t.puntos desc)::int as lugar, row_number() over (order by t.puntos desc, t.usuario) as fila from t),
    yo as (select * from o where id = v_yo)
    select jsonb_build_object(
      'total', (select count(*) from o),
      'podio', coalesce((select jsonb_agg(jsonb_build_object('usuario_id', o.id, 'usuario', o.usuario, 'puntos', o.puntos, 'lugar', o.lugar,
                           'blobatar', jsonb_build_object('semilla', b.semilla, 'equipados', b.equipados)) order by o.fila)
                         from o left join public.blobatares b on b.usuario_id = o.id where o.lugar <= 3), '[]'::jsonb),
      'yo', (select jsonb_build_object('puntos', puntos, 'lugar', lugar) from yo),
      'cerca', coalesce((select jsonb_agg(jsonb_build_object('usuario_id', o.id, 'usuario', o.usuario, 'puntos', o.puntos, 'lugar', o.lugar) order by o.fila)
                         from o, yo where o.fila between yo.fila - 3 and yo.fila + 3 and o.lugar > 3), '[]'::jsonb))
  );
end;
$$;

-- La plantilla de otra persona en una jornada: solo los jugadores que ya cerraron (como el marcador
-- de una quiniela, que se ve cuando el partido empieza).
create or replace function public.fantasy_plantilla_de(p_usuario uuid, p_jornada integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_pl public.fantasy_plantillas;
begin
  if (select auth.uid()) is null then raise exception 'sin_sesion'; end if;
  v_pl := public.fantasy_plantilla_en(p_usuario, p_jornada);
  if v_pl.usuario_id is null then return null; end if;
  return jsonb_build_object(
    'titulares', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(v_pl.titulares) x where public.fantasy_cerrado(x, p_jornada)),
    'banca', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(v_pl.banca) x where public.fantasy_cerrado(x, p_jornada)),
    'capitan', case when public.fantasy_cerrado(v_pl.capitan, p_jornada) then v_pl.capitan end,
    'vivo', (select jsonb_build_object('puntos', fj.puntos, 'cerrada', fj.cerrada) from public.fantasy_jornadas fj
             where fj.usuario_id = p_usuario and fj.jornada_id = p_jornada));
end;
$$;

-- La Live Activity de Fantasy (D12): una por instalación con plantilla en una jornada en juego.
-- La lee la ruta /api/cron/vivo junto a actividades_candidatas(); elegirTurno decide el turno.
create or replace function public.actividades_fantasy()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'instalacion', a.instalacion, 'usuario_id', a.usuario_id, 'jornada_id', fj.jornada_id,
    'puntos', fj.puntos, 'capitan_dobla', fj.capitan_dobla, 'cerrada', fj.cerrada,
    'jugando', (select count(*) from unnest(fj.once) x
                where exists (select 1 from public.partidos p join public.fantasy_jugadores j on j.id = x
                              where p.jornada_id = fj.jornada_id and p.estatus = 'en_curso' and j.equipo_id in (p.local_id, p.visitante_id))),
    'por_jugar', (select count(*) from unnest(fj.once) x
                  where exists (select 1 from public.partidos p join public.fantasy_jugadores j on j.id = x
                                where p.jornada_id = fj.jornada_id and p.estatus = 'programado' and j.equipo_id in (p.local_id, p.visitante_id)))
  )), '[]'::jsonb)
  from public.actividades_aparatos a
  join public.fantasy_jornadas fj on fj.usuario_id = a.usuario_id and not fj.cerrada
  where public.funcion_activa('fantasy')
    and exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'en_curso');
$$;

-- ── 12. El panel ───────────────────────────────────────────────────────────

-- Corregir un precio (D6). Con motivo y auditoría. Una corrección del panel no la pisa el cálculo.
create or replace function public.admin_fantasy_precio(p_temporada integer, p_jugador bigint, p_precio numeric, p_motivo text)
returns numeric language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_antes numeric;
begin
  if p_precio is null or p_precio < 5 or p_precio > 23 or p_precio * 2 <> trunc(p_precio * 2) then raise exception 'precio_invalido'; end if;
  select precio into v_antes from public.fantasy_precios where temporada_id = p_temporada and jugador_id = p_jugador;
  insert into public.fantasy_precios as fp (temporada_id, jugador_id, precio, origen) values (p_temporada, p_jugador, p_precio, 'panel')
  on conflict (temporada_id, jugador_id) do update set precio = excluded.precio, origen = 'panel', actualizado_en = now();
  insert into public.auditoria (actor_id, accion, detalle)
  values (v_yo, 'fantasy_precio', jsonb_build_object('temporada', p_temporada, 'jugador', p_jugador, 'antes', v_antes, 'precio', p_precio, 'motivo', v_motivo));
  return p_precio;
end;
$$;

-- Corregir la posición de un jugador (la del proveedor a veces no es la que juega).
create or replace function public.admin_fantasy_posicion(p_jugador bigint, p_posicion text, p_motivo text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_antes text;
begin
  if p_posicion not in ('POR', 'DEF', 'MED', 'DEL') then raise exception 'posicion_invalida'; end if;
  select posicion into v_antes from public.fantasy_jugadores where id = p_jugador for update;
  if v_antes is null then raise exception 'jugador_no_encontrado'; end if;
  update public.fantasy_jugadores set posicion = p_posicion, actualizado_en = now() where id = p_jugador;
  -- Los puntos de sus partidos se recalculan con la posición nueva.
  update public.fantasy_cifras set minutos = minutos where jugador_id = p_jugador;
  insert into public.auditoria (actor_id, accion, detalle)
  values (v_yo, 'fantasy_posicion', jsonb_build_object('jugador', p_jugador, 'antes', v_antes, 'posicion', p_posicion, 'motivo', v_motivo));
  return p_posicion;
end;
$$;

-- ── Permisos ───────────────────────────────────────────────────────────────

revoke execute on function public.fantasy_regla, public.fantasy_puntos, public.fantasy_cifras_puntos, public.fantasy_presupuesto_inmutable,
  public.fantasy_presupuesto_de, public.fantasy_jornada_abierta, public.fantasy_cerrado, public.fantasy_formacion_valida,
  public.fantasy_plantilla_en, public.fantasy_guardar, public.fantasy_jugado, public.fantasy_resultado, public.fantasy_calcular_jornada,
  public.fantasy_calcular_vivo, public.fantasy_guardar_cifras, public.fantasy_cargar_precios, public.fantasy_mia, public.fantasy_mercado,
  public.fantasy_tabla, public.fantasy_plantilla_de, public.actividades_fantasy, public.admin_fantasy_precio, public.admin_fantasy_posicion
  from public, anon, authenticated;
grant execute on function public.fantasy_guardar, public.fantasy_mia, public.fantasy_mercado, public.fantasy_tabla, public.fantasy_plantilla_de,
  public.admin_fantasy_precio, public.admin_fantasy_posicion to authenticated;
grant execute on function public.fantasy_calcular_jornada, public.fantasy_calcular_vivo, public.fantasy_guardar_cifras,
  public.fantasy_cargar_precios, public.actividades_fantasy to service_role;
