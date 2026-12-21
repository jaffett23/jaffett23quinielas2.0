-- Ensayo de la 080 · origen de las visitas y la prueba de Android
-- Se corre en el SQL Editor DESPUÉS de aplicar la 080. Un solo bloque que termina con una
-- excepción a propósito: nada de lo que hace se queda (ni los conteos, ni las peticiones, ni el
-- cambio de estado). El mensaje final dice cuántas pruebas pasaron y cuáles fallaron.

do $$
declare
  pasan int := 0; total int := 0; fallas text := '';
  v_admin uuid; v_alguien uuid; v_otra uuid; r jsonb; v_antes int; v_c int; ok boolean;
begin
  select pp.id into v_admin from public.perfiles_privado pp join public.perfiles p on p.id = pp.id where pp.es_admin and not p.es_ia limit 1;
  select pp.id into v_alguien from public.perfiles_privado pp join public.perfiles p on p.id = pp.id
    where not pp.es_admin and not p.es_ia and not pp.cuenta_interna and not pp.es_revision order by p.creado_en limit 1;
  select pp.id into v_otra from public.perfiles_privado pp join public.perfiles p on p.id = pp.id
    where not pp.es_admin and not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.id <> v_alguien order by p.creado_en limit 1;
  if v_admin is null or v_alguien is null or v_otra is null then raise exception 'ENSAYO sin personas para probar'; end if;
  -- El ensayo arranca con el aviso en prueba y sin peticiones de estas dos cuentas.
  update public.config set valor = '"prueba"' where clave = 'aviso_android';
  delete from public.prueba_android where usuario_id in (v_alguien, v_otra);

  -- 1. Una visita válida suma uno; la misma otra vez suma otro (el tope de una al día lo pone la cookie)
  v_antes := coalesce((select n from public.conteo_origen where dia = (now() at time zone 'America/Mexico_City')::date and origen = 'ensayo-080' and evento = 'visita' and detalle = 'pagina'), 0);
  execute 'set local role anon';
  perform public.contar_origen('Ensayo-080', 'visita', 'pagina');
  perform public.contar_origen('ensayo-080', 'visita', 'pagina');
  execute 'reset role';
  total := total + 1;
  if (select n from public.conteo_origen where dia = (now() at time zone 'America/Mexico_City')::date and origen = 'ensayo-080' and evento = 'visita' and detalle = 'pagina') = v_antes + 2
  then pasan := pasan + 1; else fallas := fallas || ' [1 visita]'; end if;

  -- 2. Origen sin forma, evento o detalle desconocidos: error, nada se suma
  total := total + 1; v_c := 0;
  begin perform public.contar_origen('TikTok!', 'visita', 'pagina'); exception when others then if sqlerrm = 'origen_invalido' then v_c := v_c + 1; end if; end;
  begin perform public.contar_origen('tt', 'clic', 'pagina'); exception when others then if sqlerrm = 'evento_invalido' then v_c := v_c + 1; end if; end;
  begin perform public.contar_origen('tt', 'visita', 'web'); exception when others then if sqlerrm = 'detalle_invalido' then v_c := v_c + 1; end if; end;
  begin perform public.contar_origen(repeat('a', 33), 'visita', 'pagina'); exception when others then if sqlerrm = 'origen_invalido' then v_c := v_c + 1; end if; end;
  if v_c = 4 then pasan := pasan + 1; else fallas := fallas || ' [2 formas: ' || v_c || ' de 4]'; end if;

  -- 3. Un alta sin sesión no suma
  total := total + 1;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  perform public.contar_origen('ensayo-080', 'alta', 'web');
  execute 'reset role';
  if not exists (select 1 from public.conteo_origen where origen = 'ensayo-080' and evento = 'alta') then pasan := pasan + 1; else fallas := fallas || ' [3 alta sin sesión]'; end if;

  -- 4. Un alta de una cuenta vieja no suma
  total := total + 1;
  update public.perfiles set creado_en = now() - interval '2 hours' where id = v_alguien;
  update public.perfiles_privado set origen_contado = false where id = v_alguien;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_alguien, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.contar_origen('ensayo-080', 'alta', 'web');
  execute 'reset role';
  if not exists (select 1 from public.conteo_origen where origen = 'ensayo-080' and evento = 'alta') then pasan := pasan + 1; else fallas := fallas || ' [4 cuenta vieja]'; end if;

  -- 5. Un alta recién creada suma UNA vez, aunque se llame dos, y marca la cuenta
  total := total + 1;
  update public.perfiles set creado_en = now() - interval '5 minutes' where id = v_alguien;
  execute 'set local role authenticated';
  perform public.contar_origen('ensayo-080', 'alta', 'web');
  perform public.contar_origen('otra-red', 'alta', 'app_ios');
  execute 'reset role';
  if (select n from public.conteo_origen where origen = 'ensayo-080' and evento = 'alta' and detalle = 'web') = 1
     and not exists (select 1 from public.conteo_origen where origen = 'otra-red')
     and (select origen_contado from public.perfiles_privado where id = v_alguien)
  then pasan := pasan + 1; else fallas := fallas || ' [5 alta una vez]'; end if;

  -- 6. Nadie de fuera lee el conteo; quien no administra lo ve vacío
  total := total + 1;
  execute 'set local role authenticated';
  v_c := (select count(*) from public.conteo_origen);
  execute 'reset role';
  if not has_table_privilege('anon', 'public.conteo_origen', 'select') and v_c = 0 then pasan := pasan + 1; else fallas := fallas || ' [6 lectura: ' || v_c || ']'; end if;

  -- 7. Quien administra sí lo lee
  total := total + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  execute 'set local role authenticated';
  v_c := (select count(*) from public.conteo_origen where origen = 'ensayo-080');
  execute 'reset role';
  if v_c = 2 then pasan := pasan + 1; else fallas := fallas || ' [7 admin lee: ' || v_c || ']'; end if;

  -- 8. Pedir la prueba: correo normalizado y estado «en lista»
  total := total + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_alguien, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.pedir_prueba_android('  Alguien.Prueba@Gmail.com ');
  execute 'reset role';
  if r->>'estado' = 'prueba' and r->>'correo' = 'alguien.prueba@gmail.com' and not (r->>'agregado')::boolean and (r->>'cambios_restantes')::int = 3
  then pasan := pasan + 1; else fallas := fallas || ' [8 pedir: ' || r::text || ']'; end if;

  -- 9. Un correo sin forma no entra
  total := total + 1;
  begin
    execute 'set local role authenticated';
    perform public.pedir_prueba_android('no es correo');
    execute 'reset role';
    fallas := fallas || ' [9 correo malo entró]';
  exception when others then
    execute 'reset role';
    if sqlerrm = 'correo_invalido' then pasan := pasan + 1; else fallas := fallas || ' [9 ' || sqlerrm || ']'; end if;
  end;

  -- 10. Tres cambios de correo como mucho; el mismo correo no cuenta como cambio
  total := total + 1; v_c := 0;
  execute 'set local role authenticated';
  perform public.pedir_prueba_android('alguien.prueba@gmail.com');
  perform public.pedir_prueba_android('b@gmail.com');
  perform public.pedir_prueba_android('c@gmail.com');
  r := public.pedir_prueba_android('d@gmail.com');
  begin perform public.pedir_prueba_android('e@gmail.com'); exception when others then if sqlerrm = 'tope_cambios' then v_c := 1; end if; end;
  execute 'reset role';
  if v_c = 1 and (r->>'cambios_restantes')::int = 0 and r->>'correo' = 'd@gmail.com' then pasan := pasan + 1; else fallas := fallas || ' [10 tope: ' || r::text || ']'; end if;

  -- 11. Nadie ve la petición de otra persona: aviso_android solo trae la tuya, la tabla está cerrada
  total := total + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_otra, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.aviso_android();
  ok := false;
  begin perform 1 from public.prueba_android limit 1; exception when insufficient_privilege then ok := true; end;
  execute 'reset role';
  if r->>'correo' is null and ok and not has_function_privilege('anon', 'public.aviso_android()', 'execute') then pasan := pasan + 1; else fallas := fallas || ' [11 ajena: ' || r::text || ']'; end if;

  -- 12. El panel no abre sin ser admin
  total := total + 1;
  begin
    execute 'set local role authenticated';
    perform public.admin_prueba_android();
    execute 'reset role';
    fallas := fallas || ' [12 no admin entró]';
  exception when others then
    execute 'reset role';
    if sqlerrm like '%no_admin%' then pasan := pasan + 1; else fallas := fallas || ' [12 ' || sqlerrm || ']'; end if;
  end;

  -- 13. Quien administra ve la pendiente, la marca y a la persona se le enciende el paso 2
  total := total + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  execute 'set local role authenticated';
  r := public.admin_prueba_android();
  ok := exists (select 1 from jsonb_array_elements(r->'pendientes') e where e->>'correo' = 'd@gmail.com');
  v_c := public.admin_prueba_android_marcar(array[v_alguien]);
  execute 'reset role';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_alguien, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.aviso_android();
  execute 'reset role';
  if ok and v_c = 1 and (r->>'agregado')::boolean then pasan := pasan + 1; else fallas := fallas || ' [13 marcar: ' || r::text || ']'; end if;

  -- 14. Con la app en Play (tienda) ya no se pide, y las peticiones se borran solas
  total := total + 1; ok := false;
  update public.config set valor = '"tienda"' where clave = 'aviso_android';
  execute 'set local role authenticated';
  begin perform public.pedir_prueba_android('f@gmail.com'); exception when others then ok := sqlerrm = 'prueba_cerrada'; end;
  r := public.aviso_android();
  execute 'reset role';
  if ok and r->>'estado' = 'tienda' and r->>'correo' is null and not exists (select 1 from public.prueba_android) then pasan := pasan + 1; else fallas := fallas || ' [14 tienda]'; end if;

  raise exception 'ENSAYO 080: % de % pruebas pasaron.%', pasan, total, case when fallas = '' then ' Sin fallas.' else ' Fallas:' || fallas end;
end $$;
