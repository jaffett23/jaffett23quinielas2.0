-- Ensayo de la 092 · Avisar de quien pide entrar a la prueba de Android.
-- Un solo bloque que termina con una excepción a propósito: nada se queda.
do $$
declare
  pasan int := 0; total int := 0; fallas text := ''; r jsonb; v_ana uuid; v_admin uuid; v_correo text := 'ensayo092@gmail.com'; ok boolean;
begin
  select p.id into v_admin from public.perfiles p join public.perfiles_privado pp on pp.id = p.id where pp.es_admin limit 1;
  select p.id into v_ana from public.perfiles p where not p.es_ia and p.id <> v_admin limit 1;
  if v_ana is null or v_admin is null then raise exception 'ENSAYO sin datos para probar'; end if;
  update public.config set valor = '"prueba"' where clave = 'aviso_android';
  delete from public.prueba_android where true;
  insert into public.prueba_android (usuario_id, correo, pedido_en) values (v_ana, v_correo, now() - interval '1 hour');

  r := public.prueba_android_por_avisar();
  total := total + 1; if jsonb_array_length(r -> 'peticiones') = 1 and r #>> '{peticiones,0,correo}' = v_correo and jsonb_array_length(r -> 'a') > 0 then pasan := pasan + 1; else fallas := fallas || ' [1 aparece]'; end if;
  r := public.prueba_android_por_avisar();
  total := total + 1; if jsonb_array_length(r -> 'peticiones') = 1 then pasan := pasan + 1; else fallas := fallas || ' [2 leer no marca]'; end if;
  total := total + 1; if public.prueba_android_avisada(array[v_ana], now() - interval '2 hours') = 0 then pasan := pasan + 1; else fallas := fallas || ' [3 posterior a la lectura]'; end if;
  perform public.prueba_android_avisada(array[v_ana], now()); r := public.prueba_android_por_avisar();
  total := total + 1; if jsonb_array_length(r -> 'peticiones') = 0 then pasan := pasan + 1; else fallas := fallas || ' [4 una sola vez]'; end if;
  -- Cambió de Gmail: vuelve a avisarse
  update public.prueba_android set pedido_en = now() + interval '1 minute' where usuario_id = v_ana; r := public.prueba_android_por_avisar();
  total := total + 1; if jsonb_array_length(r -> 'peticiones') = 1 then pasan := pasan + 1; else fallas := fallas || ' [5 otro correo]'; end if;
  update public.prueba_android set pedido_en = now() - interval '1 hour', agregado_en = now(), avisado_en = null where usuario_id = v_ana; r := public.prueba_android_por_avisar();
  total := total + 1; if jsonb_array_length(r -> 'peticiones') = 0 then pasan := pasan + 1; else fallas := fallas || ' [6 ya agregada]'; end if;

  -- Quien no administra no pasa
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_ana, 'role', 'authenticated', 'aal', 'aal2')::text, true); perform set_config('request.jwt.claim.sub', v_ana::text, true);
  execute 'set local role authenticated';
  ok := false; begin perform public.admin_prueba_android_destino(v_ana); exception when others then ok := true; end;
  execute 'reset role';
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [7 sin rol]'; end if;

  -- Quien administra: destino, enviada y la lista
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true); perform set_config('request.jwt.claim.sub', v_admin::text, true);
  execute 'set local role authenticated';
  r := public.admin_prueba_android_destino(v_ana);
  total := total + 1; if r ->> 'correo' = v_correo then pasan := pasan + 1; else fallas := fallas || ' [8 destino]'; end if;
  r := public.admin_prueba_android();
  total := total + 1; if jsonb_array_length(r -> 'agregadas_lista') = 1 and r #>> '{agregadas_lista,0,instrucciones_en}' is null then pasan := pasan + 1; else fallas := fallas || ' [9 lista]'; end if;
  perform public.admin_prueba_android_enviada(v_ana); r := public.admin_prueba_android();
  total := total + 1; if r #>> '{agregadas_lista,0,instrucciones_en}' is not null then pasan := pasan + 1; else fallas := fallas || ' [10 enviada]'; end if;
  execute 'reset role';
  update public.prueba_android set agregado_en = null where usuario_id = v_ana;
  execute 'set local role authenticated';
  ok := false; begin perform public.admin_prueba_android_destino(v_ana); exception when others then ok := sqlerrm = 'sin_agregar'; end;
  execute 'reset role';
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [11 sin agregar]'; end if;

  raise exception 'ENSAYO 092: pasan % de %.%  Nada se guardó.', pasan, total, case when fallas = '' then ' Todo bien.' else ' FALLAN:' || fallas end;
end $$;
