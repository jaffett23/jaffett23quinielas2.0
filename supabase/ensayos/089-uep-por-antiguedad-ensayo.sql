-- Ensayo de la 089: se corre entera (dos pasadas) y termina en un error a propósito, que lo deshace todo.
begin;
-- 089 · Último en pie: Pronos inscrito desde ya, y los espectadores por antigüedad
-- Pedido por Braulio el 22 de diciembre de 2026 (23:41 CDMX): «Pronos sigue sin aparecer en la
-- premier. Acomoda a los ganadores del más antiguo al más reciente».
--   · Pronos solo aparecía después de elegir, y elige 24 horas antes del primer partido. Ahora se
--     inscribe en la edición en curso de cada liga (uep_asegurar_todas, cada 6 horas); elegir, elige igual.
--     Sin elecciones no pierde vidas: uep_perdidas cuenta desde la primera.
--   · Los espectadores, en país y en grupos, van por la jornada en que empezaron, de la más antigua a
--     la más reciente; en la misma jornada, más vidas primero. Quien ya no tiene vidas va al final.
--   · Los oficiales no cambian: su orden es el del podio.
-- No cambia ninguna firma: las versiones publicadas de la app lo enseñan sin actualizarse. Idempotente.

do $$ begin
  if to_regprocedure('public.uep_hay_oficiales(integer, text)') is null or to_regprocedure('public.uep_asegurar_todas()') is null
     or position('desde text' in pg_get_function_result('public.uep_tabla(text)'::regprocedure)) = 0 then
    raise exception 'Proyecto equivocado, o falta la 088. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.uep_inscribir_pronos()
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_ia uuid := public.pronos_id(); n integer;
begin
  if v_ia is null or not public.funcion_activa('ultimo_en_pie') then return 0; end if;
  -- Mientras no haya elegido, oficial depende de la jornada que se juega: solo la primera lo da.
  insert into public.uep_estado as s (usuario_id, temporada_id, edicion_id, oficial)
  select v_ia, t.id, ed.id, j.numero = coalesce(ed.arranca, ed.primera)
  from public.temporadas t
  join public.ligas l on l.id = t.liga_id and l.activa and 'ultimo_en_pie' = any (l.modalidades)
  join public.jornadas j on j.id = public.uep_jornada(t.id)
  join public.uep_ediciones ed on ed.id = public.uep_edicion_de_jornada(j.id)
  where t.vigente
  on conflict (usuario_id, edicion_id) do update set oficial = excluded.oficial
    where s.oficial is distinct from excluded.oficial
      and not exists (select 1 from public.uep_elecciones e where e.usuario_id = s.usuario_id and e.edicion_id = s.edicion_id);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.uep_inscribir_pronos() from public, anon, authenticated;
grant execute on function public.uep_inscribir_pronos() to service_role;

