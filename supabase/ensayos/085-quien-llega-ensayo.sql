-- Ensayo de la 085 · quien llega: pasos, contador sin nombres y embudo
-- Se corre en el SQL Editor DESPUÉS de aplicar la 085. Un solo bloque que termina con una excepción
-- a propósito: nada se queda (ni las dos cuentas inventadas, ni la jornada 99, ni el interruptor).
-- La prueba 9 supone que la Liga MX no ha empezado su Clausura (antes del 8 de enero de 2027).

do $$
declare
  pasan int := 0; total int := 0; fallas text := '';
  v_ana uuid := gen_random_uuid(); v_beto uuid := gen_random_uuid(); v_admin uuid;
  v_temp int; v_liga smallint; v_jor int; v_eq int[]; v_p bigint[] := '{}'; v_id bigint;
  r jsonb; v_c int; ok boolean; v_n0 int; v_e0 jsonb; v_e1 jsonb; i int;
begin
  select pp.id into v_admin from public.perfiles_privado pp join public.perfiles p on p.id = pp.id where pp.es_admin and not p.es_ia limit 1;
  select t.id, t.liga_id into v_temp, v_liga from public.temporadas t join public.ligas l on l.id = t.liga_id where l.clave = 'premier' and t.vigente;
  select array_agg(id) into v_eq from (select id from public.equipos where liga_id = v_liga order by id limit 8) x;
  if v_admin is null or v_temp is null or cardinality(v_eq) < 8 then raise exception 'ENSAYO sin datos para probar'; end if;

  update public.funciones_activas set activa = false where clave = 'ritmo';
  update public.funciones_activas set activa = true where clave = 'ultimo_en_pie';
  -- Una jornada propia de cuatro partidos, los más próximos de su liga.
  insert into public.jornadas (temporada_id, numero, nombre, tipo) values (v_temp, 99, 'Ensayo 085', 'regular') returning id into v_jor;
  for i in 1..4 loop
    insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en, estatus)
    values (v_jor, v_liga, v_eq[2 * i - 1], v_eq[2 * i], now() + make_interval(secs => 20 * i), 'programado') returning id into v_id;
    v_p := v_p || v_id;
  end loop;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  v_e0 := public.admin_embudo();

  insert into auth.users (id, email) values (v_ana, 'ensayo-085-a@example.com'), (v_beto, 'ensayo-085-b@example.com');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_ana::text, true);
  execute 'set local role authenticated';
  perform public.crear_perfil('ensayo085a', 'MX', '1990-01-01');

  -- 1. Apagado: no empieza nada y conserva las ligas de siempre
  ok := public.ritmo_empezar(); r := public.mi_ritmo();
  execute 'reset role';
  total := total + 1;
  if not ok and not (r ->> 'activo')::boolean and exists (select 1 from public.ligas_usuario where usuario_id = v_ana) then pasan := pasan + 1; else fallas := fallas || ' [1 apagado]'; end if;

  -- 2. Encendido: empieza sin ligas y con cero marcadores; la segunda llamada no repite
  update public.funciones_activas set activa = true where clave = 'ritmo';
  execute 'set local role authenticated';
  ok := public.ritmo_empezar(); r := public.mi_ritmo();
  ok := ok and not public.ritmo_empezar();
  execute 'reset role';
  total := total + 1;
  if ok and (r ->> 'activo')::boolean and (r ->> 'marcadores')::int = 0 and r -> 'liga' = 'null' and not exists (select 1 from public.ligas_usuario where usuario_id = v_ana)
  then pasan := pasan + 1; else fallas := fallas || ' [2 empieza ' || coalesce(r::text, '') || ']'; end if;

  -- 3. Los partidos: una entrada por liga, tres como mucho y todos abiertos; la nuestra va primero
  execute 'set local role authenticated'; r := public.ritmo_partidos(); execute 'reset role';
  total := total + 1;
  select bool_and(jsonb_array_length(x -> 'partidos') between 1 and 3) and count(*) = count(distinct x ->> 'clave') into ok from jsonb_array_elements(r) x;
  if ok and r -> 0 ->> 'clave' = 'premier' and jsonb_array_length(r -> 0 -> 'partidos') = 3 and (r #>> '{0,partidos,0,partido_id}')::bigint = v_p[1] then pasan := pasan + 1; else fallas := fallas || ' [3 partidos]'; end if;

  -- 4. Tres guardados: falta uno de su jornada y la liga es la del primero
  execute 'set local role authenticated';
  for i in 1..3 loop perform public.guardar_prediccion(v_p[i], 2::smallint, 0::smallint); end loop;
  r := public.mi_ritmo();
  execute 'reset role';
  total := total + 1;
  if (r ->> 'marcadores')::int = 3 and (r ->> 'faltan')::int = 1 and r ->> 'liga' = 'premier' and r -> 'primero' is not null and r -> 'resultado' = 'null' then pasan := pasan + 1; else fallas := fallas || ' [4 tres ' || r::text || ']'; end if;

  -- 5. «Ahora no» se anota una vez y solo para el 3 y el 4
  execute 'set local role authenticated';
  perform public.ritmo_saltar(3); perform public.ritmo_saltar(3); r := public.mi_ritmo(); v_c := 0;
  begin perform public.ritmo_saltar(1); exception when others then if sqlerrm = 'paso_invalido' then v_c := 1; end if; end;
  execute 'reset role';
  total := total + 1;
  if r -> 'saltos' = '[3]' and v_c = 1 then pasan := pasan + 1; else fallas := fallas || ' [5 saltar]'; end if;

  -- 6. Termina su primer partido: sale el resultado con sus puntos
  update public.partidos set inicia_en = now() - interval '2 hours', estatus = 'final', goles_local = 2, goles_visitante = 1 where id = v_p[1];
  perform public.calificar();
  execute 'set local role authenticated'; r := public.mi_ritmo(); execute 'reset role';
  total := total + 1;
  if (r #>> '{resultado,partido_id}')::bigint = v_p[1] and (r #>> '{resultado,pts_local}')::int = 1 and (r #>> '{resultado,pts_visitante}')::int = 0
     and (r #>> '{resultado,pts_resultado}')::int = 1 and (r #>> '{resultado,total}')::int = 2 and (r ->> 'activo')::boolean
  then pasan := pasan + 1; else fallas := fallas || ' [6 resultado ' || r::text || ']'; end if;

  -- 7. «Ver todo»: se abre, recibe ligas si no tiene, y el resultado sigue pendiente hasta ver el recibo
  execute 'set local role authenticated';
  perform public.ritmo_todo(); r := public.mi_ritmo();
  ok := not (r ->> 'activo')::boolean and r -> 'resultado' <> 'null';
  perform public.ritmo_recibo(); r := public.mi_ritmo();
  execute 'reset role';
  total := total + 1;
  if ok and r -> 'resultado' = 'null' and exists (select 1 from public.ligas_usuario where usuario_id = v_ana) then pasan := pasan + 1; else fallas := fallas || ' [7 ver todo]'; end if;

  -- 8. Quien ya tenía cuenta no entra a los pasos
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_beto, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_beto::text, true);
  execute 'set local role authenticated'; perform public.crear_perfil('ensayo085b', 'MX', '1990-01-01'); execute 'reset role';
  update public.perfiles set creado_en = now() - interval '2 hours' where id = v_beto;
  execute 'set local role authenticated'; ok := public.ritmo_empezar(); r := public.mi_ritmo(); execute 'reset role';
  total := total + 1;
  if not ok and not (r ->> 'activo')::boolean then pasan := pasan + 1; else fallas := fallas || ' [8 cuenta vieja]'; end if;

  -- 9. Último en pie se ofrece en una liga donde entra a competir
  update public.perfiles set creado_en = now() where id = v_beto;
  execute 'set local role authenticated'; ok := public.ritmo_empezar(); r := public.mi_ritmo(); execute 'reset role';
  total := total + 1;
  if ok and r #>> '{uep,clave}' = 'liga-mx' then pasan := pasan + 1; else fallas := fallas || ' [9 uep ' || coalesce(r ->> 'uep', 'nada') || ']'; end if;

  -- 10. El contador suma sin sesión y rechaza lo que no conoce
  perform set_config('request.jwt.claims', '{"role":"anon"}', true); perform set_config('request.jwt.claim.sub', '', true);
  v_n0 := coalesce((select n from public.conteo_pasos where dia = (now() at time zone 'America/Mexico_City')::date and paso = 'registro_abierto' and plataforma = 'web'), 0);
  v_c := 0;
  execute 'set local role anon';
  perform public.contar_paso('registro_abierto', 'web'); perform public.contar_paso('registro_abierto', 'web');
  begin perform public.contar_paso('otro', 'web'); exception when others then if sqlerrm = 'paso_invalido' then v_c := v_c + 1; end if; end;
  begin perform public.contar_paso('recibo', 'tele'); exception when others then if sqlerrm = 'plataforma_invalida' then v_c := v_c + 1; end if; end;
  begin perform public.contar_paso(null, null); exception when others then v_c := v_c + 1; end;
  begin perform 1 from public.conteo_pasos; exception when insufficient_privilege then v_c := v_c + 1; end;
  begin perform public.mi_ritmo(); exception when insufficient_privilege then v_c := v_c + 1; end;
  execute 'reset role';
  total := total + 1;
  if v_c = 5 and (select n from public.conteo_pasos where dia = (now() at time zone 'America/Mexico_City')::date and paso = 'registro_abierto' and plataforma = 'web') = v_n0 + 2
  then pasan := pasan + 1; else fallas := fallas || ' [10 contador ' || v_c || ' de 5]'; end if;

  -- 11. El embudo cuenta a las dos cuentas nuevas; solo quien jugó y volvió otro día suma en «juega y vuelve»
  update public.perfiles set creado_en = now() - interval '1 day' where id in (v_ana, v_beto);
  update public.predicciones set creado_en = now() - interval '23 hours' where usuario_id = v_ana;
  insert into public.visitas (usuario_id, dia, plataforma) values (v_ana, (now() at time zone 'America/Mexico_City')::date, 'web') on conflict do nothing;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  execute 'set local role authenticated'; v_e1 := public.admin_embudo(); execute 'reset role';
  total := total + 1;
  select coalesce(sum((x ->> 'nuevas')::int), 0) * 1000 + coalesce(sum((x ->> 'pronto')::int), 0) * 100 + coalesce(sum((x ->> 'volvieron')::int), 0) * 10 + coalesce(sum((x ->> 'juega_y_vuelve')::int), 0)
    into v_n0 from jsonb_array_elements(v_e0 -> 'semanas') x;
  select sum((x ->> 'nuevas')::int) * 1000 + sum((x ->> 'pronto')::int) * 100 + sum((x ->> 'volvieron')::int) * 10 + sum((x ->> 'juega_y_vuelve')::int)
    into v_c from jsonb_array_elements(v_e1 -> 'semanas') x;
  if v_c - v_n0 = 2111 and (v_e1 #>> '{pasos,registro_abierto}')::int >= 2 then pasan := pasan + 1; else fallas := fallas || ' [11 embudo ' || (v_c - v_n0) || ']'; end if;

  -- 12. Quien no administra no lee el embudo
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_ana::text, true);
  total := total + 1; ok := false;
  execute 'set local role authenticated';
  begin perform public.admin_embudo(); exception when others then ok := true; end;
  execute 'reset role';
  if ok then pasan := pasan + 1; else fallas := fallas || ' [12 permiso]'; end if;

  raise exception 'ENSAYO 085: % de % pasan.%', pasan, total, case when fallas = '' then ' Sin fallas. Nada se guardó.' else ' Fallan:' || fallas end;
end $$;
