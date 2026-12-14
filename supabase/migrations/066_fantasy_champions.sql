-- 066 · Fantasy de la Champions con eliminatorias: el equipo por edición, las rondas de ida y
-- vuelta, los cambios libres al empezar cada ronda, el tope por equipo que crece y «Más de 40».
--
-- Decidido por Braulio el 14 de diciembre de 2026 (docs/etapa-6/63-fantasy-champions-paso-1.md,
-- validado a las 11:30 CDMX; artefacto 64, «A · El sello», 12:45 CDMX; decisiones.md §5):
--   · D1 Una jornada por ronda, con la ida y la vuelta juntas (como ya la guarda la base).
--   · D3 Antes de cada ronda de eliminatoria, cambios sin límite y gratis hasta que empiece el
--     primer partido de la ronda. Coin no entra ahí. Después, los 2 de siempre (y los de Coin),
--     contados contra lo que quedó al cerrar la ventana.
--   · D4 Tope por equipo: 3 hasta los Octavos, 4 en Cuartos, 5 en Semifinales y 8 en la Final.
--   · D5 El eliminado se queda en la plantilla y suma 0 («Fuera»); en el Playoff, los ocho
--     primeros de la fase de liga «Descansan». Entra la banca, como con cualquiera sin minutos.
--   · D8 En las rondas de ida y vuelta, «Más de 25» pasa a «Más de 40» (en la Final, 25). Seis
--     titulares cuenta a quien fue titular en al menos un partido; la portería en cero, en cada
--     partido que jugó el portero que cuenta.
--   · D9 «Solo regulares» deja de ser para todas: config.fantasy.eliminatorias dice qué ligas
--     cuentan sus eliminatorias (hoy solo la Champions). Prender otra es un `update`.
--   · D10 El equipo de un jugador es por edición (fantasy_precios.equipo_id): el Real Madrid de
--     la Champions para la Champions, el de LaLiga para LaLiga. Cierres, «por jugar», el tope, el
--     mercado y la Live Activity leen ese equipo; un partido de otra liga ya no cambia el equipo
--     del jugador.
--
-- Lo que encontré al revisar D10 (14 dic): la ventana de 4 días (033, marcar_ventanas) SÍ marca la
-- vuelta de la Champions como «aparte» (ida y vuelta van a una semana; la mediana cae en la ida).
-- Para Fantasy, en una jornada de eliminatoria ningún partido va aparte: lo resuelve
-- fantasy_jornada_en_curso() y cada función de Fantasy, sin tocar la quiniela.
--
-- Lecturas mías, sin confirmar:
--   · Los ocho que descansan se calculan con 3/1/0, diferencia y goles a favor (la UEFA desempata
--     con más criterios; es solo la etiqueta, no cambia puntos).
--   · Un jugador eliminado no se puede FICHAR (sí conservar): 'eliminado'.
--
-- La regla vive también en packages/reglas/src/fantasy.ts («La Champions»): si cambia una, cambia
-- la otra. Idempotente.

do $$ begin
  if to_regclass('public.fantasy_precios') is null or to_regclass('public.fantasy_plantillas') is null
     or to_regprocedure('public.fantasy_actividad(uuid)') is null
     or to_regprocedure('public.fantasy_guardar(integer,bigint[],bigint[],bigint,bigint,integer)') is null
     or not exists (select 1 from public.ligas where clave = 'champions') then
    raise exception 'Proyecto equivocado o faltan la 055 y la 056: no hay fantasy_precios, fantasy_guardar o fantasy_actividad. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Reglas en config (D8, D9) ───────────────────────────────────────────

-- Lo que ya está en la fila manda (|| deja el de la derecha): correrla dos veces no pisa un cambio.
update public.config
set valor = '{"eliminatorias": ["champions"], "reto_puntos": 25, "reto_puntos_doble": 40}'::jsonb || valor
where clave = 'fantasy'
  and not (valor ? 'eliminatorias' and valor ? 'reto_puntos' and valor ? 'reto_puntos_doble');

-- ── 2. El equipo por edición (D10) ─────────────────────────────────────────

alter table public.fantasy_precios add column if not exists equipo_id integer references public.equipos;
create index if not exists fantasy_precios_equipo on public.fantasy_precios (temporada_id, equipo_id);

