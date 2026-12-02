-- 033 · Horas con segunda fuente, adelantados y aplazados
-- Decidido por Braulio el 2 de diciembre de 2026:
--   · A1: un partido que se juega lejos de su jornada (LaLiga adelantó dos de la Jornada 23 al
--     2 de diciembre) se queda en su jornada oficial y ahí cuentan sus puntos, pero ya no la
--     vuelve «en curso»: va aparte en el Inicio, con su cierre, y lleva «Adelantado» o «Aplazado».
--     «Lejos» es a más de 4 días de la mediana de su jornada (`partidos.fuera_de_ventana`).
--   · La Liguilla del sábado venía mal de API-Sports (las dos vueltas a las 15:00; ESPN dice
--     sábado 21:00 y domingo 20:07). La ingesta coteja con ESPN los próximos 14 días y, si no
--     coinciden, toma la de ESPN, la fija y lo anota en Salud. Si después API-Sports cambia la
--     hora que mandaba, vuelve a mandar él. El panel también puede corregir una hora a mano.

do $$ begin
  if to_regprocedure('public.ingesta_liga(jsonb)') is null or to_regprocedure('public.jornada_en_curso(integer)') is null or to_regprocedure('public.admin_ok()') is null then
    raise exception 'Proyecto equivocado: faltan ingesta_liga (009), jornada_en_curso o admin_ok (024). Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.partidos add column if not exists fuera_de_ventana boolean not null default false;
alter table public.partidos add column if not exists hora_fijada boolean not null default false;
alter table public.partidos add column if not exists hora_fuente text;
alter table public.partidos add column if not exists hora_proveedor timestamptz;
update public.partidos set hora_proveedor = inicia_en where hora_proveedor is null and not hora_fijada;

create table if not exists public.horas_corregidas (
  id bigint generated always as identity primary key,
  partido_id bigint not null references public.partidos on delete cascade,
  antes timestamptz not null,
  despues timestamptz not null,
  fuente text not null check (fuente in ('espn', 'panel')),
  por uuid references public.perfiles on delete set null,
  creado_en timestamptz not null default now()
);
create index if not exists horas_corregidas_recientes on public.horas_corregidas (creado_en desc);
alter table public.horas_corregidas enable row level security;

-- ── Lejos de su jornada ─────────────────────────────────────────────────────
create or replace function public.marcar_ventanas(p_liga smallint)
returns void language sql security definer set search_path = '' as $$
  update public.partidos p set fuera_de_ventana = x.fuera
  from (select q.id, coalesce(abs(extract(epoch from q.inicia_en - m.mediana)) > 4 * 86400, false) as fuera
        from public.partidos q
        cross join lateral (select percentile_disc(0.5) within group (order by z.inicia_en) as mediana
                            from public.partidos z where z.jornada_id = q.jornada_id and z.estatus <> 'cancelado') m
        where q.liga_id = p_liga) x
  where p.id = x.id and p.fuera_de_ventana is distinct from x.fuera;
$$;

-- 'adelantado', 'aplazado' o null.
create or replace function public.fuera_de_jornada(p_partido bigint)
returns text language sql stable security definer set search_path = '' as $$
  select case when not p.fuera_de_ventana then null
              when p.inicia_en < (select min(z.inicia_en) from public.partidos z where z.jornada_id = p.jornada_id and not z.fuera_de_ventana) then 'adelantado'
              else 'aplazado' end
  from public.partidos p where p.id = p_partido;
$$;

-- ── La segunda fuente ───────────────────────────────────────────────────────
-- Lo que la ingesta coteja: los partidos por jugar de una liga en los próximos días.
create or replace function public.partidos_para_cotejar(p_liga text, p_dias integer default 14)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'inicia_en', p.inicia_en, 'fijada', p.hora_fijada, 'fuente', p.hora_fuente,
      'local', jsonb_build_array(el.nombre, el.nombre_corto), 'visitante', jsonb_build_array(ev.nombre, ev.nombre_corto)) order by p.inicia_en), '[]'::jsonb)
  from public.partidos p join public.ligas l on l.id = p.liga_id and l.clave = p_liga
  join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
  where p.estatus = 'programado' and p.inicia_en > now() and p.inicia_en < now() + make_interval(days => least(greatest(p_dias, 1), 31));
