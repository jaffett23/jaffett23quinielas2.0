-- Ensayo de la 076 · el tablero del panel y las visitas por día
-- Se corre en el SQL Editor DESPUÉS de aplicar la 076. Todo va en un solo bloque que termina
-- con una excepción a propósito: nada de lo que hace se queda (ni las visitas de prueba). El
-- mensaje final dice cuántas pruebas pasaron y cuáles fallaron.

do $$
declare
  n int := 0; total int := 0; fallas text := '';
  v_admin uuid; v_alguien uuid; v_pronos uuid; r jsonb; antes int; v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_err text;
begin
  select pp.id into v_admin from public.perfiles_privado pp join public.perfiles p on p.id = pp.id where pp.es_admin and not p.es_ia limit 1;
  select pp.id into v_alguien from public.perfiles_privado pp join public.perfiles p on p.id = pp.id
    where not pp.es_admin and not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null limit 1;
  v_pronos := public.pronos_id();
  delete from public.visitas;  -- se deshace al final

  -- 1. La tabla tiene RLS y nadie de fuera la toca directo
  total := total + 1;
  if (select relrowsecurity from pg_class where oid = 'public.visitas'::regclass)
     and not has_table_privilege('authenticated', 'public.visitas', 'select') and not has_table_privilege('authenticated', 'public.visitas', 'insert')
     and not has_table_privilege('anon', 'public.visitas', 'select')
  then n := n + 1; else fallas := fallas || ' [1 tabla cerrada]'; end if;

  -- 2. Permisos: anon no ejecuta ninguna; authenticated sí las dos (la puerta del tablero es admin_ok)
  total := total + 1;
  if not has_function_privilege('anon', 'public.admin_tablero()', 'execute') and not has_function_privilege('anon', 'public.registrar_visita(text)', 'execute')
     and has_function_privilege('authenticated', 'public.admin_tablero()', 'execute') and has_function_privilege('authenticated', 'public.registrar_visita(text)', 'execute')
  then n := n + 1; else fallas := fallas || ' [2 permisos]'; end if;

  -- 3. Una persona abre la app dos veces: una sola fila, con el día de Ciudad de México
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_alguien, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  perform public.registrar_visita('ios');
  perform public.registrar_visita('android');
  execute 'reset role';
  total := total + 1;
  if (select count(*) from public.visitas where usuario_id = v_alguien) = 1
     and (select dia from public.visitas where usuario_id = v_alguien) = v_hoy
     and (select plataforma from public.visitas where usuario_id = v_alguien) = 'ios'
  then n := n + 1; else fallas := fallas || ' [3 una por dia]'; end if;

  -- 4. Una plataforma inventada no entra
  total := total + 1;
  begin
    execute 'set local role authenticated';
    perform public.registrar_visita('consola');
    execute 'reset role';
    fallas := fallas || ' [4 plataforma]';
  exception when others then
    execute 'reset role';
    if sqlerrm like '%plataforma_invalida%' then n := n + 1; else fallas := fallas || ' [4 plataforma: ' || sqlerrm || ']'; end if;
  end;

  -- 5. Sin sesión no anota nada
  perform set_config('request.jwt.claims', '{}', true);
  perform public.registrar_visita('web');
  total := total + 1;
  if (select count(*) from public.visitas) = 1 then n := n + 1; else fallas := fallas || ' [5 sin sesion]'; end if;

  -- 6. Lo de hace más de 90 días se borra al anotar el día nuevo
  insert into public.visitas (usuario_id, dia, plataforma) values (v_admin, v_hoy - 120, 'web'), (v_admin, v_hoy - 30, 'web');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  perform public.registrar_visita('web');
  execute 'reset role';
  total := total + 1;
  if not exists (select 1 from public.visitas where usuario_id = v_admin and dia = v_hoy - 120)
     and exists (select 1 from public.visitas where usuario_id = v_admin and dia = v_hoy - 30)
  then n := n + 1; else fallas := fallas || ' [6 noventa dias]'; end if;

  -- 7. El tablero no se abre sin ser admin
  total := total + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_alguien, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    execute 'set local role authenticated';
    perform public.admin_tablero();
    execute 'reset role';
    fallas := fallas || ' [7 no admin]';
  exception when others then
    execute 'reset role';
    if sqlerrm like '%no_admin%' then n := n + 1; else fallas := fallas || ' [7 no admin: ' || sqlerrm || ']'; end if;
  end;

  -- 8. … ni siendo admin sin el segundo factor
  total := total + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin
    execute 'set local role authenticated';
    perform public.admin_tablero();
    execute 'reset role';
    fallas := fallas || ' [8 segundo factor]';
  exception when others then
    execute 'reset role';
    if sqlerrm like '%falta_segundo_factor%' then n := n + 1; else fallas := fallas || ' [8 segundo factor: ' || sqlerrm || ']'; end if;
  end;

  -- 9. Con rol y segundo factor contesta, con las tres series de 30 días
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  execute 'set local role authenticated';
  r := public.admin_tablero();
  execute 'reset role';
  total := total + 1;
  if r ? 'registradas' and r ? 'activas' and r ? 'predicciones' and r ? 'grupos' and r ? 'juegos' and r ? 'avisos'
     and jsonb_array_length(r -> 'activas' -> 'serie') = 30 and jsonb_array_length(r -> 'predicciones' -> 'serie') = 30
     and jsonb_array_length(r -> 'registradas' -> 'serie') = 30 and (r ->> 'hoy')::date = v_hoy
  then n := n + 1; else fallas := fallas || ' [9 forma]'; end if;

  -- 10. La visita cuenta: quien abrió hoy sale en «hoy», en la semana y en la serie; y desde cuándo hay visitas
  total := total + 1;
  if (r -> 'activas' ->> 'hoy')::int >= 1 and (r -> 'activas' ->> 'semana')::int >= (r -> 'activas' ->> 'hoy')::int
     and (r -> 'activas' -> 'serie' ->> 29)::int = (r -> 'activas' ->> 'hoy')::int
     and (r -> 'activas' ->> 'con_visitas_desde')::date = v_hoy - 30
  then n := n + 1; else fallas := fallas || ' [10 cuenta la visita]'; end if;

  -- 11. Pronos no cuenta aunque «abra» la app
  antes := (r -> 'activas' ->> 'hoy')::int;
  insert into public.visitas (usuario_id, dia, plataforma) values (v_pronos, v_hoy, 'web') on conflict do nothing;
  execute 'set local role authenticated';
  r := public.admin_tablero();
  execute 'reset role';
  total := total + 1;
  if (r -> 'activas' ->> 'hoy')::int = antes then n := n + 1; else fallas := fallas || ' [11 sin pronos]'; end if;

  -- 12. Las registradas cuadran con perfiles, sin Pronos, internas, revisión ni borrados
  total := total + 1;
  if (r -> 'registradas' ->> 'total')::int = (select count(*) from public.perfiles p join public.perfiles_privado pp on pp.id = p.id
        where not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null)
     and (r -> 'registradas' -> 'serie' ->> 29)::int = (r -> 'registradas' ->> 'total')::int
  then n := n + 1; else fallas := fallas || ' [12 registradas]'; end if;

  -- 13. El tablero no escribe: una segunda lectura no cambia las visitas
  total := total + 1;
  antes := (select count(*) from public.visitas);
  execute 'set local role authenticated';
  perform public.admin_tablero();
  execute 'reset role';
  if (select count(*) from public.visitas) = antes then n := n + 1; else fallas := fallas || ' [13 solo lee]'; end if;

  raise exception 'ENSAYO 076: % de % pasaron.%', n, total, case when fallas = '' then ' Sin fallas.' else ' Fallaron:' || fallas end;
end $$;