-- El equipo con que se le vio jugar por última vez en esa edición.
create or replace function public.fantasy_equipo_visto(p_jugador bigint, p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select c.equipo_id from public.fantasy_cifras c
  join public.partidos p on p.id = c.partido_id
  join public.jornadas j on j.id = p.jornada_id and j.temporada_id = p_temporada
  where c.jugador_id = p_jugador
  order by p.inicia_en desc limit 1;
$$;

-- Su equipo en la edición: el del precio; si no tiene, el del jugador.
create or replace function public.fantasy_equipo(p_jugador bigint, p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select equipo_id from public.fantasy_precios where temporada_id = p_temporada and jugador_id = p_jugador),
                  (select equipo_id from public.fantasy_jugadores where id = p_jugador));
$$;

-- Todo precio nuevo (cálculo o panel) nace con su equipo de la edición.
create or replace function public.fantasy_precios_equipo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.equipo_id is null then
    new.equipo_id := coalesce(public.fantasy_equipo_visto(new.jugador_id, new.temporada_id),
                              (select equipo_id from public.fantasy_jugadores where id = new.jugador_id));
  end if;
  return new;
end;
$$;
drop trigger if exists equipo on public.fantasy_precios;
create trigger equipo before insert on public.fantasy_precios
  for each row execute function public.fantasy_precios_equipo();

update public.fantasy_precios fp
set equipo_id = coalesce(public.fantasy_equipo_visto(fp.jugador_id, fp.temporada_id), j.equipo_id)
from public.fantasy_jugadores j
where j.id = fp.jugador_id and fp.equipo_id is null;

-- ── 3. Las rondas ──────────────────────────────────────────────────────────

-- La jornada cuenta para Fantasy: regular, o eliminatoria de una liga en config.fantasy.eliminatorias.
create or replace function public.fantasy_cuenta(p_jornada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select j.tipo = 'regular'
        or (j.tipo = 'eliminatoria' and l.clave in (
              select jsonb_array_elements_text(coalesce(c.valor->'eliminatorias', '[]'::jsonb))
              from public.config c where c.clave = 'fantasy'))
    from public.jornadas j join public.temporadas t on t.id = j.temporada_id join public.ligas l on l.id = t.liga_id
    where j.id = p_jornada), false);
$$;

-- jornada_en_curso (007/033) para Fantasy: en una eliminatoria la vuelta no va «aparte».
create or replace function public.fantasy_jornada_en_curso(p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.jornada_id from public.partidos p
       join public.jornadas j on j.id = p.jornada_id
      where j.temporada_id = p_temporada
        and (p.estatus in ('programado', 'en_curso') or (p.estatus = 'pospuesto' and p.inicia_en > now()))
        and not (p.fuera_de_ventana and j.tipo <> 'eliminatoria')
      order by p.inicia_en limit 1),
    (select j.id from public.jornadas j where j.temporada_id = p_temporada order by j.numero desc limit 1)
  );
$$;

-- La jornada a la que van los cambios: la que está en curso, si cuenta para Fantasy.
create or replace function public.fantasy_jornada_abierta(p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select j.id from public.jornadas j
  where j.id = public.fantasy_jornada_en_curso(p_temporada) and public.fantasy_cuenta(j.id)
    -- La última jornada ya terminada no se abre otra vez.
    and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus in ('programado', 'en_curso')
                and not (p.fuera_de_ventana and j.tipo <> 'eliminatoria'));
$$;

-- D3: hasta cuándo son libres los cambios (el inicio del primer partido de la ronda), o null.
create or replace function public.fantasy_libres_hasta(p_jornada integer)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select x.primero from public.jornadas j
  cross join lateral (select min(p.inicia_en) as primero from public.partidos p
                      where p.jornada_id = j.id and p.estatus <> 'cancelado') x
  where j.id = p_jornada and j.tipo = 'eliminatoria' and public.fantasy_cuenta(j.id)
    and x.primero > now()
    and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus in ('en_curso', 'final'));
$$;

-- Equipos y partidos de una jornada (sin cancelados).
create or replace function public.fantasy_ronda(p_jornada integer, out equipos integer, out partidos integer)
language sql stable security definer set search_path = '' as $$
  select count(distinct e)::int, count(distinct p.id)::int
  from public.partidos p cross join lateral unnest(array[p.local_id, p.visitante_id]) e
  where p.jornada_id = p_jornada and p.estatus <> 'cancelado';
$$;

