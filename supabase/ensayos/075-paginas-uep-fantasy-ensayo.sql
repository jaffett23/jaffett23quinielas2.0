-- Ensayo de la 075 · páginas públicas de Último en pie y Fantasy
-- Se corre en el SQL Editor DESPUÉS de aplicar la 075. Todo va en un solo bloque que termina
-- con una excepción a propósito: nada de lo que hace se queda (ni la elección de prueba de
-- Pronos ni los interruptores apagados). El mensaje final dice cuántas pruebas pasaron.

do $$
declare
  n int := 0; total int := 0; fallas text := '';
  u jsonb; f jsonb; x jsonb;
  v_partido bigint; v_local int; v_jornada int; v_temporada int; v_edicion int;
  v_suma int; v_jug bigint;
begin
  -- 1. anon puede leer las dos
  total := total + 1;
  if has_function_privilege('anon', 'public.uep_publica(text)', 'execute') and has_function_privilege('anon', 'public.fantasy_publica(text)', 'execute')
  then n := n + 1; else fallas := fallas || ' [1 anon]'; end if;

  -- 2. clave falsa, Champions en Último en pie y NFL en Fantasy: null
  total := total + 1;
  if public.uep_publica('no-existe') is null and public.fantasy_publica('no-existe') is null
     and public.uep_publica('champions') is null and public.fantasy_publica('nfl') is null
  then n := n + 1; else fallas := fallas || ' [2 nulls]'; end if;

  -- 3. Las cinco ligas de Último en pie y las cinco de Fantasy contestan
  total := total + 1;
  if (select count(*) from unnest(array['nfl','liga-mx','laliga','premier','serie-a']) c where public.uep_publica(c) is not null) = 5
     and (select count(*) from unnest(array['liga-mx','laliga','premier','serie-a','champions']) c where public.fantasy_publica(c) is not null) = 5
  then n := n + 1; else fallas := fallas || ' [3 diez paginas]'; end if;

  -- 4. Ninguna lleva el id de una persona (ni el de Pronos)
  total := total + 1;
  if not exists (
    select 1 from public.perfiles p,
      unnest(array[public.uep_publica('nfl')::text, public.uep_publica('premier')::text, public.uep_publica('laliga')::text,
                   public.fantasy_publica('premier')::text, public.fantasy_publica('liga-mx')::text]) t
    where position(p.id::text in t) > 0)
  then n := n + 1; else fallas := fallas || ' [4 personas]'; end if;

  -- 5. Pronos: una elección suya en un partido que NO ha empezado no se ve
  select p.id, p.local_id, p.jornada_id, j.temporada_id into v_partido, v_local, v_jornada, v_temporada
  from public.partidos p join public.jornadas j on j.id = p.jornada_id join public.temporadas t on t.id = j.temporada_id
  join public.ligas l on l.id = t.liga_id
  where l.clave = 'premier' and t.vigente and p.jornada_id = public.uep_jornada(t.id) and p.inicia_en > now() and p.estatus = 'programado'
  order by p.inicia_en limit 1;
  v_edicion := public.uep_edicion_actual(v_temporada);
  delete from public.uep_elecciones where usuario_id = public.pronos_id() and jornada_id = v_jornada;
  insert into public.uep_elecciones (usuario_id, temporada_id, jornada_id, partido_id, equipo_id, edicion_id)
  values (public.pronos_id(), v_temporada, v_jornada, v_partido, v_local, v_edicion);
  total := total + 1;
  select x2 into x from jsonb_array_elements(public.uep_publica('premier') -> 'partidos') x2 where (x2 ->> 'id')::bigint = v_partido;
  if x is not null and x -> 'pronos' = 'null'::jsonb then n := n + 1; else fallas := fallas || ' [5 pronos antes]'; end if;

  -- 6. … y sí se ve cuando empieza (se adelanta el partido dentro del ensayo)
  update public.partidos set inicia_en = now() - interval '1 minute' where id = v_partido;
  total := total + 1;
  select x2 into x from jsonb_array_elements(public.uep_publica('premier') -> 'partidos') x2 where (x2 ->> 'id')::bigint = v_partido;
  if (x ->> 'pronos')::int = v_local then n := n + 1; else fallas := fallas || ' [6 pronos despues]'; end if;

  -- 7. La NFL nunca enseña la línea: toda probabilidad es de Fuerza 23
  total := total + 1;
  if not exists (select 1 from jsonb_array_elements(public.uep_publica('nfl') -> 'partidos') y
                 where y -> 'prob' <> 'null'::jsonb and y -> 'prob' ->> 'fuente' <> 'fuerza23')
  then n := n + 1; else fallas := fallas || ' [7 linea]'; end if;

  -- 8. El futbol nunca lee partido_contexto: si un partido tiene prob, es del proveedor
  total := total + 1;
  if not exists (select 1 from unnest(array['liga-mx','laliga','premier','serie-a']) c,
                   jsonb_array_elements(public.uep_publica(c) -> 'partidos') y
                 where y -> 'prob' <> 'null'::jsonb and y -> 'prob' ->> 'fuente' <> 'proveedor')
  then n := n + 1; else fallas := fallas || ' [8 proveedor]'; end if;

  -- 9. Fantasy: un jugador por precio de la edición
  f := public.fantasy_publica('premier');
  total := total + 1;
  if jsonb_array_length(f -> 'jugadores') = (select count(*) from public.fantasy_precios fp join public.fantasy_jugadores j on j.id = fp.jugador_id and j.activo
                                             join public.temporadas t on t.id = fp.temporada_id join public.ligas l on l.id = t.liga_id
                                             where l.clave = 'premier' and t.vigente)
  then n := n + 1; else fallas := fallas || ' [9 jugadores]'; end if;

  -- 10. Fantasy: los puntos de referencia son la suma de sus cifras en esa jornada
  v_jug := (f -> 'jugadores' -> 0 ->> 0)::bigint;
  select sum(c.puntos) into v_suma from public.fantasy_cifras c join public.partidos p on p.id = c.partido_id
  join public.jornadas j on j.id = p.jornada_id join public.temporadas t on t.id = j.temporada_id join public.ligas l on l.id = t.liga_id
  where c.jugador_id = v_jug and l.clave = 'premier' and t.vigente and j.numero = (f -> 'referencia' ->> 'numero')::int and c.minutos > 0;
  total := total + 1;
  if (f -> 'jugadores' -> 0 -> 5) = to_jsonb(v_suma) or (v_suma is null and f -> 'jugadores' -> 0 -> 5 = 'null'::jsonb)
  then n := n + 1; else fallas := fallas || ' [10 puntos]'; end if;

  -- 11. Liga MX antes de su primera jornada: referencia del torneo anterior, rotulada
  total := total + 1;
  if (public.fantasy_publica('liga-mx') -> 'referencia' ->> 'de_esta_edicion')::boolean = false
     and public.fantasy_publica('liga-mx') -> 'abierta' ->> 'numero' = '1'
  then n := n + 1; else fallas := fallas || ' [11 liga mx]'; end if;

  -- 12. Presupuesto y tope por equipo salen de la regla
  total := total + 1;
  if (f -> 'reglas' ->> 'presupuesto')::int = public.fantasy_regla('presupuesto_inicial') and (f -> 'reglas' ->> 'por_equipo')::int = 3
  then n := n + 1; else fallas := fallas || ' [12 reglas]'; end if;

  -- 13. Con la mecánica apagada, las páginas no reciben nada
  update public.funciones_activas set activa = false where clave in ('ultimo_en_pie', 'fantasy') and pais_codigo is null;
  total := total + 1;
  if public.uep_publica('premier') is null and public.fantasy_publica('premier') is null
  then n := n + 1; else fallas := fallas || ' [13 apagado]'; end if;

  raise exception 'ENSAYO 075: % de % bien%', n, total, case when fallas = '' then '' else ' · fallan:' || fallas end;
end $$;
