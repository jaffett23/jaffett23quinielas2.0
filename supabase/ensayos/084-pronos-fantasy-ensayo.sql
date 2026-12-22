-- Ensayo de la 084 (Pronos juega Fantasy). Para el SQL Editor: todo se deshace al final (raise 'ENSAYO …').
-- Pega TODO el archivo y corre. El error «ENSAYO {…}» trae los resultados; todos deben decir true.
begin;
-- 084 · Pronos juega Fantasy
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 21 de diciembre de 2026 («¿Por qué Pronos no juega Fantasy?»). Paso 1 en
-- docs/etapa-6/85-pronos-fantasy-paso-1.md, D1–D10 validadas a las 17:37 CDMX; el modelo (paso 2,
-- packages/reglas/src/pronos-fantasy.ts) no llegó a la meta de D10 y Braulio eligió a las 17:58 CDMX
-- «Encender las tres así»: LaLiga, Premier y Serie A (D1).
--
-- Lo que hace:
--   1. fantasy_guardar (066) deja pasar a Pronos SOLO cuando lo llama fantasy_guardar_pronos: un
--      parche de una línea (ancla) sobre el rechazo «es_ia». Pronos pasa por TODAS las validaciones
--      de cualquiera: forma, precios, formación, porteros, tope por equipo, presupuesto, cierre por
--      jugador, gafete y cambios. Nunca paga con Coin: se llama sin precio de cambio, así que un
--      tercer cambio truena.
--   2. fantasy_presupuesto_de: Pronos se queda en el presupuesto inicial toda la edición (D2, y D11
--      del 8 de diciembre). fantasy_calcular_jornada no le asienta aumentos (parche de una línea).
--   3. fantasy_guardar_pronos(temporada, titulares, banca, capitan, vice) · solo service_role.
--   4. fantasy_pronos_pendientes() · solo service_role: las ediciones encendidas para Pronos
--      (config.fantasy.pronos = claves de liga) cuya jornada abierta no tiene todavía plantilla de
--      Pronos y a la que le faltan 24 horas o menos para su próximo partido (D5). Lo ya guardado en
--      una jornada no se toca (D5).
--   5. fantasy_pronos_datos(temporada, jornada) · solo service_role: lo que necesita el modelo, sin
--      la línea del mercado (nunca): historia de minutos y puntos por jugador, el partido de su
--      equipo en esta jornada y las dos siguientes con la probabilidad del proveedor, y quién ya
--      cerró.
--   6. config.fantasy.pronos = ["laliga","premier","serie-a"] (encender o apagar una liga es cambiar
--      esa lista).
--
-- Idempotente: los parches buscan su ancla y no cambian nada si ya se aplicaron.

do $$ begin
  if to_regprocedure('public.fantasy_guardar(integer, bigint[], bigint[], bigint, bigint, integer)') is null
     or to_regprocedure('public.pronos_id()') is null
     or to_regprocedure('public.fantasy_jornada_abierta(integer)') is null
     or to_regprocedure('public.fantasy_tope(integer)') is null then
    raise exception 'Proyecto equivocado: faltan las funciones de Fantasy y Pronos (020/055/066). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- 1. fantasy_guardar deja pasar a Pronos solo desde fantasy_guardar_pronos.