$$;

-- Aplica las horas de la segunda fuente: [{partido, inicia_en}]. Nunca pisa una hora puesta a
-- mano ni un partido que ya empezó, e ignora diferencias de menos de 10 minutos.
create or replace function public.horas_segunda_fuente(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare v jsonb; f public.partidos%rowtype; v_nueva timestamptz; n integer := 0; v_ligas smallint[] := '{}';
begin
  for v in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    select * into f from public.partidos where id = (v->>'partido')::bigint for update;
    if not found or f.estatus <> 'programado' or f.inicia_en <= now() or f.hora_fuente = 'panel' then continue; end if;
    v_nueva := (v->>'inicia_en')::timestamptz;
    if v_nueva is null or abs(extract(epoch from v_nueva - f.inicia_en)) < 600 then continue; end if;
    update public.partidos set inicia_en = v_nueva, hora_fijada = true, hora_fuente = 'espn', actualizado_en = now() where id = f.id;
    insert into public.horas_corregidas (partido_id, antes, despues, fuente) values (f.id, f.inicia_en, v_nueva, 'espn');
    v_ligas := v_ligas || f.liga_id; n := n + 1;
  end loop;
  perform public.marcar_ventanas(x) from unnest(v_ligas) x group by x;
  return n;
end;
$$;

-- ── El panel ────────────────────────────────────────────────────────────────
create or replace function public.admin_corregir_hora(p_partido bigint, p_hora timestamptz, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); f public.partidos%rowtype;
begin
  select * into f from public.partidos where id = p_partido for update;
  if not found then raise exception 'partido_no_encontrado'; end if;
  if f.estatus <> 'programado' then raise exception 'ya_empezo'; end if;
  if p_hora is null or p_hora < now() - interval '1 day' then raise exception 'hora_invalida'; end if;
  update public.partidos set inicia_en = p_hora, hora_fijada = true, hora_fuente = 'panel', actualizado_en = now() where id = p_partido;
  insert into public.horas_corregidas (partido_id, antes, despues, fuente, por) values (p_partido, f.inicia_en, p_hora, 'panel', v_yo);
  perform public.marcar_ventanas(f.liga_id);
  perform public.admin_anotar(v_yo, 'hora_corregida', v_motivo, jsonb_build_object('partido', p_partido, 'antes', f.inicia_en, 'despues', p_hora));
end;
$$;

create or replace function public.admin_soltar_hora(p_partido bigint, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); f public.partidos%rowtype;
begin
  select * into f from public.partidos where id = p_partido for update;
  if not found then raise exception 'partido_no_encontrado'; end if;
  if not f.hora_fijada then raise exception 'no_fijada'; end if;
  update public.partidos set inicia_en = coalesce(hora_proveedor, inicia_en), hora_fijada = false, hora_fuente = null, actualizado_en = now() where id = p_partido;
  perform public.marcar_ventanas(f.liga_id);
  perform public.admin_anotar(v_yo, 'hora_soltada', v_motivo, jsonb_build_object('partido', p_partido, 'fijada', f.inicia_en, 'proveedor', f.hora_proveedor));
end;
$$;

CREATE OR REPLACE FUNCTION public.ingesta_liga(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_liga public.ligas%rowtype;
  v_prov text := coalesce(p->>'proveedor', 'api-sports');
  v_id bigint;
  v_temp jsonb; v_jor jsonb; v_eq jsonb; v_par jsonb;
  v_temporadas jsonb := '{}';
  v_jornadas jsonb := '{}';
  v_equipos jsonb := '{}';
  v_previo public.partidos%rowtype;
  v_local integer; v_visitante integer; v_penales integer; v_jornada integer;
  n_partidos integer := 0; n_cambios integer := 0;
begin
  select * into v_liga from public.ligas where clave = p->>'liga';
  if not found then raise exception 'liga_desconocida %', p->>'liga'; end if;

  for v_temp in select * from jsonb_array_elements(p->'temporadas') loop
    select id_interno into v_id from public.ids_proveedor
      where entidad = 'temporada' and proveedor = v_prov and id_externo = v_liga.clave || ':' || (v_temp->>'clave');
    if v_id is null then
      select id into v_id from public.temporadas where liga_id = v_liga.id and nombre = v_temp->>'nombre';
    end if;
    if v_id is null then
      insert into public.temporadas (liga_id, nombre) values (v_liga.id, v_temp->>'nombre') returning id into v_id;
    end if;
    update public.temporadas set nombre = v_temp->>'nombre', inicia = (v_temp->>'inicia')::date, termina = (v_temp->>'termina')::date where id = v_id;
    insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo)
      values ('temporada', v_id, v_prov, v_liga.clave || ':' || (v_temp->>'clave')) on conflict do nothing;
    v_temporadas := v_temporadas || jsonb_build_object(v_temp->>'clave', v_id);
  end loop;
  if exists (select 1 from jsonb_array_elements(p->'temporadas') t where (t->>'vigente')::boolean) then
    update public.temporadas set vigente = false where liga_id = v_liga.id and vigente;
    update public.temporadas set vigente = true
      where id = (select (v_temporadas->>(t->>'clave'))::integer from jsonb_array_elements(p->'temporadas') t where (t->>'vigente')::boolean limit 1);
  end if;

  -- Antes, los restos de corridas pasadas (031b): una jornada que el proveedor dejó de mandar
  -- se quedó con su número negativo y chocaría con el de otra. Si está vacía y nada la usa,
  -- se borra; si no, se aparta más lejos, fuera del rango de esta corrida.
  delete from public.ids_proveedor i using public.jornadas j
    where i.entidad = 'jornada' and i.id_interno = j.id and j.numero < 0
      and j.temporada_id in (select (value)::integer from jsonb_each_text(v_temporadas)) and public.jornada_sin_uso(j.id);
  delete from public.jornadas j
    where j.numero < 0 and j.temporada_id in (select (value)::integer from jsonb_each_text(v_temporadas)) and public.jornada_sin_uso(j.id);
  update public.jornadas set numero = numero - 10000
    where temporada_id in (select (value)::integer from jsonb_each_text(v_temporadas)) and numero < 0 and numero > -10000;
  update public.jornadas set numero = -numero - 1000
    where temporada_id in (select (value)::integer from jsonb_each_text(v_temporadas)) and numero > 0;
  for v_jor in select * from jsonb_array_elements(p->'jornadas') loop
    v_id := null;
    select id_interno into v_id from public.ids_proveedor
      where entidad = 'jornada' and proveedor = v_prov and id_externo = v_liga.clave || ':' || (v_jor->>'temporada') || ':' || (v_jor->>'clave');
    if v_id is null then
      insert into public.jornadas (temporada_id, numero, nombre, tipo, cuenta_para_tabla)
      values ((v_temporadas->>(v_jor->>'temporada'))::integer, (v_jor->>'numero')::smallint, v_jor->>'nombre',
              (v_jor->>'tipo')::public.tipo_jornada, (v_jor->>'cuenta_para_tabla')::boolean)
      returning id into v_id;
      insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo)
        values ('jornada', v_id, v_prov, v_liga.clave || ':' || (v_jor->>'temporada') || ':' || (v_jor->>'clave'));
    else
      update public.jornadas set numero = (v_jor->>'numero')::smallint, nombre = v_jor->>'nombre',
        tipo = (v_jor->>'tipo')::public.tipo_jornada, cuenta_para_tabla = (v_jor->>'cuenta_para_tabla')::boolean
      where id = v_id;
    end if;
    v_jornadas := v_jornadas || jsonb_build_object((v_jor->>'temporada') || ':' || (v_jor->>'clave'), v_id);
  end loop;

  for v_eq in select * from jsonb_array_elements(p->'equipos') loop
    v_id := null;
    select id_interno into v_id from public.ids_proveedor
      where entidad = 'equipo' and proveedor = v_prov and id_externo = v_liga.clave || ':' || (v_eq->>'id');
    if v_id is null then
      insert into public.equipos (liga_id, nombre, nombre_corto, abreviatura, color_primario, color_secundario, division)
      values (v_liga.id, v_eq->>'nombre', v_eq->>'corto', v_eq->>'abrev', v_eq->>'c1', v_eq->>'c2', v_eq->>'division')
      returning id into v_id;
      insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo)
        values ('equipo', v_id, v_prov, v_liga.clave || ':' || (v_eq->>'id'));
    else
      update public.equipos set nombre = v_eq->>'nombre', nombre_corto = v_eq->>'corto', abreviatura = v_eq->>'abrev',
        color_primario = coalesce(v_eq->>'c1', color_primario), color_secundario = coalesce(v_eq->>'c2', color_secundario),
        division = coalesce(v_eq->>'division', division)
      where id = v_id;
    end if;
    v_equipos := v_equipos || jsonb_build_object(v_eq->>'id', v_id);
  end loop;

  for v_par in select * from jsonb_array_elements(p->'partidos') loop
    v_local := (v_equipos->>(v_par->>'local'))::integer;
    v_visitante := (v_equipos->>(v_par->>'visitante'))::integer;
    v_jornada := (v_jornadas->>((v_par->>'temporada') || ':' || (v_par->>'jornada')))::integer;
    if v_local is null or v_visitante is null or v_jornada is null then continue; end if;
    v_penales := case v_par->>'penales' when 'local' then v_local when 'visitante' then v_visitante end;
    n_partidos := n_partidos + 1;

    v_id := null;
    select id_interno into v_id from public.ids_proveedor
      where entidad = 'partido' and proveedor = v_prov and id_externo = v_par->>'id';
    if v_id is null then
      insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en, estatus, goles_local, goles_visitante,
                                   ganador_penales_id, minuto, estadio, ciudad, hora_proveedor)
      values (v_jornada, v_liga.id, v_local, v_visitante, (v_par->>'inicia_en')::timestamptz, (v_par->>'estatus')::public.estatus_partido,
              (v_par->>'goles_local')::smallint, (v_par->>'goles_visitante')::smallint, v_penales, v_par->>'minuto', v_par->>'estadio', v_par->>'ciudad', (v_par->>'inicia_en')::timestamptz)
      returning id into v_id;
      insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo) values ('partido', v_id, v_prov, v_par->>'id');
      n_cambios := n_cambios + 1;
    else
      select * into v_previo from public.partidos where id = v_id;
      if v_previo.estatus is distinct from (v_par->>'estatus')::public.estatus_partido
         or v_previo.goles_local is distinct from (v_par->>'goles_local')::smallint
         or v_previo.goles_visitante is distinct from (v_par->>'goles_visitante')::smallint
         or v_previo.ganador_penales_id is distinct from v_penales
         or v_previo.hora_proveedor is distinct from (v_par->>'inicia_en')::timestamptz
         or (not v_previo.hora_fijada and v_previo.inicia_en is distinct from (v_par->>'inicia_en')::timestamptz)
         or v_previo.minuto is distinct from v_par->>'minuto'
         or (not v_previo.jornada_fijada and v_previo.jornada_id is distinct from v_jornada) then
        update public.partidos set
          jornada_id = case when jornada_fijada then jornada_id else v_jornada end,
          local_id = v_local, visitante_id = v_visitante,
          -- Una hora fijada (por la segunda fuente o a mano) se queda mientras el proveedor siga
          -- mandando la misma de cuando se fijó; si la cambia, el proveedor vuelve a mandar (033).
          inicia_en = case when hora_fijada and hora_proveedor is not distinct from (v_par->>'inicia_en')::timestamptz then inicia_en else (v_par->>'inicia_en')::timestamptz end,
          hora_fuente = case when hora_fijada and hora_proveedor is not distinct from (v_par->>'inicia_en')::timestamptz then hora_fuente end,
          hora_fijada = hora_fijada and hora_proveedor is not distinct from (v_par->>'inicia_en')::timestamptz,
          hora_proveedor = (v_par->>'inicia_en')::timestamptz,
          estatus = case when marcador_fijado then estatus else (v_par->>'estatus')::public.estatus_partido end,
          goles_local = case when marcador_fijado then goles_local else (v_par->>'goles_local')::smallint end, goles_visitante = case when marcador_fijado then goles_visitante else (v_par->>'goles_visitante')::smallint end,
          ganador_penales_id = case when marcador_fijado then ganador_penales_id else v_penales end, minuto = case when marcador_fijado then minuto else v_par->>'minuto' end,
          estadio = coalesce(v_par->>'estadio', estadio), ciudad = coalesce(v_par->>'ciudad', ciudad),
          calificado_en = case
            when marcador_fijado then calificado_en
            when estatus is distinct from (v_par->>'estatus')::public.estatus_partido
              or goles_local is distinct from (v_par->>'goles_local')::smallint
              or goles_visitante is distinct from (v_par->>'goles_visitante')::smallint
              or ganador_penales_id is distinct from v_penales then null
            else calificado_en end,
          actualizado_en = now()
        where id = v_id;
        n_cambios := n_cambios + 1;
      end if;
    end if;
  end loop;

  -- Qué partidos quedaron lejos de su jornada: adelantados y aplazados (033).
  perform public.marcar_ventanas(v_liga.id);

  update public.jornadas j set abre_en = x.primero, cierra_en = x.ultimo
  from (select jornada_id, min(inicia_en) primero, max(inicia_en) ultimo from public.partidos where liga_id = v_liga.id and not fuera_de_ventana group by jornada_id) x
  where j.id = x.jornada_id;

  return jsonb_build_object('liga', v_liga.clave, 'temporadas', (select count(*)::int from jsonb_object_keys(v_temporadas)), 'jornadas', (select count(*)::int from jsonb_object_keys(v_jornadas)),
                            'equipos', (select count(*)::int from jsonb_object_keys(v_equipos)), 'partidos', n_partidos, 'cambios', n_cambios);