create or replace function public.uep_tabla(p_liga text)
 RETURNS TABLE(puesto integer, usuario text, es_ia boolean, semilla bigint, vidas smallint, compradas smallint, soy_yo boolean, oficial boolean, jugadores integer, eligio boolean, juega_en timestamp with time zone, equipo text, equipo_c1 text, equipo_c2 text, equipo_patron text, estatus estatus_partido, mios smallint, suyos smallint, minuto text, desde text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  t as (select tt.id from public.temporadas tt join public.ligas l on l.id = tt.liga_id where l.clave = p_liga and tt.vigente),
  jor as (select public.uep_jornada((select id from t)) as id),
  actual as (select j.numero, j.nombre from public.jornadas j where j.id = (select id from jor)),
  ed as (select e.* from public.uep_ediciones e where e.id = public.uep_edicion_actual((select id from t))),
  filas as (
    select e.usuario_id, e.vidas, e.vidas_compradas, e.diferencia_goles, e.eliminado_en, e.oficial
    from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where e.edicion_id = (select id from ed)
    union all
    select (select id from yo), 5::smallint, 0::smallint, 0, null,
           coalesce((select j.numero = (select primera from ed) from public.jornadas j where j.id = (select id from jor)), false)
    where not exists (select 1 from public.uep_estado e where e.usuario_id = (select id from yo) and e.edicion_id = (select id from ed))
  ),
  orden as (
    select f.*, rank() over (partition by f.oficial order by f.vidas desc, f.diferencia_goles desc, f.eliminado_en desc nulls first)::int as puesto,
           count(*) over (partition by f.oficial)::int as jugadores
    from filas f
  )
  select o.puesto, pf.usuario::text, pf.es_ia, b.semilla, o.vidas, o.vidas_compradas, o.usuario_id = (select id from yo), o.oficial, o.jugadores,
         el.id is not null, p.inicia_en,
         case when vis then eq.abreviatura end, case when vis then eq.color_primario end, case when vis then eq.color_secundario end, case when vis then eq.patron end,
         case when vis then p.estatus end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end) end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end) end,
         case when vis then p.minuto end,
         -- Pronos aún sin elegir está inscrito: entra en la jornada que se juega.
         coalesce(d.nombre, case when pf.es_ia then (select nombre from actual) end)
  from orden o
  join public.perfiles pf on pf.id = o.usuario_id
  left join public.blobatares b on b.usuario_id = o.usuario_id
  left join public.uep_elecciones el on el.usuario_id = o.usuario_id and el.jornada_id = (select id from jor) and not el.anulada
  left join public.partidos p on p.id = el.partido_id
  left join public.equipos eq on eq.id = el.equipo_id
  cross join lateral (select el.id is not null and (o.usuario_id = (select id from yo) or p.inicia_en <= now()) as vis) v
  -- La jornada de su primera elección en la edición: desde ahí empieza a perder vidas.
  left join lateral (select j.numero, j.nombre from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
                     where e.usuario_id = o.usuario_id and e.edicion_id = (select id from ed) order by j.numero limit 1) d on true
  where o.puesto <= 100 or o.usuario_id = (select id from yo)
  order by o.oficial desc,
           case when not o.oficial then (o.vidas = 0)::int end,
           case when not o.oficial then coalesce(d.numero, (select numero from actual)) end,
           o.puesto, pf.usuario;
$function$;
revoke all on function public.uep_tabla(text) from public, anon, authenticated;
grant execute on function public.uep_tabla(text) to authenticated, service_role;

do $$
declare
  x record; d text;
begin
  for x in select * from (values
    ('public.uep_asegurar_todas()', '  return n;', '  perform public.uep_inscribir_pronos(); return n;'),
    ('public.grupo_uep(uuid, integer)', 'order by coalesce(o.oficial, true) desc, o.puesto, o.usuario)',
      'order by coalesce(o.oficial, true) desc, case when not o.oficial then (coalesce(o.vidas, 1) = 0)::int end, case when not o.oficial then o.desde end, o.puesto, o.usuario)')
  ) as v(funcion, antes, despues) loop
    d := pg_get_functiondef(x.funcion::regprocedure);
    if position(x.despues in d) > 0 then continue; end if;
    if position(x.antes in d) = 0 then raise exception '089: no se encontró el ancla «%» en %', x.antes, x.funcion; end if;
    execute replace(d, x.antes, x.despues);
  end loop;
end $$;

select public.uep_asegurar_todas();

-- 089 · Último en pie: Pronos inscrito desde ya, y los espectadores por antigüedad
-- Pedido por Braulio el 22 de diciembre de 2026 (23:41 CDMX): «Pronos sigue sin aparecer en la
-- premier. Acomoda a los ganadores del más antiguo al más reciente».
--   · Pronos solo aparecía después de elegir, y elige 24 horas antes del primer partido. Ahora se
--     inscribe en la edición en curso de cada liga (uep_asegurar_todas, cada 6 horas); elegir, elige igual.
--     Sin elecciones no pierde vidas: uep_perdidas cuenta desde la primera.
--   · Los espectadores, en país y en grupos, van por la jornada en que empezaron, de la más antigua a
--     la más reciente; en la misma jornada, más vidas primero. Quien ya no tiene vidas va al final.
--   · Los oficiales no cambian: su orden es el del podio.
-- No cambia ninguna firma: las versiones publicadas de la app lo enseñan sin actualizarse. Idempotente.

