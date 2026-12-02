-- 032 · La ingesta ya no se atora con jornadas viejas
-- Encontrado el 2 de diciembre de 2026: desde el 30 de noviembre a las 18:17 UTC, cada corrida
-- de la Liga MX fallaba con «Key (temporada_id, numero)=(6, -1018) already exists». Había una
-- jornada vacía, «Cuartos de final» (id 58, clave «Quarter-finals»), de cuando el proveedor
-- nombraba las rondas de la Liguilla sin el torneo. El proveedor dejó de mandarla y se quedó con
-- el número provisional que la ingesta usa para reordenar (-18 - 1000). Cuando los cuartos de
-- ahora («Apertura - Quarter-finals», número 18) se apartaron al mismo -1018, chocaron. Sin
-- ingesta, la Liga MX no recibía horarios ni marcadores: las semifinales seguían con la hora
-- provisional del proveedor.
-- Arreglo: `ingesta_liga` borra antes de apartar las jornadas que quedaron negativas y no usa
-- nada (`jornada_sin_uso`), y aparta lejos las que sí tienen algo. Y se limpia lo de hoy.

do $$ begin
  if to_regprocedure('public.ingesta_liga(jsonb)') is null or to_regclass('public.ids_proveedor') is null then
    raise exception 'Proyecto equivocado: faltan ingesta_liga (009) o ids_proveedor. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- Una jornada que nada usa: ni partidos, ni puntos, ni elecciones, ni pozos, ni reconocimientos,
-- ni retos, ni resúmenes, ni grupos que arranquen en ella.
create or replace function public.jornada_sin_uso(p_jornada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.partidos where jornada_id = p_jornada)
     and not exists (select 1 from public.puntajes_jornada where jornada_id = p_jornada)
     and not exists (select 1 from public.uep_elecciones where jornada_id = p_jornada)
     and not exists (select 1 from public.pozos where jornada_id = p_jornada)
     and not exists (select 1 from public.reconocimientos where jornada_id = p_jornada)
     and not exists (select 1 from public.retos where jornada_id = p_jornada)
     and not exists (select 1 from public.ia_resumenes where jornada_id = p_jornada)
     and not exists (select 1 from public.grupos where arranca_jornada_id = p_jornada);
$$;
revoke execute on function public.jornada_sin_uso from public, anon, authenticated;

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
                                   ganador_penales_id, minuto, estadio, ciudad)
      values (v_jornada, v_liga.id, v_local, v_visitante, (v_par->>'inicia_en')::timestamptz, (v_par->>'estatus')::public.estatus_partido,
              (v_par->>'goles_local')::smallint, (v_par->>'goles_visitante')::smallint, v_penales, v_par->>'minuto', v_par->>'estadio', v_par->>'ciudad')
      returning id into v_id;
      insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo) values ('partido', v_id, v_prov, v_par->>'id');
      n_cambios := n_cambios + 1;
    else
      select * into v_previo from public.partidos where id = v_id;
      if v_previo.estatus is distinct from (v_par->>'estatus')::public.estatus_partido
         or v_previo.goles_local is distinct from (v_par->>'goles_local')::smallint
         or v_previo.goles_visitante is distinct from (v_par->>'goles_visitante')::smallint
         or v_previo.ganador_penales_id is distinct from v_penales
         or v_previo.inicia_en is distinct from (v_par->>'inicia_en')::timestamptz
         or v_previo.minuto is distinct from v_par->>'minuto'
         or (not v_previo.jornada_fijada and v_previo.jornada_id is distinct from v_jornada) then
        update public.partidos set
          jornada_id = case when jornada_fijada then jornada_id else v_jornada end,
          local_id = v_local, visitante_id = v_visitante,
          inicia_en = (v_par->>'inicia_en')::timestamptz,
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

  update public.jornadas j set abre_en = x.primero, cierra_en = x.ultimo
  from (select jornada_id, min(inicia_en) primero, max(inicia_en) ultimo from public.partidos where liga_id = v_liga.id group by jornada_id) x
  where j.id = x.jornada_id;

  return jsonb_build_object('liga', v_liga.clave, 'temporadas', (select count(*)::int from jsonb_object_keys(v_temporadas)), 'jornadas', (select count(*)::int from jsonb_object_keys(v_jornadas)),
                            'equipos', (select count(*)::int from jsonb_object_keys(v_equipos)), 'partidos', n_partidos, 'cambios', n_cambios);
end;
$function$;

-- Lo de hoy: las jornadas que se quedaron negativas y vacías, en cualquier liga.
delete from public.ids_proveedor i using public.jornadas j
  where i.entidad = 'jornada' and i.id_interno = j.id and j.numero < 0 and public.jornada_sin_uso(j.id);
delete from public.jornadas j where j.numero < 0 and public.jornada_sin_uso(j.id);

select (select count(*) from public.jornadas where numero < 0) as negativas,
       position('jornada_sin_uso' in pg_get_functiondef('public.ingesta_liga(jsonb)'::regprocedure)) > 0 as ingesta_parchada;
