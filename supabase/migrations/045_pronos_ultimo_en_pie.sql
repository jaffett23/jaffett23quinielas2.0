-- 045 · Pronos juega Último en pie
-- Decidido por Braulio el 7 de diciembre de 2026 (opción 1 de tres, «Pronos como un jugador más»):
--   · Cada jornada elige al favorito más claro que todavía tenga libre, según su propio modelo
--     (packages/reglas/src/pronos-uep.ts, con pruebas): la mayor probabilidad de GANAR.
--   · Cinco vidas por edición, sin repetir equipo, ciclo nuevo si se agotan: las mismas reglas
--     que cualquiera, porque elige por la MISMA función que la app.
--   · Sale en la tabla del país (la suya, México, como en la quiniela) y en la de cada grupo de
--     Último en pie que lo tenga (`grupos.con_ia`). Se le puede eliminar.
--   · Elige una vez por jornada y no cambia lo ya elegido. Su elección se ve cuando su partido
--     empieza, como la de cualquiera.
--   · Nunca entra como espectador: en una edición ya empezada espera a la jornada de arranque
--     (`coalesce(arranca, primera)`) o a la siguiente edición. La excepción son los grupos con
--     Pronos que ya arrancaron: ahí ya está en la tabla, y no elegir le cuesta vidas.
--
-- Cómo está hecho:
--   1. El cuerpo de `elegir_ultimo_en_pie` (con los parches vivos de 036, 043 y los de grupos)
--      pasa a `uep_elegir_por(usuario, partido, equipo)`, que nadie puede llamar desde fuera.
--      `elegir_ultimo_en_pie` queda como la puerta de la app: comprueba la sesión y la llama.
--      Así Pronos y las personas eligen con exactamente las mismas comprobaciones.
--   2. `pronos_uep_pendientes()` le dice a la ingesta qué ligas le faltan esta jornada, con los
--      partidos por jugar, su línea del mercado y la predicción del proveedor.
--   3. `guardar_uep_pronos(p)` guarda lo que decidió el modelo. Lo que ya eligió no se toca.

do $$ begin
  if to_regprocedure('public.elegir_ultimo_en_pie(bigint, integer)') is null or to_regprocedure('public.pronos_id()') is null
     or to_regprocedure('public.uep_vivo_en_grupo(uuid, integer)') is null or to_regprocedure('public.uep_vidas_desde(uuid, integer, smallint)') is null
     or to_regclass('public.partido_contexto') is null then
    raise exception 'Proyecto equivocado: faltan elegir_ultimo_en_pie (014), pronos_id (020), uep_vivo_en_grupo, uep_vidas_desde o partido_contexto. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- La definición viva tiene que ser la que se copia abajo (036 + 043 + los candados de grupos).
-- Si alguien la cambió desde el 7 de diciembre de 2026, se aborta antes de pisarla.
do $$
declare d text := pg_get_functiondef('public.elegir_ultimo_en_pie(bigint, integer)'::regprocedure);
begin
  if position('uep_elegir_por' in d) > 0 then return; end if;  -- ya migrada
  if position('uep_cerrado' in d) = 0 or position('coalesce(v_edicion.arranca, v_edicion.primera)' in d) = 0
     or position('uep_vivo_en_grupo(v_yo, v_temporada)' in d) = 0 or position('uep_desde_grupos(v_yo, v_temporada)' in d) = 0 then
    raise exception 'elegir_ultimo_en_pie cambió desde que se escribió 045: revisa la copia de uep_elegir_por antes de correrla.';
  end if;
end $$;

-- ── Pronos sigue vivo en algún grupo que ya arrancó ─────────────────────────
-- Pronos no es miembro de los grupos (sale por `grupos.con_ia`), así que `uep_vivo_en_grupo`
-- no lo ve. Esta es la misma cuenta para él: algún grupo de Último en pie con Pronos, de esta
-- temporada, que arrancó en la jornada p_numero o antes y donde todavía tiene vidas.
create or replace function public.uep_pronos_vivo_en_grupo(p_temporada integer, p_numero smallint)
returns boolean
language sql stable security definer set search_path = '' as $$
  select public.pronos_id() is not null and exists (
    select 1 from public.grupos g
    join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada and ja.numero <= p_numero
    cross join lateral public.uep_vidas_desde(public.pronos_id(), p_temporada, ja.numero) v
    where g.modalidad = 'ultimo_en_pie' and g.con_ia and g.arranca_jornada_id is not null and v.vidas > 0);
