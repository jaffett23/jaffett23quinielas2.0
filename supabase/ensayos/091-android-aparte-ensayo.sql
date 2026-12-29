-- Ensayo de la 091 · Android se cuenta aparte.
-- Un solo bloque que termina con una excepción a propósito: nada se queda.
do $$
declare
  pasan int := 0; total int := 0; fallas text := ''; v int; ok boolean; v_ana uuid;
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  select p.id into v_ana from public.perfiles p where not p.es_ia limit 1;
  if v_ana is null then raise exception 'ENSAYO sin datos para probar'; end if;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true); perform set_config('request.jwt.claim.sub', '', true);

  -- 1. Visitas: Android aparte, y lo de antes sigue contando
  execute 'set local role anon';
  perform public.contar_origen('ensayo091', 'visita', 'web_android'); perform public.contar_origen('ensayo091', 'visita', 'web_android');
  perform public.contar_origen('ensayo091', 'visita', 'pagina_android'); perform public.contar_origen('ensayo091', 'visita', 'app_web');
  perform public.contar_origen('ensayo091', 'visita', 'pagina'); perform public.contar_origen('ensayo091', 'visita', 'tienda_apple');
  execute 'reset role';
  total := total + 1;
  if (select jsonb_object_agg(detalle, n) from public.conteo_origen where origen = 'ensayo091')
     = '{"web_android":2,"pagina_android":1,"app_web":1,"pagina":1,"tienda_apple":1}'::jsonb then pasan := pasan + 1; else fallas := fallas || ' [1 visitas]'; end if;

  -- 2. Un detalle inventado, o de alta en una visita, no entra
  v := 0;
  execute 'set local role anon';
  begin perform public.contar_origen('ensayo091', 'visita', 'app_android'); exception when others then if sqlerrm = 'detalle_invalido' then v := v + 1; end if; end;
  begin perform public.contar_origen('ensayo091', 'alta', 'pagina_android'); exception when others then if sqlerrm = 'detalle_invalido' then v := v + 1; end if; end;
  -- 3. El alta sin sesión no suma
  perform public.contar_origen('ensayo091', 'alta', 'web_android');
  execute 'reset role';
  total := total + 1; if v = 2 then pasan := pasan + 1; else fallas := fallas || ' [2 inventado]'; end if;
  total := total + 1; if not exists (select 1 from public.conteo_origen where origen = 'ensayo091' and evento = 'alta') then pasan := pasan + 1; else fallas := fallas || ' [3 alta sin sesión]'; end if;

  -- 4. El alta desde un Android, una vez por cuenta
  update public.perfiles set creado_en = now() where id = v_ana;
  update public.perfiles_privado set origen_contado = false where id = v_ana;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_ana, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', v_ana::text, true);
  execute 'set local role authenticated';
  perform public.contar_origen('ensayo091', 'alta', 'web_android'); perform public.contar_origen('ensayo091', 'alta', 'web_android');
  execute 'reset role';
  total := total + 1; if (select n from public.conteo_origen where origen = 'ensayo091' and evento = 'alta' and detalle = 'web_android') = 1 then pasan := pasan + 1; else fallas := fallas || ' [4 alta]'; end if;

  -- 5 y 6. Los pasos: el nuevo y la plataforma nueva; lo demás igual que antes
  delete from public.conteo_pasos where dia = v_hoy;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true); perform set_config('request.jwt.claim.sub', '', true);
  v := 0;
  execute 'set local role anon';
  perform public.contar_paso('acceso_visto', 'web_android'); perform public.contar_paso('acceso_visto', 'web'); perform public.contar_paso('acceso_visto', 'ios');
  perform public.contar_paso('registro_abierto', 'web'); perform public.contar_paso('recibo', 'android');
  begin perform public.contar_paso('otro', 'web'); exception when others then if sqlerrm = 'paso_invalido' then v := v + 1; end if; end;
  begin perform public.contar_paso('recibo', 'tele'); exception when others then if sqlerrm = 'plataforma_invalida' then v := v + 1; end if; end;
  begin perform 1 from public.conteo_pasos; exception when insufficient_privilege then v := v + 1; end;
  execute 'reset role';
  total := total + 1; if (select count(*) = 5 and sum(n) = 5 from public.conteo_pasos where dia = v_hoy) then pasan := pasan + 1; else fallas := fallas || ' [5 pasos]'; end if;
  total := total + 1; if v = 3 then pasan := pasan + 1; else fallas := fallas || ' [6 candados ' || v || ' de 3]'; end if;

  raise exception 'ENSAYO 091: pasan % de %.%  Nada se guardó.', pasan, total, case when fallas = '' then ' Todo bien.' else ' FALLAN:' || fallas end;
end $$;