-- D4, gemela de topePorEquipo: 3; en eliminatoria, 4 con 8 equipos, 5 con 4 y 8 en la final.
create or replace function public.fantasy_tope(p_jornada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select case when j.tipo <> 'eliminatoria' or r.equipos = 0 or r.equipos > 8 then 3
              when r.equipos > 4 then 4 when r.equipos > 2 then 5 else 8 end
  from public.jornadas j cross join lateral public.fantasy_ronda(j.id) r
  where j.id = p_jornada;
$$;

-- D8, gemela de umbralReto: más de 40 si se juega ida y vuelta; si no, más de 25.
create or replace function public.fantasy_umbral(p_jornada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select case when j.tipo = 'eliminatoria' and r.partidos * 2 > r.equipos
              then coalesce(public.fantasy_regla('reto_puntos_doble'), 40) else coalesce(public.fantasy_regla('reto_puntos'), 25) end
  from public.jornadas j cross join lateral public.fantasy_ronda(j.id) r
  where j.id = p_jornada;
$$;

-- Los ocho primeros de la fase de liga (3/1/0, diferencia, goles a favor), gemela de ochoPrimeros.
create or replace function public.fantasy_top8(p_temporada integer)
returns integer[] language sql stable security definer set search_path = '' as $$
  with r as (
    select p.local_id as eq, p.goles_local as gf, p.goles_visitante as gc
    from public.partidos p join public.jornadas j on j.id = p.jornada_id
    where j.temporada_id = p_temporada and j.tipo = 'regular' and p.estatus = 'final' and p.goles_local is not null and p.goles_visitante is not null
    union all
    select p.visitante_id, p.goles_visitante, p.goles_local
    from public.partidos p join public.jornadas j on j.id = p.jornada_id
    where j.temporada_id = p_temporada and j.tipo = 'regular' and p.estatus = 'final' and p.goles_local is not null and p.goles_visitante is not null
  ), t as (
    select eq, sum(case when gf > gc then 3 when gf = gc then 1 else 0 end) as pts, sum(gf - gc) as dif, sum(gf) as gf
    from r group by eq
  )
  select array(select eq from t order by pts desc, dif desc, gf desc, eq limit 8);
$$;

-- D5, gemela de estadoEnRonda: 'fuera', 'descansa' o null (juega, o no es eliminatoria).
create or replace function public.fantasy_estado_equipo(p_equipo integer, p_jornada integer)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when j.tipo <> 'eliminatoria' or p_equipo is null then null
    when exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus <> 'cancelado'
                 and p_equipo in (p.local_id, p.visitante_id)) then null
    -- La primera ronda de eliminatoria es el Playoff: los ocho primeros descansan.
    when not exists (select 1 from public.jornadas k where k.temporada_id = j.temporada_id and k.tipo = 'eliminatoria' and k.numero < j.numero)
         and p_equipo = any (public.fantasy_top8(j.temporada_id)) then 'descansa'
    else 'fuera' end
  from public.jornadas j where j.id = p_jornada;
$$;

-- ── 4. Cierre y jornada de cada jugador con su equipo de la edición ─────────

-- Cerrado si su partido de esa jornada ya empezó (reloj de Postgres) o si ya tiene cifras en ella.
create or replace function public.fantasy_cerrado(p_jugador bigint, p_jornada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  with e as (select public.fantasy_equipo(p_jugador, j.temporada_id) as eq from public.jornadas j where j.id = p_jornada)
  select exists (
    select 1 from public.partidos p, e
    where p.jornada_id = p_jornada and e.eq in (p.local_id, p.visitante_id)
      and (p.estatus in ('en_curso', 'final') or (p.estatus = 'programado' and p.inicia_en <= now())))
  or exists (select 1 from public.fantasy_cifras c join public.partidos p on p.id = c.partido_id
             where c.jugador_id = p_jugador and p.jornada_id = p_jornada);
$$;

-- Lo que hizo un jugador en una jornada (en una ronda, sus dos partidos). cero: dejó la portería en
-- cero en CADA partido que jugó (D8). termino: ya no le queda partido por jugar en ella.
create or replace function public.fantasy_jugado(p_jugador bigint, p_jornada integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with e as (select public.fantasy_equipo(p_jugador, jj.temporada_id) as eq, jj.tipo from public.jornadas jj where jj.id = p_jornada)
  select jsonb_build_object(
    'posicion', j.posicion,
    'titular', coalesce(bool_or(c.titular), false),
    'puntos', coalesce(sum(c.puntos), 0),
    'minutos', coalesce(sum(c.minutos), 0),
    'goles', coalesce(sum(c.goles), 0),
    'tarjetas', coalesce(sum(c.amarillas + c.rojas), 0),
    'cero', coalesce(bool_and(c.minutos >= 60 and c.recibidos_en_cancha = 0) filter (where c.minutos > 0), false),
    'termino', not exists (select 1 from public.partidos p, e
                           where p.jornada_id = p_jornada and e.eq in (p.local_id, p.visitante_id)
                             and (p.estatus = 'en_curso' or (p.estatus = 'programado' and not (p.fuera_de_ventana and e.tipo <> 'eliminatoria')))))
  from public.fantasy_jugadores j
  left join public.fantasy_cifras c on c.jugador_id = j.id
    and c.partido_id in (select p.id from public.partidos p where p.jornada_id = p_jornada and p.estatus in ('en_curso', 'final'))
  where j.id = p_jugador
  group by j.id, j.posicion;
$$;

-- Igual que la 055, con el umbral de la ronda (D8). La llave sigue llamándose mas_de_25.
create or replace function public.fantasy_resultado(p public.fantasy_plantillas, p_jornada integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v jsonb := '{}'; v_once bigint[] := p.titulares; v_banca bigint[] := p.banca; v_entraron jsonb := '[]';
  x bigint; b bigint; i integer; v_prueba bigint[]; v_capi bigint; v_puntos integer := 0; v_umbral integer := public.fantasy_umbral(p_jornada);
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
  v_mas25 := case when v_puntos > coalesce(v_umbral, 25) then 2 else 0 end;
  v_muro := case when v_cero or v_goles >= 3 then 1 else 0 end;
  v_limpio := case when v_tarjetas = 0 then 1 else 0 end;

  return jsonb_build_object('puntos', v_puntos, 'once', to_jsonb(v_once), 'entraron', v_entraron, 'capitan_dobla', v_capi,
    'retos', jsonb_build_object('seis_titulares', v_seis, 'mas_de_25', v_mas25, 'muro_o_goleada', v_muro, 'juego_limpio', v_limpio,
                                'umbral', coalesce(v_umbral, 25), 'total', v_seis + v_mas25 + v_muro + v_limpio));
end;
$$;

-- Igual que la 055: cuenta toda jornada que cuente para Fantasy (D9) y la vuelta no va aparte.
create or replace function public.fantasy_calcular_jornada(p_jornada integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_temporada integer; v_tipo text; v_cierra boolean; u record; r jsonb; n integer := 0; v_sube integer;
begin
  select temporada_id, tipo into v_temporada, v_tipo from public.jornadas where id = p_jornada;
  if v_temporada is null or not public.fantasy_cuenta(p_jornada) then return 0; end if;
  v_cierra := not exists (select 1 from public.partidos p where p.jornada_id = p_jornada
                          and (p.estatus = 'en_curso' or (p.estatus = 'programado' and not (p.fuera_de_ventana and v_tipo <> 'eliminatoria'))));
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

create or replace function public.fantasy_calcular_vivo()
returns integer language plpgsql security definer set search_path = '' as $$
declare j record; n integer := 0;
begin
  for j in select distinct p.jornada_id from public.partidos p
           join public.jornadas jj on jj.id = p.jornada_id and jj.tipo in ('regular', 'eliminatoria')
           where exists (select 1 from public.fantasy_precios fp where fp.temporada_id = jj.temporada_id)
             and (p.estatus = 'en_curso' or (p.estatus = 'final' and p.actualizado_en > now() - interval '1 day'))
             and public.fantasy_cuenta(jj.id)
  loop
    n := n + public.fantasy_calcular_jornada(j.jornada_id);
  end loop;
  return n;
end;
$$;

-- ── 5. Guardar la plantilla (D3, D4, D5, D10) ──────────────────────────────

-- base: lo que quedó al cerrar la ventana de cambios libres. Fuera de ella, los cambios se cuentan
-- contra eso (y si nadie guardó en la ventana, contra la jornada anterior, como siempre).
alter table public.fantasy_plantillas add column if not exists base bigint[];

create or replace function public.fantasy_guardar(p_temporada integer, p_titulares bigint[], p_banca bigint[],
  p_capitan bigint, p_vice bigint, p_precio_cambio integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_jornada integer; v_numero smallint; v_libres boolean; v_tope integer;
  v_todos bigint[] := coalesce(p_titulares, '{}') || coalesce(p_banca, '{}');
  v_previa public.fantasy_plantillas; v_actual public.fantasy_plantillas; v_base public.fantasy_plantillas;
  v_contra bigint[]; v_cambios integer := 0; v_extra integer := 0; v_pagar integer; v_precio integer;
  v_saldo public.coin_saldo%rowtype; v_primera boolean; v_costo numeric; v_presupuesto integer; v_id bigint; i integer;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('fantasy') then raise exception 'fantasy_apagado'; end if;
  if exists (select 1 from public.perfiles where id = v_yo and es_ia) then raise exception 'es_ia'; end if;
  v_jornada := public.fantasy_jornada_abierta(p_temporada);
  if v_jornada is null then raise exception 'sin_jornada'; end if;
  select numero into v_numero from public.jornadas where id = v_jornada;
  v_libres := public.fantasy_libres_hasta(v_jornada) is not null;
  v_tope := public.fantasy_tope(v_jornada);

  -- Un guardado a la vez por persona: dos toques no cobran dos veces.
  perform pg_advisory_xact_lock(hashtextextended('fantasy:' || v_yo::text || ':' || p_temporada, 0));

  -- La forma.
  if cardinality(p_titulares) is distinct from 11 or cardinality(p_banca) is distinct from 3 then raise exception 'tamano'; end if;
  if (select count(distinct x) from unnest(v_todos) x) <> 14 then raise exception 'repetido'; end if;
  if (select count(*) from public.fantasy_precios fp join public.fantasy_jugadores j on j.id = fp.jugador_id and j.activo
      where fp.temporada_id = p_temporada and fp.jugador_id = any (v_todos)) <> 14 then raise exception 'desconocido'; end if;
  if not public.fantasy_formacion_valida(p_titulares) then raise exception 'formacion'; end if;
  if (select count(*) from public.fantasy_jugadores where id = any (v_todos) and posicion = 'POR') > 2 then raise exception 'porteros'; end if;
  if exists (select 1 from unnest(v_todos) x group by public.fantasy_equipo(x, p_temporada) having count(*) > v_tope) then raise exception 'por_equipo'; end if;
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

  -- D5: un eliminado se conserva, pero no se ficha.
  if exists (select 1 from unnest(v_todos) x
             where not x = any (coalesce(v_previa.titulares || v_previa.banca, '{}') || coalesce(v_actual.titulares || v_actual.banca, '{}'))
               and public.fantasy_estado_equipo(public.fantasy_equipo(x, p_temporada), v_jornada) = 'fuera') then
    raise exception 'eliminado';
  end if;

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

  -- Los cambios: en la ventana libre (D3) no cuentan; fuera de ella, quien entra respecto a lo que
  -- quedó al cerrar la ventana o, si no se guardó en ella, a la plantilla de la jornada anterior.
  if not v_libres and not v_primera then
    v_contra := coalesce(v_actual.base, v_previa.titulares || v_previa.banca);
    select count(*) into v_cambios from unnest(v_todos) x where not x = any (v_contra);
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

  insert into public.fantasy_plantillas as fp (usuario_id, temporada_id, jornada_id, titulares, banca, capitan, vice, cambios, cambios_coin, primera, base)
  values (v_yo, p_temporada, v_jornada, p_titulares, p_banca, p_capitan, p_vice, v_cambios, v_extra, v_primera,
          case when v_libres then v_todos end)
  on conflict (usuario_id, jornada_id) do update set
    titulares = excluded.titulares, banca = excluded.banca, capitan = excluded.capitan, vice = excluded.vice,
    cambios = excluded.cambios, cambios_coin = greatest(fp.cambios_coin, excluded.cambios_coin),
    base = coalesce(excluded.base, fp.base), actualizada_en = now();

  return public.fantasy_mia(p_temporada);
end;
$$;

-- ── 6. La ingesta: un partido de otra liga ya no cambia el equipo (D10) ────

create or replace function public.fantasy_guardar_cifras(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare e jsonb; v_jugador bigint; v_liga smallint; v_temporada integer; v_equipo integer; n integer := 0;
begin
  for e in select * from jsonb_array_elements(p) loop
    select pa.liga_id, j.temporada_id into v_liga, v_temporada
    from public.partidos pa join public.jornadas j on j.id = pa.jornada_id where pa.id = (e->>'partido_id')::bigint;
    continue when v_liga is null;
    v_equipo := (e->>'equipo_id')::int;
    select id_interno into v_jugador from public.ids_proveedor where entidad = 'jugador' and proveedor = 'api-sports' and id_externo = e->>'externo';
    if v_jugador is null then
      insert into public.fantasy_jugadores (liga_id, equipo_id, nombre, nombre_corto, posicion, dorsal)
      values (v_liga, v_equipo, e->>'nombre', coalesce(e->>'nombre_corto', e->>'nombre'), e->>'posicion', (e->>'dorsal')::smallint)
      returning id into v_jugador;
      insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo) values ('jugador', v_jugador, 'api-sports', e->>'externo');
    else
      -- Un traspaso cambia el equipo del jugador solo con un partido de SU liga; la posición se
      -- queda la del alta (la corrige el panel).
      update public.fantasy_jugadores set equipo_id = v_equipo, actualizado_en = now()
      where id = v_jugador and liga_id = v_liga and equipo_id is distinct from v_equipo;
    end if;
    -- Y en la edición del partido, su equipo de esa edición.
    update public.fantasy_precios set equipo_id = v_equipo, actualizado_en = now()
    where temporada_id = v_temporada and jugador_id = v_jugador and equipo_id is distinct from v_equipo;
    insert into public.fantasy_cifras as c (partido_id, jugador_id, equipo_id, titular, minutos, goles, asistencias, atajadas,
      penales_atajados, penales_fallados, amarillas, rojas, autogoles, recibidos_en_cancha)
    values ((e->>'partido_id')::bigint, v_jugador, v_equipo, coalesce((e->>'titular')::boolean, false),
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

-- ── 7. Lo que lee la app ───────────────────────────────────────────────────

-- Igual que la 055, más: tope (D4), libres_hasta (D3), umbral (D8) y estados de tu plantilla (D5).
-- cambios.antes es contra lo que se cuentan los cambios ahora.
create or replace function public.fantasy_mia(p_temporada integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid()); v_jornada integer; v_pl public.fantasy_plantillas; v_previa public.fantasy_plantillas;
  v_actual public.fantasy_plantillas; v_numero smallint; v_libres timestamptz;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  v_jornada := coalesce(public.fantasy_jornada_abierta(p_temporada), public.fantasy_jornada_en_curso(p_temporada));
  select numero into v_numero from public.jornadas where id = v_jornada;
  v_pl := public.fantasy_plantilla_en(v_yo, v_jornada);
  select fp.* into v_previa from public.fantasy_plantillas fp join public.jornadas j on j.id = fp.jornada_id
  where fp.usuario_id = v_yo and fp.temporada_id = p_temporada and j.numero < v_numero order by j.numero desc limit 1;
  select * into v_actual from public.fantasy_plantillas where usuario_id = v_yo and jornada_id = v_jornada;
  v_libres := public.fantasy_libres_hasta(v_jornada);
  return jsonb_build_object(
    'activo', public.funcion_activa('fantasy'),
    'jornada', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo,
                                          'abierta', public.fantasy_jornada_abierta(p_temporada) is not null)
                from public.jornadas j where j.id = v_jornada),
    'presupuesto', public.fantasy_presupuesto_de(v_yo, p_temporada),
    'presupuesto_tope', public.fantasy_regla('presupuesto_tope'),
    'cambio_coin', public.fantasy_regla('cambio_coin'),
    'tope', public.fantasy_tope(v_jornada),
    'umbral', public.fantasy_umbral(v_jornada),
    'libres_hasta', v_libres,
    'cambios', jsonb_build_object(
      'primera', v_previa.usuario_id is null,
      'hechos', coalesce(v_actual.cambios, 0),
      'pagados', coalesce(v_actual.cambios_coin, 0),
      'gratis', public.fantasy_regla('cambios_gratis'), 'coin', public.fantasy_regla('cambios_coin'),
      'antes', case when v_actual.base is not null and v_libres is null then to_jsonb(v_actual.base)
                    when v_previa.usuario_id is null then null else to_jsonb(v_previa.titulares || v_previa.banca) end),
    'plantilla', case when v_pl.usuario_id is null then null else jsonb_build_object(
      'titulares', to_jsonb(v_pl.titulares), 'banca', to_jsonb(v_pl.banca), 'capitan', v_pl.capitan, 'vice', v_pl.vice,
      'cerrados', (select coalesce(jsonb_agg(x), '[]'::jsonb) from unnest(v_pl.titulares || v_pl.banca) x where public.fantasy_cerrado(x, v_jornada)),
      'estados', (select coalesce(jsonb_object_agg(x::text, s), '{}'::jsonb)
                  from unnest(v_pl.titulares || v_pl.banca) x
                  cross join lateral (select public.fantasy_estado_equipo(public.fantasy_equipo(x, p_temporada), v_jornada) as s) z
                  where z.s is not null)) end,
    'vivo', (select jsonb_build_object('puntos', fj.puntos, 'once', to_jsonb(fj.once), 'entraron', fj.entraron, 'capitan_dobla', fj.capitan_dobla,
                                       'retos', fj.retos, 'cerrada', fj.cerrada)
             from public.fantasy_jornadas fj where fj.usuario_id = v_yo and fj.jornada_id = v_jornada),
    'total', coalesce((select sum(puntos) from public.fantasy_jornadas where usuario_id = v_yo and temporada_id = p_temporada), 0));
end;
$$;

-- El mercado: cada jugador con su precio, su equipo DE LA EDICIÓN, sus puntos, si ya cerró y su
-- estado en la ronda ('fuera', 'descansa' o null).
create or replace function public.fantasy_mercado(p_temporada integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with jor as (select coalesce(public.fantasy_jornada_abierta(p_temporada), public.fantasy_jornada_en_curso(p_temporada)) as id),
  base as (
    select j.*, fp.precio, coalesce(fp.equipo_id, j.equipo_id) as eq
    from public.fantasy_precios fp join public.fantasy_jugadores j on j.id = fp.jugador_id and j.activo
    where fp.temporada_id = p_temporada and (select auth.uid()) is not null
  ),
  est as (select x.eq, public.fantasy_estado_equipo(x.eq, (select id from jor)) as estado from (select distinct eq from base) x)
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id, 'nombre', b.nombre_corto, 'posicion', b.posicion, 'dorsal', b.dorsal, 'precio', b.precio,
    'equipo', jsonb_build_object('id', e.id, 'abrev', e.abreviatura, 'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron),
    'puntos', coalesce((select sum(c.puntos) from public.fantasy_cifras c join public.partidos p on p.id = c.partido_id
                        join public.jornadas jj on jj.id = p.jornada_id where c.jugador_id = b.id and jj.temporada_id = p_temporada), 0),
    'cerrado', public.fantasy_cerrado(b.id, (select id from jor)),
    'estado', s.estado
  ) order by b.precio desc, b.nombre_corto), '[]'::jsonb)
  from base b
  left join public.equipos e on e.id = b.eq
  left join est s on s.eq = b.eq;
$$;

-- La Live Activity (056) con el equipo de la edición y sin «aparte» en eliminatorias.
create or replace function public.fantasy_actividad(p_usuario uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  fj public.fantasy_jornadas; v_en_juego boolean; v_liga text; v_numero integer; v_tipo text; v_pl public.fantasy_plantillas;
  v_capi bigint; v_jugando int; v_por_jugar int; v_hechos int; v_capitan jsonb; v_evento jsonb; v_sube int;
begin
  if not public.funcion_activa('fantasy') then return null; end if;

  select x.* into fj
  from public.fantasy_jornadas x
  where x.usuario_id = p_usuario
    and exists (select 1 from public.partidos p where p.jornada_id = x.jornada_id
                and (p.estatus = 'en_curso' or (p.estatus = 'final' and p.actualizado_en > now() - interval '20 minutes')))
  order by exists (select 1 from public.partidos p where p.jornada_id = x.jornada_id and p.estatus = 'en_curso') desc, x.calculada_en desc
  limit 1;
  if fj.jornada_id is null then return null; end if;

  v_en_juego := exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'en_curso');
  select l.clave, j.numero, j.tipo into v_liga, v_numero, v_tipo
  from public.jornadas j join public.temporadas t on t.id = j.temporada_id join public.ligas l on l.id = t.liga_id
  where j.id = fj.jornada_id;

  -- De tu once: jugando ahora, por jugar (su partido aún no empieza) y los que ya terminaron.
  with eq as (select x, public.fantasy_equipo(x, fj.temporada_id) as e from unnest(fj.once) x),
  estado as (
    select x,
      case when exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'en_curso' and eq.e in (p.local_id, p.visitante_id)) then 'jugando'
           when exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'programado'
                        and not (p.fuera_de_ventana and v_tipo <> 'eliminatoria') and eq.e in (p.local_id, p.visitante_id)) then 'por_jugar'
           else 'hecho' end as e
    from eq
  )
  select count(*) filter (where e = 'jugando'), count(*) filter (where e = 'por_jugar'), count(*) filter (where e = 'hecho')
    into v_jugando, v_por_jugar, v_hechos from estado;

  -- El capitán que enseña la tarjeta: el que dobla; si aún no juega nadie, el que pusiste.
  v_pl := public.fantasy_plantilla_en(p_usuario, fj.jornada_id);
  v_capi := coalesce(fj.capitan_dobla, v_pl.capitan);
  if v_capi is not null then
    select jsonb_build_object('nombre', jj.nombre_corto, 'abrev', e.abreviatura, 'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron,
             'puntos', coalesce((select sum(c.puntos) from public.fantasy_cifras c join public.partidos p on p.id = c.partido_id
                                 where c.jugador_id = jj.id and p.jornada_id = fj.jornada_id and p.estatus in ('en_curso', 'final')), 0)
                       * case when fj.capitan_dobla = jj.id then 2 else 1 end)
      into v_capitan
    from public.fantasy_jugadores jj left join public.equipos e on e.id = public.fantasy_equipo(jj.id, fj.temporada_id)
    where jj.id = v_capi;
  end if;

  -- Lo último que sumó (o restó) uno de tu once, con el doble si es el capitán que dobla.
  select jsonb_build_object('nombre', jj.nombre_corto, 'motivo', c.ultimo_motivo,
           'puntos', c.ultimo_delta * case when fj.capitan_dobla = jj.id then 2 else 1 end)
    into v_evento
  from public.fantasy_cifras c
  join public.partidos p on p.id = c.partido_id and p.jornada_id = fj.jornada_id and p.estatus in ('en_curso', 'final')
  join public.fantasy_jugadores jj on jj.id = c.jugador_id
  where c.jugador_id = any (fj.once) and c.ultimo_en is not null and c.ultimo_delta is not null
  order by c.ultimo_en desc, c.jugador_id
  limit 1;

  select coalesce(sum(monto), 0) into v_sube from public.fantasy_presupuesto
  where usuario_id = p_usuario and temporada_id = fj.temporada_id and referencia = 'jornada:' || fj.jornada_id;

  return jsonb_build_object(
    'jornada_id', fj.jornada_id, 'liga', v_liga, 'numero', v_numero, 'puntos', fj.puntos, 'en_juego', v_en_juego,
    'jugando', v_jugando, 'por_jugar', v_por_jugar, 'hechos', v_hechos,
    'capitan', v_capitan, 'evento', v_evento, 'cerrada', fj.cerrada,
    'retos', case when fj.cerrada then fj.retos end, 'sube', v_sube);
end;
$$;

-- ── Permisos ───────────────────────────────────────────────────────────────

-- Las piezas nuevas son internas: nadie las llama desde la app.
revoke execute on function public.fantasy_equipo_visto(bigint, integer), public.fantasy_equipo(bigint, integer),
  public.fantasy_precios_equipo(), public.fantasy_cuenta(integer), public.fantasy_jornada_en_curso(integer),
  public.fantasy_libres_hasta(integer), public.fantasy_ronda(integer), public.fantasy_tope(integer), public.fantasy_umbral(integer),
  public.fantasy_top8(integer), public.fantasy_estado_equipo(integer, integer)
  from public, anon, authenticated;
-- Las reescritas conservan sus permisos (create or replace no los toca); se repiten por si acaso.
revoke execute on function public.fantasy_jornada_abierta(integer), public.fantasy_cerrado(bigint, integer),
  public.fantasy_jugado(bigint, integer), public.fantasy_resultado(public.fantasy_plantillas, integer),
  public.fantasy_calcular_jornada(integer), public.fantasy_calcular_vivo(), public.fantasy_guardar_cifras(jsonb),
  public.fantasy_actividad(uuid)
  from public, anon, authenticated;
grant execute on function public.fantasy_guardar(integer, bigint[], bigint[], bigint, bigint, integer),
  public.fantasy_mia(integer), public.fantasy_mercado(integer) to authenticated;
grant execute on function public.fantasy_calcular_jornada(integer), public.fantasy_calcular_vivo(),
  public.fantasy_guardar_cifras(jsonb), public.fantasy_actividad(uuid) to service_role;