do $$
declare
  d text := pg_get_functiondef('public.fantasy_guardar(integer, bigint[], bigint[], bigint, bigint, integer)'::regprocedure);
  ancla text := 'if exists (select 1 from public.perfiles where id = v_yo and es_ia) then raise exception ''es_ia''; end if;';
  nueva text := 'if exists (select 1 from public.perfiles where id = v_yo and es_ia) and coalesce(current_setting(''jaffett23.pronos_fantasy'', true), '''') <> ''si'' then raise exception ''es_ia''; end if;';
begin
  if position(nueva in d) > 0 then
    null; -- ya aplicado
  elsif position(ancla in d) > 0 then
    execute replace(d, ancla, nueva);
  else
    raise exception 'No encontré el ancla del rechazo es_ia en fantasy_guardar: revisar a mano.';
  end if;
end $$;

-- 2. Pronos se queda en el presupuesto inicial.
create or replace function public.fantasy_presupuesto_de(p_usuario uuid, p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.perfiles where id = p_usuario and es_ia) then public.fantasy_regla('presupuesto_inicial')
    else least(public.fantasy_regla('presupuesto_tope'),
      public.fantasy_regla('presupuesto_inicial') + coalesce((select sum(monto) from public.fantasy_presupuesto
        where usuario_id = p_usuario and temporada_id = p_temporada), 0))
  end::int;
$$;

do $$
declare
  d text := pg_get_functiondef('public.fantasy_calcular_jornada(integer)'::regprocedure);
  ancla text := 'if v_sube > 0 then';
  nueva text := 'if v_sube > 0 and not exists (select 1 from public.perfiles where id = u.usuario_id and es_ia) then';
begin
  if position(nueva in d) > 0 then
    null;
  elsif position(ancla in d) > 0 then
    execute replace(d, ancla, nueva);
  else
    raise exception 'No encontré el ancla del aumento de presupuesto en fantasy_calcular_jornada: revisar a mano.';
  end if;
end $$;

-- 3. Guardar la plantilla de Pronos, con las validaciones de cualquiera.
create or replace function public.fantasy_guardar_pronos(p_temporada integer, p_titulares bigint[], p_banca bigint[],
  p_capitan bigint, p_vice bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_pronos uuid := public.pronos_id();
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_claims text := current_setting('request.jwt.claims', true);
  r jsonb;
begin
  if v_pronos is null then raise exception 'sin_pronos'; end if;
  if not exists (select 1 from public.temporadas t join public.ligas l on l.id = t.liga_id
                 where t.id = p_temporada and coalesce(public.config_fantasy_pronos(), '[]'::jsonb) ? l.clave) then
    raise exception 'pronos_apagado';
  end if;
  -- fantasy_guardar lee auth.uid(): por esta llamada, y solo dentro de esta transacción, es Pronos.
  perform set_config('request.jwt.claim.sub', v_pronos::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_pronos, 'role', 'authenticated')::text, true);
  perform set_config('jaffett23.pronos_fantasy', 'si', true);
  r := public.fantasy_guardar(p_temporada, p_titulares, p_banca, p_capitan, p_vice, null);
  perform set_config('jaffett23.pronos_fantasy', '', true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  return r;
end;
$$;

create or replace function public.config_fantasy_pronos()
returns jsonb language sql stable security definer set search_path = '' as $$
  select valor->'pronos' from public.config where clave = 'fantasy';
$$;

-- 4. Qué ediciones le toca llenar a Pronos ahora.
create or replace function public.fantasy_pronos_pendientes(p_horas integer default 24)
returns jsonb language sql stable security definer set search_path = '' as $$
  with ed as (
    select t.id as temporada, l.clave as liga, public.fantasy_jornada_abierta(t.id) as jornada
    from public.temporadas t join public.ligas l on l.id = t.liga_id
    where t.vigente and coalesce(public.config_fantasy_pronos(), '[]'::jsonb) ? l.clave
      and exists (select 1 from public.fantasy_precios fp where fp.temporada_id = t.id)
  ), prox as (
    select ed.*, j.numero,
      (select min(p.inicia_en) from public.partidos p where p.jornada_id = ed.jornada and p.estatus = 'programado' and p.inicia_en > now()) as proximo
    from ed join public.jornadas j on j.id = ed.jornada
    where ed.jornada is not null
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'temporada', x.temporada, 'liga', x.liga, 'jornada', x.jornada, 'numero', x.numero, 'proximo', x.proximo,
    'tope', public.fantasy_tope(x.jornada), 'presupuesto', public.fantasy_regla('presupuesto_inicial'),
    'anterior', (select jsonb_build_object('titulares', fp.titulares, 'banca', fp.banca, 'capitan', fp.capitan, 'vice', fp.vice)
                 from public.fantasy_plantillas fp join public.jornadas j on j.id = fp.jornada_id
                 where fp.usuario_id = public.pronos_id() and fp.temporada_id = x.temporada and j.numero < x.numero
                 order by j.numero desc limit 1)
  ) order by x.proximo), '[]'::jsonb)
  from prox x
  where x.proximo is not null and x.proximo <= now() + make_interval(hours => p_horas)
    and public.funcion_activa('fantasy')
    and not exists (select 1 from public.fantasy_plantillas fp where fp.usuario_id = public.pronos_id() and fp.jornada_id = x.jornada);
$$;

-- 5. Lo que necesita el modelo. Sin la línea del mercado: solo la probabilidad del proveedor.
create or replace function public.fantasy_pronos_datos(p_temporada integer, p_jornada integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with j as (select numero from public.jornadas where id = p_jornada and temporada_id = p_temporada),
  jug as (
    select fp.jugador_id as id, fj.posicion, fp.equipo_id as equipo, fp.precio
    from public.fantasy_precios fp join public.fantasy_jugadores fj on fj.id = fp.jugador_id and fj.activo
    where fp.temporada_id = p_temporada
  ),
  jugados as (  -- los partidos ya terminados de cada equipo en la edición, del más viejo al más nuevo
    select p.id, p.inicia_en, e.equipo
    from public.partidos p join public.jornadas jj on jj.id = p.jornada_id and jj.temporada_id = p_temporada and jj.tipo = 'regular'
    cross join lateral (values (p.local_id), (p.visitante_id)) e(equipo)
    where p.estatus = 'final'
  ),
  vienen as (  -- el partido de cada equipo en esta jornada (si no ha empezado) y en las dos siguientes
    select k.h, e.equipo, e.local,
      (d.datos->'prediccion'->>case when e.local then 'local' else 'visitante' end)::numeric / 100 as gana,
      (d.datos->'prediccion'->>'empate')::numeric / 100 as empata,
      (d.datos->'prediccion'->>case when e.local then 'visitante' else 'local' end)::numeric / 100 as pierde
    from j cross join generate_series(0, 2) k(h)
    join public.jornadas jj on jj.temporada_id = p_temporada and jj.tipo = 'regular' and jj.numero = j.numero + k.h
    join public.partidos p on p.jornada_id = jj.id and p.estatus = 'programado' and p.inicia_en > now()
    cross join lateral (values (p.local_id, true), (p.visitante_id, false)) e(equipo, local)
    left join public.partido_detalle d on d.partido_id = p.id
  )
  select jsonb_build_object(
    'candidatos', coalesce((select jsonb_agg(jsonb_build_object(
      'id', jug.id, 'posicion', jug.posicion, 'equipo', jug.equipo, 'precio', jug.precio,
      'cerrado', public.fantasy_cerrado(jug.id, p_jornada),
      'historia', coalesce((select jsonb_agg(jsonb_build_object('minutos', coalesce(c.minutos, 0), 'puntos', coalesce(c.puntos, 0)) order by x.inicia_en)
                            from jugados x left join public.fantasy_cifras c on c.partido_id = x.id and c.jugador_id = jug.id
                            where x.equipo = jug.equipo), '[]'::jsonb),
      'proximos', (select jsonb_agg((select jsonb_build_object('gana', v.gana, 'empata', v.empata, 'pierde', v.pierde, 'local', v.local)
                                     from vienen v where v.equipo = jug.equipo and v.h = k.h limit 1) order by k.h)
                   from generate_series(0, 2) k(h))
    )) from jug), '[]'::jsonb)
  );
$$;

revoke execute on function public.fantasy_guardar_pronos(integer, bigint[], bigint[], bigint, bigint),
  public.config_fantasy_pronos(), public.fantasy_pronos_pendientes(integer), public.fantasy_pronos_datos(integer, integer)
  from public, anon, authenticated;
grant execute on function public.fantasy_guardar_pronos(integer, bigint[], bigint[], bigint, bigint),
  public.fantasy_pronos_pendientes(integer), public.fantasy_pronos_datos(integer, integer) to service_role;

-- 6. Encendido en LaLiga, Premier y Serie A (D1).
update public.config set valor = valor || jsonb_build_object('pronos', '["laliga","premier","serie-a"]'::jsonb)
where clave = 'fantasy' and not (valor ? 'pronos');

do $$
declare
  r jsonb := '{}'::jsonb;
  v_pronos uuid := public.pronos_id();
  v_temp integer := (select t.id from public.temporadas t join public.ligas l on l.id = t.liga_id where l.clave = 'premier' and t.vigente);
  v_jor integer := public.fantasy_jornada_abierta(v_temp);
  v_pend jsonb; v_datos jsonb; v_once bigint[] := '{}'; v_banca bigint[] := '{}'; v_eq integer[] := '{}';
  v_pos text; v_n integer; v_id bigint; v_e integer; v_err text; v_guardo jsonb;
begin
  r := r || jsonb_build_object('01_parche_guardar', position('jaffett23.pronos_fantasy' in pg_get_functiondef('public.fantasy_guardar(integer, bigint[], bigint[], bigint, bigint, integer)'::regprocedure)) > 0);
  r := r || jsonb_build_object('02_parche_calcular', position('and not exists (select 1 from public.perfiles where id = u.usuario_id and es_ia)' in pg_get_functiondef('public.fantasy_calcular_jornada(integer)'::regprocedure)) > 0);
  r := r || jsonb_build_object('03_permisos',
    not has_function_privilege('authenticated', 'public.fantasy_guardar_pronos(integer, bigint[], bigint[], bigint, bigint)', 'execute')
    and not has_function_privilege('anon', 'public.fantasy_guardar_pronos(integer, bigint[], bigint[], bigint, bigint)', 'execute')
    and not has_function_privilege('authenticated', 'public.fantasy_pronos_datos(integer, integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.fantasy_pronos_pendientes(integer)', 'execute')
    and has_function_privilege('service_role', 'public.fantasy_guardar_pronos(integer, bigint[], bigint[], bigint, bigint)', 'execute'));
  r := r || jsonb_build_object('04_config', (select valor->'pronos' from public.config where clave = 'fantasy') = '["laliga","premier","serie-a"]'::jsonb);
  r := r || jsonb_build_object('05_presupuesto_pronos_150', public.fantasy_presupuesto_de(v_pronos, v_temp) = 150);
  r := r || jsonb_build_object('06_presupuesto_personas_igual', not exists (
    select 1 from public.fantasy_plantillas fp join public.perfiles p on p.id = fp.usuario_id and not p.es_ia
    where public.fantasy_presupuesto_de(fp.usuario_id, fp.temporada_id) <> least(200, 150 + coalesce((select sum(monto) from public.fantasy_presupuesto x where x.usuario_id = fp.usuario_id and x.temporada_id = fp.temporada_id), 0))));
  v_pend := public.fantasy_pronos_pendientes(24 * 365);
  r := r || jsonb_build_object('07_pendientes_solo_tres_ligas', jsonb_array_length(v_pend) >= 1
    and not exists (select 1 from jsonb_array_elements(v_pend) x where x->>'liga' not in ('laliga', 'premier', 'serie-a')));
  v_datos := public.fantasy_pronos_datos(v_temp, v_jor);
  r := r || jsonb_build_object('08_datos', jsonb_array_length(v_datos->'candidatos') > 400,
    '08_datos_sin_linea', not exists (select 1 from jsonb_array_elements(v_datos->'candidatos') c, jsonb_array_elements(c->'proximos') p
                                     where p <> 'null'::jsonb and exists (select 1 from jsonb_object_keys(p) k where k not in ('gana', 'empata', 'pierde', 'local'))));
  -- Una plantilla válida a mano: los más baratos que no han cerrado, cada uno de un equipo distinto.
  foreach v_pos in array array['POR','DEF','DEF','DEF','DEF','MED','MED','MED','MED','DEL','DEL','POR','DEF','MED'] loop
    select (c->>'id')::bigint, (c->>'equipo')::int into v_id, v_e
    from jsonb_array_elements(v_datos->'candidatos') c
    where c->>'posicion' = v_pos and not (c->>'cerrado')::boolean and not (c->>'equipo')::int = any (v_eq)
    order by (c->>'precio')::numeric, (c->>'id')::bigint limit 1;
    v_eq := v_eq || v_e;
    if cardinality(v_once) < 11 then v_once := v_once || v_id; else v_banca := v_banca || v_id; end if;
  end loop;
  -- Si Pronos ya guardó en esta jornada (no debería), se aparta para el ensayo.
  delete from public.fantasy_plantillas where usuario_id = v_pronos and jornada_id = v_jor;
  v_guardo := public.fantasy_guardar_pronos(v_temp, v_once, v_banca, v_once[1], v_once[2]);
  r := r || jsonb_build_object('09_guarda', exists (select 1 from public.fantasy_plantillas where usuario_id = v_pronos and jornada_id = v_jor and titulares = v_once));
  r := r || jsonb_build_object('10_sin_rastro', coalesce(current_setting('jaffett23.pronos_fantasy', true), '') = '' and auth.uid() is null);
  r := r || jsonb_build_object('11_ya_no_pendiente', not exists (select 1 from jsonb_array_elements(public.fantasy_pronos_pendientes(24 * 365)) x where (x->>'temporada')::int = v_temp));
  -- Como Pronos pero sin pasar por fantasy_guardar_pronos: sigue rechazado.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_pronos)::text, true);
  perform set_config('request.jwt.claim.sub', v_pronos::text, true);
  begin
    perform public.fantasy_guardar(v_temp, v_once, v_banca, v_once[1], v_once[2], null);
    v_err := 'paso';
  exception when others then v_err := sqlerrm; end;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  r := r || jsonb_build_object('12_directo_es_ia', v_err = 'es_ia');
  -- Una liga apagada.
  begin
    perform public.fantasy_guardar_pronos((select t.id from public.temporadas t join public.ligas l on l.id = t.liga_id where l.clave = 'liga-mx' order by t.id desc limit 1), v_once, v_banca, v_once[1], v_once[2]);
    v_err := 'paso';
  exception when others then v_err := sqlerrm; end;
  r := r || jsonb_build_object('13_liga_apagada', v_err = 'pronos_apagado');
  raise exception 'ENSAYO %', r;
end $$;