do $$ begin
  if to_regprocedure('public.uep_hay_oficiales(integer, text)') is null or to_regprocedure('public.uep_asegurar_todas()') is null
     or position('desde text' in pg_get_function_result('public.uep_tabla(text)'::regprocedure)) = 0 then
    raise exception 'Proyecto equivocado, o falta la 088. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.uep_inscribir_pronos()
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_ia uuid := public.pronos_id(); n integer;
begin
  if v_ia is null or not public.funcion_activa('ultimo_en_pie') then return 0; end if;
  -- Mientras no haya elegido, oficial depende de la jornada que se juega: solo la primera lo da.
  insert into public.uep_estado as s (usuario_id, temporada_id, edicion_id, oficial)
  select v_ia, t.id, ed.id, j.numero = coalesce(ed.arranca, ed.primera)
  from public.temporadas t
  join public.ligas l on l.id = t.liga_id and l.activa and 'ultimo_en_pie' = any (l.modalidades)
  join public.jornadas j on j.id = public.uep_jornada(t.id)
  join public.uep_ediciones ed on ed.id = public.uep_edicion_de_jornada(j.id)
  where t.vigente
  on conflict (usuario_id, edicion_id) do update set oficial = excluded.oficial
    where s.oficial is distinct from excluded.oficial
      and not exists (select 1 from public.uep_elecciones e where e.usuario_id = s.usuario_id and e.edicion_id = s.edicion_id);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.uep_inscribir_pronos() from public, anon, authenticated;
grant execute on function public.uep_inscribir_pronos() to service_role;

create or replace function public.uep_tabla(p_liga text)
 RETURNS TABLE(puesto integer, usuario text, es_ia boolean, semilla bigint, vidas smallint, compradas smallint, soy_yo boolean, oficial boolean, jugadores integer, eligio boolean, juega_en timestamp with time zone, equipo text, equipo_c1 text, equipo_c2 text, equipo_patron text, estatus estatus_partido, mios smallint, suyos smallint, minuto text, desde text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  t as (select tt.id from public.temporadas tt join public.ligas l on l.id = tt.liga_id where l.clave = p_liga and tt.vigente),
  jor as (select public.uep_jornada((select id from t)) as id),
  actual as (select j.numero, j.nombre from public.jornadas j where j.id = (select id from jor)),
  ed as (select e.* from public.uep_ediciones e where e.id = public.uep_edicion_actual((select id from t))),
  filas as (
    select e.usuario_id, e.vidas, e.vidas_compradas, e.diferencia_goles, e.eliminado_en, e.oficial
    from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where e.edicion_id = (select id from ed)
    union all
    select (select id from yo), 5::smallint, 0::smallint, 0, null,
           coalesce((select j.numero = (select primera from ed) from public.jornadas j where j.id = (select id from jor)), false)
    where not exists (select 1 from public.uep_estado e where e.usuario_id = (select id from yo) and e.edicion_id = (select id from ed))
  ),
  orden as (
    select f.*, rank() over (partition by f.oficial order by f.vidas desc, f.diferencia_goles desc, f.eliminado_en desc nulls first)::int as puesto,
           count(*) over (partition by f.oficial)::int as jugadores
    from filas f
  )
  select o.puesto, pf.usuario::text, pf.es_ia, b.semilla, o.vidas, o.vidas_compradas, o.usuario_id = (select id from yo), o.oficial, o.jugadores,
         el.id is not null, p.inicia_en,
         case when vis then eq.abreviatura end, case when vis then eq.color_primario end, case when vis then eq.color_secundario end, case when vis then eq.patron end,
         case when vis then p.estatus end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end) end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end) end,
         case when vis then p.minuto end,
         -- Pronos aún sin elegir está inscrito: entra en la jornada que se juega.
         coalesce(d.nombre, case when pf.es_ia then (select nombre from actual) end)
  from orden o
  join public.perfiles pf on pf.id = o.usuario_id
  left join public.blobatares b on b.usuario_id = o.usuario_id
  left join public.uep_elecciones el on el.usuario_id = o.usuario_id and el.jornada_id = (select id from jor) and not el.anulada
  left join public.partidos p on p.id = el.partido_id
  left join public.equipos eq on eq.id = el.equipo_id
  cross join lateral (select el.id is not null and (o.usuario_id = (select id from yo) or p.inicia_en <= now()) as vis) v
  -- La jornada de su primera elección en la edición: desde ahí empieza a perder vidas.
  left join lateral (select j.numero, j.nombre from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
                     where e.usuario_id = o.usuario_id and e.edicion_id = (select id from ed) order by j.numero limit 1) d on true
  where o.puesto <= 100 or o.usuario_id = (select id from yo)
  order by o.oficial desc,
           case when not o.oficial then (o.vidas = 0)::int end,
           case when not o.oficial then coalesce(d.numero, (select numero from actual)) end,
           o.puesto, pf.usuario;