end;
$function$;

CREATE OR REPLACE FUNCTION public.jornada_en_curso(p_temporada integer)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(
    (select p.jornada_id from public.partidos p
       join public.jornadas j on j.id = p.jornada_id
      where j.temporada_id = p_temporada and p.estatus in ('programado', 'en_curso', 'pospuesto')
        -- Un adelantado o un aplazado no hace «en curso» a su jornada (033).
        and not p.fuera_de_ventana
      order by p.inicia_en limit 1),
    (select j.id from public.jornadas j where j.temporada_id = p_temporada order by j.numero desc limit 1)
  );
$function$;

CREATE OR REPLACE FUNCTION public.incidencias()
 RETURNS TABLE(clave text, tipo text, titulo text, detalle text, liga text, partido_id bigint, desde timestamp with time zone, correo boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with ligas as (select l.id, l.clave, l.nombre from public.ligas l where l.activa),
  -- Una liga con partidos en juego y sin corrida buena en 30 minutos.
  sin_ingesta as (
    select 'sin_ingesta:' || l.clave as clave, 'sin_ingesta' as tipo, l.nombre || ' sin ingesta buena en 30 min' as titulo,
           coalesce('Última corrida buena: ' || to_char((select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null) at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), 'Nunca ha corrido bien') as detalle,
           l.clave as liga, null::bigint as partido_id,
           coalesce((select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null), now()) as desde, true as correo
    from ligas l
    where exists (select 1 from public.partidos p where p.liga_id = l.id and (p.estatus = 'en_curso' or (p.estatus = 'programado' and p.inicia_en between now() - interval '3 hours' and now())))
      and not exists (select 1 from public.ingesta_corridas c where c.liga_id = l.id and c.error is null and c.empezo_en > now() - interval '30 minutes')
  ),
  -- Las tres últimas corridas de una liga fallaron.
  error_repetido as (
    select 'error:' || l.clave, 'error_repetido', l.nombre || ': las últimas 3 corridas fallaron', left(u.error, 300), l.clave, null::bigint, u.primera, false
    from ligas l
    join lateral (select min(x.empezo_en) as primera, (array_agg(x.error order by x.empezo_en desc))[1] as error, bool_and(x.error is not null) as todas, count(*) as n
                  from (select * from public.ingesta_corridas c where c.liga_id = l.id order by c.empezo_en desc limit 3) x) u on u.n = 3 and u.todas
  ),
  -- El cupo de hoy arriba del 85 %.
  cupo as (
    select 'cupo:' || c.api, 'cupo', 'Cupo de ' || case c.api when 'futbol' then 'futbol' else 'NFL' end || ' al ' || round(100.0 * c.usadas / nullif(c.limite, 0)) || ' %',
           c.usadas || ' de ' || c.limite || ' consultas hoy', null::text, null::bigint, c.actualizado_en, true
    from public.consumo_api c where c.dia = (now() at time zone 'utc')::date and c.limite > 0 and c.usadas >= 0.85 * c.limite
  ),
  -- Un partido que empezó hace más de 4 horas y sigue en juego.
  atorado as (
    select 'atorado:' || p.id, 'atorado', el.nombre_corto || ' – ' || ev.nombre_corto || ' sigue en juego', 'Empezó hace ' || floor(extract(epoch from now() - p.inicia_en) / 3600) || ' h', l.clave, p.id, p.inicia_en, false
    from public.partidos p join ligas l on l.id = p.liga_id
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    where p.estatus = 'en_curso' and p.inicia_en < now() - interval '4 hours'
  ),
  -- Un partido a más de 10 días del resto de su jornada: un aplazado sin fijar.
  lejano as (
    select 'lejano:' || p.id, 'lejano', el.nombre_corto || ' – ' || ev.nombre_corto || ' lejos de su jornada', j.nombre || ': ' || abs(extract(day from p.inicia_en - m.mediana))::int || ' días del resto', l.clave, p.id, p.inicia_en, false
    from public.partidos p join ligas l on l.id = p.liga_id join public.jornadas j on j.id = p.jornada_id
    join public.temporadas t on t.id = j.temporada_id and t.vigente
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    join lateral (select percentile_disc(0.5) within group (order by x.inicia_en) as mediana from public.partidos x where x.jornada_id = p.jornada_id and x.estatus <> 'cancelado') m on true
    where not p.jornada_fijada and p.estatus <> 'cancelado' and abs(extract(epoch from p.inicia_en - m.mediana)) > 10 * 86400
      and p.inicia_en > now() - interval '30 days'
  ),
  -- Pronos sin línea en un partido que empieza en 6 horas.
  sin_linea as (
    select 'sin_linea:' || x.partido_id, 'sin_linea', 'Pronos sin línea: ' || x.local || ' – ' || x.visitante, 'Empieza ' || to_char(x.inicia_en at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), null::text, x.partido_id, x.inicia_en, false
    from public.pronos_pendientes(6) x where x.mercado is null
  ),
  -- Una cuenta que en 7 días ganó más de 3 veces la mediana (027). Solo señala.
  abuso as (
    select 'abuso:' || s.usuario_id, 'abuso', s.usuario || ' ganó ' || s.ganado || ' Chispas en 7 días',
           s.veces || ' veces la mediana (' || s.mediana || ')', null::text, null::bigint, s.desde, false
    from public.senales_chispas() s
  ),
  -- Una cuenta con 3 imágenes rechazadas en 7 días (031): ya no puede subir. Solo señala.
  imagenes as (
    select 'imagenes:' || i.subida_por, 'imagenes', p.usuario || ': ' || count(*) || ' imágenes rechazadas en 7 días',
           'El filtro la frenó; no puede subir otra en 7 días', null::text, null::bigint, min(i.creado_en), false
    from public.grupo_imagenes i join public.perfiles p on p.id = i.subida_por
    where i.estado = 'rechazada' and i.creado_en > now() - interval '7 days'
    group by i.subida_por, p.usuario having count(*) >= 3
  ),
  -- Una hora que la segunda fuente o el panel corrigió en las últimas 24 h (033). Solo informa.
  horas as (
    select 'hora:' || h.id, 'hora', el.nombre_corto || ' – ' || ev.nombre_corto || ': hora corregida por ' || h.fuente,
           to_char(h.antes at time zone 'America/Mexico_City', 'DD/MM HH24:MI') || ' → ' || to_char(h.despues at time zone 'America/Mexico_City', 'DD/MM HH24:MI'),
           l.clave, p.id, h.creado_en, false
    from public.horas_corregidas h join public.partidos p on p.id = h.partido_id join public.ligas l on l.id = p.liga_id
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    where h.creado_en > now() - interval '24 hours'
  )
  select * from sin_ingesta union all select * from error_repetido union all select * from cupo
  union all select * from atorado union all select * from lejano union all select * from sin_linea union all select * from abuso union all select * from imagenes union all select * from horas;
$function$;

-- jornada_partidos y resumen_home cambian de forma: se tiran y se vuelven a crear.
drop function if exists public.jornada_partidos(integer);
drop function if exists public.resumen_home();

CREATE OR REPLACE FUNCTION public.jornada_partidos(p_jornada integer)
 RETURNS TABLE(partido_id bigint, inicia_en timestamp with time zone, estatus public.estatus_partido, goles_local smallint, goles_visitante smallint, penales text, minuto text, local text, local_nombre text, local_color1 text, local_color2 text, local_patron text, visitante text, visitante_nombre text, visitante_color1 text, visitante_color2 text, visitante_patron text, mi_local smallint, mi_visitante smallint, puntos smallint, fuera text, hora_fijada boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, p.inicia_en, p.estatus, p.goles_local, p.goles_visitante,
         case when p.ganador_penales_id = p.local_id then 'local' when p.ganador_penales_id = p.visitante_id then 'visitante' end,
         p.minuto,
         el.abreviatura, el.nombre_corto, el.color_primario, el.color_secundario, el.patron,
         ev.abreviatura, ev.nombre_corto, ev.color_primario, ev.color_secundario, ev.patron,
         pr.local, pr.visitante, pp.total, public.fuera_de_jornada(p.id), p.hora_fijada
  from public.partidos p
  join public.equipos el on el.id = p.local_id
  join public.equipos ev on ev.id = p.visitante_id
  left join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = (select auth.uid())
  left join public.puntajes_partido pp on pp.partido_id = p.id and pp.usuario_id = (select auth.uid())
  where p.jornada_id = p_jornada
  order by p.inicia_en, p.id;
$function$;

CREATE OR REPLACE FUNCTION public.resumen_home()
 RETURNS TABLE(liga_id smallint, clave text, nombre text, deporte text, orden smallint, modalidades public.modalidad[], jornada_id integer, jornada text, partidos integer, llenos integer, cierra_en timestamp with time zone, puntos integer, puesto integer, uep_vidas smallint, uep_vidas_compradas smallint, uep_en_pie integer, uep_jugadores integer, uep_puesto integer, uep_equipo text, uep_color1 text, uep_color2 text, uep_patron text, uep_cierra_en timestamp with time zone, aparte_partidos integer, aparte_cierra_en timestamp with time zone, aparte_jornada text, aparte_tipo text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with yo as (
    select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())
  ),
  mias as (
    select l.*, d.clave as deporte_clave, t.id as temporada_id, public.jornada_en_curso(t.id) as jornada_id,
           public.uep_edicion_actual(t.id) as edicion_id, public.uep_jornada(t.id) as uep_jornada_id
    from public.ligas_usuario lu
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    where lu.usuario_id = (select id from yo)
  ),
  tabla as (
    select pt.temporada_id, pt.usuario_id,
           rank() over (partition by pt.temporada_id order by pt.puntos desc, pt.exactos desc, pt.resultados desc) as puesto
    from public.puntajes_temporada pt
    join public.perfiles pf on pf.id = pt.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where pt.temporada_id in (select temporada_id from mias)
  ),
  uep as (
    select e.edicion_id, e.usuario_id, e.vidas,
           rank() over (partition by e.edicion_id order by e.vidas desc, e.diferencia_goles desc, e.eliminado_en desc nulls first) as puesto
    from public.uep_estado e
    join public.perfiles pf on pf.id = e.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where e.oficial and e.edicion_id in (select edicion_id from mias)
  )
  select
    m.id, m.clave, m.nombre, m.deporte_clave, m.orden, m.modalidades,
    m.jornada_id, j.nombre,
    (select count(*)::int from public.partidos p where p.jornada_id = m.jornada_id and p.estatus <> 'cancelado'),
    (select count(*)::int from public.partidos p join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = (select id from yo)
      where p.jornada_id = m.jornada_id and p.estatus <> 'cancelado'),
    (select min(p.inicia_en) from public.partidos p
      where p.jornada_id = m.jornada_id and p.estatus = 'programado' and p.inicia_en > now()
        and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = (select id from yo))),
    pt.puntos, tb.puesto::int,
    coalesce(ue.vidas, case when 'ultimo_en_pie' = any (m.modalidades) and m.temporada_id is not null then 5::smallint end),
    coalesce(ue.vidas_compradas, 0::smallint),
    (select count(*)::int from uep u where u.edicion_id = m.edicion_id and u.vidas > 0),
    (select count(*)::int from uep u where u.edicion_id = m.edicion_id),
    (select u.puesto::int from uep u where u.edicion_id = m.edicion_id and u.usuario_id = (select id from yo)),
    eq.abreviatura, eq.color_primario, eq.color_secundario, eq.patron,
    (select max(p.inicia_en) from public.partidos p
      where p.jornada_id = m.uep_jornada_id and p.estatus = 'programado' and p.inicia_en > now()),
    ap.n, ap.cierra_en, ap.jornada, ap.tipo
  from mias m
  -- Los adelantados y aplazados de otra jornada que cierran en 4 días y te faltan (033, A1).
  left join lateral (
    select count(*)::int as n, min(p.inicia_en) as cierra_en,
           (array_agg(jj.nombre order by p.inicia_en))[1] as jornada,
           (array_agg(public.fuera_de_jornada(p.id) order by p.inicia_en))[1] as tipo
    from public.partidos p join public.jornadas jj on jj.id = p.jornada_id
    where p.liga_id = m.id and jj.temporada_id = m.temporada_id and p.fuera_de_ventana and p.jornada_id is distinct from m.jornada_id
      and p.estatus = 'programado' and p.inicia_en > now() and p.inicia_en <= now() + interval '4 days'
      and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = (select id from yo))
    having count(*) > 0
  ) ap on true
  left join public.jornadas j on j.id = m.jornada_id
  left join public.puntajes_temporada pt on pt.temporada_id = m.temporada_id and pt.usuario_id = (select id from yo)
  left join tabla tb on tb.temporada_id = m.temporada_id and tb.usuario_id = (select id from yo)
  left join public.uep_estado ue on ue.edicion_id = m.edicion_id and ue.usuario_id = (select id from yo)
  left join public.uep_elecciones el on el.jornada_id = m.uep_jornada_id and el.usuario_id = (select id from yo) and not el.anulada
  left join public.equipos eq on eq.id = el.equipo_id
  order by m.orden;
$function$;

-- Lo de hoy: marcar los adelantados y aplazados de todas las ligas.
select public.marcar_ventanas(id) from public.ligas;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke execute on function public.marcar_ventanas, public.fuera_de_jornada, public.partidos_para_cotejar, public.horas_segunda_fuente,
  public.admin_corregir_hora, public.admin_soltar_hora, public.jornada_partidos, public.resumen_home from public, anon, authenticated;
grant execute on function public.admin_corregir_hora, public.admin_soltar_hora, public.jornada_partidos, public.resumen_home to authenticated;
grant execute on function public.partidos_para_cotejar, public.horas_segunda_fuente to service_role;

select (select count(*) from public.partidos where fuera_de_ventana) as fuera_de_ventana,
       (select string_agg(el.nombre_corto || '-' || ev.nombre_corto || ' ' || public.fuera_de_jornada(p.id), ', ') from public.partidos p
         join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id where p.fuera_de_ventana and p.inicia_en > now() - interval '7 days') as recientes,
       (select j.nombre from public.jornadas j where j.id = public.jornada_en_curso((select t.id from public.temporadas t join public.ligas l on l.id = t.liga_id where l.clave = 'laliga' and t.vigente))) as laliga_en_curso;
