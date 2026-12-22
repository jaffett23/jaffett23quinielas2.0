-- 086 · Tus jornadas pasadas de Fantasy (La cancha recuerda)
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 22 de diciembre de 2026 (13:08 CDMX): ver su selección de las semanas pasadas y
-- cuántos puntos hizo cada jugador. Elegida la variante A · La cancha recuerda del artefacto 88 el mismo
-- día, con D2–D9 validadas y D7 = «esconder la J16» (docs/etapa-6/decisiones.md §20).
--
-- 1. fantasy_jornadas.oculta: una jornada ajustada a mano no sale en el historial (D7). Nace marcada la
--    J16 de LaLiga que se igualó el 19 de diciembre (ajuste_admin «igualdad_benjamin:jornada:75»). Un
--    ajuste futuro que anule una jornada la marca igual. El cálculo (055/066) no la toca: su upsert
--    nombra sus columnas y no reescribe una jornada cerrada.
-- 2. fantasy_mis_jornadas(p_temporada) · authenticated, solo lectura, SOLO de quien pregunta (D8):
--    las jornadas cerradas y no ocultas de esa edición, de la primera a la última, cada una con:
--      · el once que contó (fantasy_jornadas.once, con quien entró de la banca) y la banca, que es el
--        resto de la plantilla con la que se jugó (fantasy_plantilla_en) (D4);
--      · entraron [{sale, entra}], el capitán y el vice que se eligieron y quién dobló (D5);
--      · por jugador, sus puntos SIN doblar y sus minutos de esa jornada (la app dobla al de la «C»,
--        como el total) (D3); en ida y vuelta, la suma de los dos partidos (D9);
--      · los cuatro retos como se pagaron y lo que subió el presupuesto por esa jornada (D6).
--    Y una sola lista de jugadores (nombre corto, como en el mercado; posición y la prenda de su equipo en la edición).
--    El recibo de cada partido lo lee la app de fantasy_cifras, que ya es pública (055).
--
-- Idempotente. Solo agrega una columna y una función de lectura.

do $$ begin
  if to_regprocedure('public.fantasy_jugado(bigint, integer)') is null
     or to_regprocedure('public.fantasy_plantilla_en(uuid, integer)') is null
     or to_regprocedure('public.fantasy_equipo(bigint, integer)') is null
     or to_regclass('public.fantasy_presupuesto') is null then
    raise exception 'Proyecto equivocado: faltan las tablas y funciones de Fantasy (055/066). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. La jornada oculta ─────────────────────────────────────────────────────
alter table public.fantasy_jornadas add column if not exists oculta boolean not null default false;

update public.fantasy_jornadas fj set oculta = true
from public.fantasy_presupuesto fp
where fp.usuario_id = fj.usuario_id and fp.temporada_id = fj.temporada_id
  and fp.motivo = 'ajuste_admin' and fp.referencia = 'igualdad_benjamin:jornada:' || fj.jornada_id
  and not fj.oculta;

-- ── 2. fantasy_mis_jornadas ──────────────────────────────────────────────────
create or replace function public.fantasy_mis_jornadas(p_temporada integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_jornadas jsonb := '[]';
  v_ids bigint[] := '{}';
  r record;
  v_pl public.fantasy_plantillas;
  v_once bigint[]; v_banca bigint[];
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('fantasy') then raise exception 'fantasy_apagado'; end if;

  for r in
    select fj.*, j.numero, j.nombre, j.tipo
    from public.fantasy_jornadas fj join public.jornadas j on j.id = fj.jornada_id
    where fj.usuario_id = v_yo and fj.temporada_id = p_temporada and fj.cerrada and not fj.oculta
    order by j.numero
  loop
    v_pl := public.fantasy_plantilla_en(v_yo, r.jornada_id);
    continue when v_pl.usuario_id is null;
    v_once := case when cardinality(r.once) = 11 then r.once else v_pl.titulares end;
    v_banca := array(select x from unnest(v_pl.titulares || v_pl.banca) with ordinality u(x, o)
                     where not x = any (v_once) order by o);
    v_ids := v_ids || v_once || v_banca;
    v_jornadas := v_jornadas || jsonb_build_object(
      'id', r.jornada_id, 'numero', r.numero, 'nombre', r.nombre, 'tipo', r.tipo,
      'puntos', r.puntos, 'retos', r.retos, 'entraron', r.entraron,
      'once', to_jsonb(v_once), 'banca', to_jsonb(v_banca),
      'capitan', v_pl.capitan, 'vice', v_pl.vice, 'capitan_dobla', r.capitan_dobla,
      'sube', coalesce((select sum(fp.monto) from public.fantasy_presupuesto fp
                        where fp.usuario_id = v_yo and fp.temporada_id = p_temporada
                          and (fp.referencia = 'jornada:' || r.jornada_id or fp.referencia like '%:jornada:' || r.jornada_id)), 0),
      'fichas', (select jsonb_object_agg(x::text, jsonb_build_object('puntos', (g->>'puntos')::int, 'minutos', (g->>'minutos')::int))
                 from unnest(v_once || v_banca) x, lateral (select public.fantasy_jugado(x, r.jornada_id) as g) s));
  end loop;

  return jsonb_build_object(
    'jornadas', v_jornadas,
    'jugadores', coalesce((
      select jsonb_agg(jsonb_build_object('id', j.id, 'nombre', j.nombre_corto, 'posicion', j.posicion,
               'equipo', jsonb_build_object('id', e.id, 'abrev', e.abreviatura, 'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron)))
      from public.fantasy_jugadores j
      left join public.equipos e on e.id = public.fantasy_equipo(j.id, p_temporada)
      where j.id = any (v_ids)), '[]'::jsonb));
end;
$$;

revoke all on function public.fantasy_mis_jornadas(integer) from public, anon;
grant execute on function public.fantasy_mis_jornadas(integer) to authenticated, service_role;