$$;

-- ── Elegir, para quien sea ──────────────────────────────────────────────────
-- El cuerpo vivo de elegir_ultimo_en_pie, igual salvo dos cosas: el usuario llega como
-- parámetro, y a Pronos también lo deja elegir si sigue vivo en un grupo con Pronos.
create or replace function public.uep_elegir_por(p_usuario uuid, p_partido bigint, p_equipo integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := p_usuario;
  v_partido public.partidos%rowtype;
  v_temporada integer;
  v_numero smallint;
  v_edicion public.uep_ediciones%rowtype;
  v_estado public.uep_estado%rowtype;
  v_previa public.uep_elecciones%rowtype;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('ultimo_en_pie') then raise exception 'uep_cerrado'; end if;

  select * into v_partido from public.partidos where id = p_partido;
  if not found then raise exception 'partido_no_existe'; end if;
  if p_equipo not in (v_partido.local_id, v_partido.visitante_id) then raise exception 'equipo_no_juega'; end if;
  if v_partido.estatus <> 'programado' or now() >= v_partido.inicia_en then raise exception 'cerrado'; end if;

  select j.temporada_id, j.numero into v_temporada, v_numero
  from public.jornadas j
  join public.temporadas t on t.id = j.temporada_id
  join public.ligas l on l.id = t.liga_id
  where j.id = v_partido.jornada_id and j.tipo = 'regular' and 'ultimo_en_pie' = any (l.modalidades);
  if not found then raise exception 'jornada_sin_ultimo_en_pie'; end if;

  perform public.uep_asegurar_ediciones(v_temporada);
  select * into v_edicion from public.uep_ediciones where id = public.uep_edicion_de_jornada(v_partido.jornada_id);
  if not found then raise exception 'jornada_sin_ultimo_en_pie'; end if;

  insert into public.uep_estado (usuario_id, temporada_id, edicion_id, oficial)
  values (v_yo, v_temporada, v_edicion.id, v_numero = coalesce(v_edicion.arranca, v_edicion.primera))
  on conflict (usuario_id, edicion_id) do nothing;
  select * into v_estado from public.uep_estado where usuario_id = v_yo and edicion_id = v_edicion.id for update;
  if v_estado.vidas = 0 and not public.uep_vivo_en_grupo(v_yo, v_temporada)
     and not (v_yo = public.pronos_id() and public.uep_pronos_vivo_en_grupo(v_temporada, v_numero)) then
    raise exception 'eliminado';
  end if;

  select e.* into v_previa from public.uep_elecciones e
  where e.usuario_id = v_yo and e.jornada_id = v_partido.jornada_id and not e.anulada;
  if found then
    if exists (select 1 from public.partidos p where p.id = v_previa.partido_id and p.inicia_en <= now()) then
      raise exception 'eleccion_ya_cerrada';
    end if;
    delete from public.uep_elecciones where id = v_previa.id;
  end if;

  if not exists (
    select 1 from public.partidos p cross join lateral (values (p.local_id), (p.visitante_id)) as x(equipo_id)
    where p.jornada_id = v_partido.jornada_id and p.estatus = 'programado' and p.inicia_en > now()
      and not exists (select 1 from public.uep_elecciones e
                      where e.usuario_id = v_yo and e.edicion_id = v_edicion.id and e.ciclo = v_estado.ciclo
                        and e.equipo_id = x.equipo_id and not e.anulada)
  ) then
    update public.uep_estado set ciclo = ciclo + 1 where usuario_id = v_yo and edicion_id = v_edicion.id
    returning * into v_estado;
  end if;

  if exists (
    select 1 from public.uep_elecciones e
    where e.usuario_id = v_yo and e.edicion_id = v_edicion.id and e.ciclo = v_estado.ciclo
      and e.equipo_id = p_equipo and not e.anulada
  ) or exists (
    select 1 from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
    where e.usuario_id = v_yo and e.temporada_id = v_temporada and e.equipo_id = p_equipo and not e.anulada
      and e.jornada_id <> v_partido.jornada_id and j.numero >= public.uep_desde_grupos(v_yo, v_temporada)
  ) then raise exception 'equipo_repetido'; end if;

  insert into public.uep_elecciones (usuario_id, temporada_id, edicion_id, jornada_id, partido_id, equipo_id, ciclo)
  values (v_yo, v_temporada, v_edicion.id, v_partido.jornada_id, p_partido, p_equipo, v_estado.ciclo);
end;
$$;

-- La puerta de la app: misma firma, mismos errores, misma sesión. Todo lo demás vive arriba.
create or replace function public.elegir_ultimo_en_pie(p_partido bigint, p_equipo integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  perform public.uep_elegir_por(v_yo, p_partido, p_equipo);
end;
$$;

-- ── Lo que le falta elegir a Pronos ─────────────────────────────────────────
-- Una fila por liga donde Pronos todavía no eligió en la jornada de Último en pie y le toca
-- jugarla. La ingesta decide CUÁNDO (la ventana de 24 horas vive en la regla pura); la base
-- solo dice dónde puede y con qué datos. `usados` son los equipos de su ciclo en curso.
-- La predicción del proveedor viene de 0 a 100 y se entrega de 0 a 1.
create or replace function public.pronos_uep_pendientes(p_horas integer default 72)
returns table (liga text, deporte text, temporada_id integer, jornada_id integer, jornada text, edicion_id integer,
               ciclo smallint, usados integer[], partidos jsonb)
language sql stable security definer set search_path = '' as $$
  with ia as (select public.pronos_id() as id),
  ligas as (
    select l.clave, d.clave as deporte, t.id as temporada_id, public.uep_jornada(t.id) as jornada_id
    from public.ligas l
    join public.deportes d on d.id = l.deporte_id
    join public.temporadas t on t.liga_id = l.id and t.vigente
    where l.activa and 'ultimo_en_pie' = any (l.modalidades)
      and public.funcion_activa('ultimo_en_pie') and (select id from ia) is not null
  ),
  candidatas as (
    select x.*, j.numero, j.nombre, ed.id as edicion_id, coalesce(ed.arranca, ed.primera) as arranque,
           es.vidas, coalesce(es.ciclo, 1)::smallint as ciclo, es.usuario_id is not null as tiene_estado
    from ligas x
    join public.jornadas j on j.id = x.jornada_id
    join public.uep_ediciones ed on ed.id = public.uep_edicion_de_jornada(x.jornada_id)
    left join public.uep_estado es on es.usuario_id = (select id from ia) and es.edicion_id = ed.id
    where not exists (select 1 from public.uep_elecciones e where e.usuario_id = (select id from ia) and e.jornada_id = x.jornada_id and not e.anulada)
  )
  select c.clave, c.deporte, c.temporada_id, c.jornada_id, c.nombre, c.edicion_id, c.ciclo,
         coalesce((select array_agg(e.equipo_id order by e.equipo_id) from public.uep_elecciones e
                   where e.usuario_id = (select id from ia) and e.edicion_id = c.edicion_id and e.ciclo = c.ciclo and not e.anulada), '{}'),
         (select jsonb_agg(jsonb_build_object(
             'partido_id', p.id, 'externo', ip.id_externo, 'inicia_en', p.inicia_en,
             'local_id', p.local_id, 'visitante_id', p.visitante_id, 'local', el.nombre_corto, 'visitante', ev.nombre_corto,
             'mercado', case when pc.prob_local is not null and pc.prob_visitante is not null then
                          jsonb_build_object('local', pc.prob_local, 'empate', pc.prob_empate, 'visitante', pc.prob_visitante) end,
             'mercado_en', pc.actualizado_en,
             'proveedor', case when (pd.datos->'prediccion'->>'local') is not null and (pd.datos->'prediccion'->>'visitante') is not null then
                            jsonb_build_object('local', (pd.datos->'prediccion'->>'local')::numeric / 100,
                                               'empate', (pd.datos->'prediccion'->>'empate')::numeric / 100,
                                               'visitante', (pd.datos->'prediccion'->>'visitante')::numeric / 100) end)
             order by p.inicia_en, p.id)
          from public.partidos p
          join public.equipos el on el.id = p.local_id
          join public.equipos ev on ev.id = p.visitante_id
          join public.ids_proveedor ip on ip.entidad = 'partido' and ip.proveedor = 'api-sports' and ip.id_interno = p.id
          left join public.partido_contexto pc on pc.partido_id = p.id
          left join public.partido_detalle pd on pd.partido_id = p.id
          where p.jornada_id = c.jornada_id and p.estatus = 'programado' and p.inicia_en > now() and not p.fuera_de_ventana)
  from candidatas c
  where (
      -- Sigue en pie en esta edición…
      (c.tiene_estado and c.vidas > 0)
      -- …o entra justo en la jornada de arranque, como oficial…
      or (not c.tiene_estado and c.numero = c.arranque)
      -- …o sigue vivo en un grupo con Pronos que ya arrancó.
      or public.uep_pronos_vivo_en_grupo(c.temporada_id, c.numero))
    -- Solo si hay algo por jugar que empiece dentro de p_horas.
    and exists (select 1 from public.partidos p where p.jornada_id = c.jornada_id and p.estatus = 'programado'
                and not p.fuera_de_ventana and p.inicia_en > now() and p.inicia_en <= now() + make_interval(hours => p_horas))
  order by c.clave;
$$;

-- ── Guardar lo que decidió ──────────────────────────────────────────────────
-- p: [{ "partido_id": 1, "equipo_id": 2 }, …]. Lo que ya eligió en esa jornada no se toca
-- (igual que sus marcadores). Cada elección va por su cuenta: un error no tumba las demás.
create or replace function public.guardar_uep_pronos(p jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_ia uuid := public.pronos_id();
  x record;
  n integer := 0;
  errores jsonb := '[]'::jsonb;
begin
  if v_ia is null then raise exception 'sin_cuenta_de_ia'; end if;
  for x in select * from jsonb_to_recordset(p) as r(partido_id bigint, equipo_id integer) loop
    if exists (select 1 from public.uep_elecciones e join public.partidos pa on pa.jornada_id = e.jornada_id
               where pa.id = x.partido_id and e.usuario_id = v_ia and not e.anulada) then
      continue;
    end if;
    begin
      perform public.uep_elegir_por(v_ia, x.partido_id, x.equipo_id);
      n := n + 1;
    exception when others then
      errores := errores || jsonb_build_object('partido_id', x.partido_id, 'equipo_id', x.equipo_id, 'error', sqlerrm);
    end;
  end loop;
  return jsonb_build_object('elegidos', n, 'errores', errores);
end;
$$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke all on function public.uep_elegir_por(uuid, bigint, integer), public.uep_pronos_vivo_en_grupo(integer, smallint),
  public.pronos_uep_pendientes(integer), public.guardar_uep_pronos(jsonb) from public, anon, authenticated;
grant execute on function public.pronos_uep_pendientes(integer), public.guardar_uep_pronos(jsonb) to service_role;
revoke all on function public.elegir_ultimo_en_pie(bigint, integer) from public, anon;
grant execute on function public.elegir_ultimo_en_pie(bigint, integer) to authenticated;

-- ── Verificación ────────────────────────────────────────────────────────────
select position('uep_elegir_por' in pg_get_functiondef('public.elegir_ultimo_en_pie(bigint, integer)'::regprocedure)) > 0 as puerta_lista,
       has_function_privilege('authenticated', 'public.elegir_ultimo_en_pie(bigint, integer)', 'execute') as app_elige,
       has_function_privilege('authenticated', 'public.uep_elegir_por(uuid, bigint, integer)', 'execute') as app_elige_por_otro,
       has_function_privilege('service_role', 'public.guardar_uep_pronos(jsonb)', 'execute') as ingesta_guarda,
       (select jsonb_agg(jsonb_build_object('liga', x.liga, 'jornada', x.jornada, 'partidos', jsonb_array_length(coalesce(x.partidos, '[]'))))
          from public.pronos_uep_pendientes(168) x) as pendientes_en_una_semana;
