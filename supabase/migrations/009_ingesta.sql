-- 009 · Ingesta y calificación
-- La ingesta trae TODO lo de una liga en un JSON y la base lo acomoda: temporadas,
-- jornadas, equipos y partidos, enlazados por el id del proveedor. La calificación
-- convierte los partidos terminados en puntos y en vidas de Último en pie.
-- Las dos solo las llama el servidor (service_role).

create unique index if not exists ids_proveedor_interno on public.ids_proveedor (entidad, proveedor, id_interno);

-- ── Ingesta de una liga ─────────────────────────────────────────────────────
create or replace function public.ingesta_liga(p jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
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

  -- Temporadas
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

  -- Jornadas: se apartan los números para poder reordenar sin chocar.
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
  -- Equipos: nunca se borran.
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

  -- Partidos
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
          estatus = (v_par->>'estatus')::public.estatus_partido,
          goles_local = (v_par->>'goles_local')::smallint, goles_visitante = (v_par->>'goles_visitante')::smallint,
          ganador_penales_id = v_penales, minuto = v_par->>'minuto',
          estadio = coalesce(v_par->>'estadio', estadio), ciudad = coalesce(v_par->>'ciudad', ciudad),
          -- Un resultado que cambia se vuelve a calificar.
          calificado_en = case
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

  -- Ventanas de las jornadas tocadas.
  update public.jornadas j set abre_en = x.primero, cierra_en = x.ultimo
  from (select jornada_id, min(inicia_en) primero, max(inicia_en) ultimo from public.partidos where liga_id = v_liga.id group by jornada_id) x
  where j.id = x.jornada_id;

  return jsonb_build_object('liga', v_liga.clave, 'temporadas', (select count(*)::int from jsonb_object_keys(v_temporadas)), 'jornadas', (select count(*)::int from jsonb_object_keys(v_jornadas)),
                            'equipos', (select count(*)::int from jsonb_object_keys(v_equipos)), 'partidos', n_partidos, 'cambios', n_cambios);
end;
$$;

-- ── Calificación ────────────────────────────────────────────────────────────
-- Reglas (packages/reglas/src/calificacion.ts, con sus pruebas):
--   +1 goles del local, +1 goles del visitante, +1 resultado. En penales, el
--   resultado lo acierta quien dijo empate o quien dijo al que pasó.
create or replace function public.calificar()
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  n_partidos integer; n_temporadas integer;
begin
  drop table if exists pendientes;
  create temp table pendientes on commit drop as
    select p.id, p.jornada_id, j.temporada_id, p.estatus, p.goles_local gl, p.goles_visitante gv,
           case when p.ganador_penales_id is null then 0 when p.ganador_penales_id = p.local_id then 1 else -1 end as pen
    from public.partidos p join public.jornadas j on j.id = p.jornada_id
    where p.calificado_en is null and p.estatus in ('final', 'cancelado');
  select count(*) into n_partidos from pendientes;
  if n_partidos = 0 then return jsonb_build_object('partidos', 0); end if;

  -- Puntos por predicción. Un partido cancelado se anula: no da ni quita.
  delete from public.puntajes_partido where partido_id in (select id from pendientes);
  insert into public.puntajes_partido (usuario_id, partido_id, pts_resultado, pts_local, pts_visitante)
  select pr.usuario_id, pr.partido_id,
         case when sign(x.gl - x.gv) = sign(pr.local - pr.visitante)
                or (x.gl = x.gv and x.pen <> 0 and sign(pr.local - pr.visitante) = x.pen) then 1 else 0 end,
         case when pr.local = x.gl then 1 else 0 end,
         case when pr.visitante = x.gv then 1 else 0 end
  from pendientes x join public.predicciones pr on pr.partido_id = x.id
  where x.estatus = 'final' and x.gl is not null and x.gv is not null;

  -- Acumulados de las jornadas y temporadas tocadas, desde cero.
  delete from public.puntajes_jornada where jornada_id in (select distinct jornada_id from pendientes);
  insert into public.puntajes_jornada (usuario_id, jornada_id, puntos, exactos, resultados, primera_prediccion_en)
  select pp.usuario_id, p.jornada_id, sum(pp.total), count(*) filter (where pp.exacto), sum(pp.pts_resultado), min(pr.creado_en)
  from public.puntajes_partido pp
  join public.partidos p on p.id = pp.partido_id
  join public.predicciones pr on pr.usuario_id = pp.usuario_id and pr.partido_id = pp.partido_id
  where p.jornada_id in (select distinct jornada_id from pendientes)
  group by pp.usuario_id, p.jornada_id;

  delete from public.puntajes_temporada where temporada_id in (select distinct temporada_id from pendientes);
  insert into public.puntajes_temporada (usuario_id, temporada_id, puntos, exactos, resultados, primera_prediccion_en)
  select pj.usuario_id, j.temporada_id, sum(pj.puntos), sum(pj.exactos), sum(pj.resultados), min(pj.primera_prediccion_en)
  from public.puntajes_jornada pj join public.jornadas j on j.id = pj.jornada_id
  where j.temporada_id in (select distinct temporada_id from pendientes) and j.cuenta_para_tabla
  group by pj.usuario_id, j.temporada_id;
  select count(distinct temporada_id) into n_temporadas from pendientes;

  -- Último en pie: la elección se resuelve al terminar SU partido; un partido
  -- cancelado o pospuesto la anula sin costo.
  update public.uep_elecciones e set resultado = case
      when (case when e.equipo_id = p.local_id then p.goles_local - p.goles_visitante else p.goles_visitante - p.goles_local end) > 0 then 'gano'
      else 'fallo' end
  from public.partidos p
  where p.id = e.partido_id and p.estatus = 'final' and not e.anulada and e.resultado is null and p.id in (select id from pendientes);
  update public.uep_elecciones e set anulada = true
  from public.partidos p where p.id = e.partido_id and p.estatus in ('cancelado', 'pospuesto') and not e.anulada and e.resultado is null;

  update public.partidos set calificado_en = now() where id in (select id from pendientes);
  perform public.recalcular_uep(t) from (select distinct temporada_id t from pendientes) x;

  return jsonb_build_object('partidos', n_partidos, 'temporadas', n_temporadas);
end;
$$;

-- Vidas de cada jugador de Último en pie en una temporada, desde sus elecciones.
--   · Un fallo cuesta una vida en cuanto termina el partido.
--   · Una jornada cerrada sin elección cuesta una vida, desde la primera jornada en que eligió.
--   · Las vidas compradas se suman a las cinco de la temporada.
create or replace function public.recalcular_uep(p_temporada integer)
returns void
language sql security definer set search_path = '' as $$
  with jugadores as (
    select e.usuario_id, min(j.numero) as desde
    from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
    where e.temporada_id = p_temporada group by e.usuario_id
  ),
  cerradas as (
    -- Jornada regular cerrada: todos sus partidos ya empezaron.
    select j.id, j.numero from public.jornadas j
    where j.temporada_id = p_temporada and j.tipo = 'regular'
      and exists (select 1 from public.partidos p where p.jornada_id = j.id)
      and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en > now() and p.estatus <> 'cancelado')
  ),
  cuentas as (
    select g.usuario_id,
      (select count(*) from public.uep_elecciones e where e.usuario_id = g.usuario_id and e.temporada_id = p_temporada and e.resultado = 'fallo' and not e.anulada) as fallos,
      (select count(*) from cerradas c where c.numero >= g.desde
         and not exists (select 1 from public.uep_elecciones e where e.usuario_id = g.usuario_id and e.jornada_id = c.id and not e.anulada)) as sin_elegir,
      (select coalesce(sum(case when e.equipo_id = p.local_id then p.goles_local - p.goles_visitante else p.goles_visitante - p.goles_local end), 0)
         from public.uep_elecciones e join public.partidos p on p.id = e.partido_id
         where e.usuario_id = g.usuario_id and e.temporada_id = p_temporada and e.resultado is not null and not e.anulada) as diferencia
    from jugadores g
  )
  insert into public.uep_estado as s (usuario_id, temporada_id, vidas, diferencia_goles, eliminado_en)
  select c.usuario_id, p_temporada, greatest(0, 5 - c.fallos - c.sin_elegir), c.diferencia,
         case when 5 - c.fallos - c.sin_elegir <= 0 then now() end
  from cuentas c
  on conflict (usuario_id, temporada_id) do update set
    vidas = greatest(0, 5 + s.vidas_compradas - (select fallos + sin_elegir from cuentas where usuario_id = s.usuario_id)),
    diferencia_goles = excluded.diferencia_goles,
    eliminado_en = case
      when greatest(0, 5 + s.vidas_compradas - (select fallos + sin_elegir from cuentas where usuario_id = s.usuario_id)) = 0
        then coalesce(s.eliminado_en, now())
      else null end;
$$;

revoke execute on function public.ingesta_liga, public.calificar, public.recalcular_uep from public, anon, authenticated;