$function$;
revoke all on function public.uep_tabla(text) from public, anon, authenticated;
grant execute on function public.uep_tabla(text) to authenticated, service_role;

do $$
declare
  x record; d text;
begin
  for x in select * from (values
    ('public.uep_asegurar_todas()', '  return n;', '  perform public.uep_inscribir_pronos(); return n;'),
    ('public.grupo_uep(uuid, integer)', 'order by coalesce(o.oficial, true) desc, o.puesto, o.usuario)',
      'order by coalesce(o.oficial, true) desc, case when not o.oficial then (coalesce(o.vidas, 1) = 0)::int end, case when not o.oficial then o.desde end, o.puesto, o.usuario)')
  ) as v(funcion, antes, despues) loop
    d := pg_get_functiondef(x.funcion::regprocedure);
    if position(x.despues in d) > 0 then continue; end if;
    if position(x.antes in d) = 0 then raise exception '089: no se encontró el ancla «%» en %', x.antes, x.funcion; end if;
    execute replace(d, x.antes, x.despues);
  end loop;
end $$;

select public.uep_asegurar_todas();

do $$
declare r jsonb := '{}'; v_yo uuid := (select id from public.perfiles where usuario = 'brauliorobles23'); k text; g record;
begin
  perform set_config('request.jwt.claim.sub', v_yo::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_yo, 'role', 'authenticated')::text, true);
  foreach k in array array['nfl','premier','laliga','serie-a','liga-mx'] loop
    r := r || jsonb_build_object(k, (select jsonb_agg(concat_ws(' ', x.usuario, x.desde, x.vidas, case when x.oficial then 'of' end) order by x.n) from (select * , row_number() over () n from public.uep_tabla(k)) x),
      k || '_yo', (select jsonb_build_array(u->'yo'->'en_pie', u->'yo'->'jugadores') from public.uep_liga(k) u));
  end loop;
  for g in select id, nombre from public.grupos where modalidad = 'ultimo_en_pie' loop
    r := r || jsonb_build_object('g ' || g.nombre, (select jsonb_agg(concat_ws(' ', f->>'usuario', f->>'desde', f->>'vidas', f->>'oficial')) from jsonb_array_elements(public.grupo_uep(g.id)->'filas') f));
  end loop;
  perform public.recalcular_uep(t.id) from public.temporadas t where t.vigente;
  r := r || jsonb_build_object('pronos', (select jsonb_agg(jsonb_build_array(edicion_id, vidas, oficial) order by edicion_id) from public.uep_estado where usuario_id = public.pronos_id()),
    'pendientes', (select jsonb_agg(liga) from public.pronos_uep_pendientes(200)), 'segunda', public.uep_inscribir_pronos(),
    'anon', has_function_privilege('anon','public.uep_inscribir_pronos()','execute') or has_function_privilege('authenticated','public.uep_inscribir_pronos()','execute') or has_function_privilege('anon','public.uep_tabla(text)','execute'));
  raise exception 'ENSAYO %', r;
end $$;
