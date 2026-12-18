-- Ensayo de la 078 · seis mejoras del panel
-- Se corre en el SQL Editor DESPUÉS de aplicar la 078. Todo va en un solo bloque que termina
-- con una excepción a propósito: nada de lo que hace se queda (ni las piezas ni los consumos de
-- prueba). El mensaje final dice cuántas pruebas pasaron y cuáles fallaron.

do $$
declare
  n int := 0; total int := 0; fallas text := '';
  v_admin uuid; v_alguien uuid; r jsonb; t jsonb; l jsonb; v_id int; v_gorra int; v_gastado numeric; v_inc int;
  ok boolean;
begin
  select pp.id into v_admin from public.perfiles_privado pp join public.perfiles p on p.id = pp.id where pp.es_admin and not p.es_ia limit 1;
  select pp.id into v_alguien from public.perfiles_privado pp join public.perfiles p on p.id = pp.id
    where not pp.es_admin and not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null limit 1;
  select id into v_gorra from public.articulos where clave = 'gorra';

  -- 1. Las tablas nuevas tienen RLS y nadie de fuera las toca
  total := total + 1;
  if (select bool_and(relrowsecurity) from pg_class where oid in ('public.ia_consumo'::regclass, 'public.resumenes_enviados'::regclass))
     and not has_table_privilege('authenticated', 'public.ia_consumo', 'select') and not has_table_privilege('anon', 'public.ia_consumo', 'select')
     and not has_table_privilege('authenticated', 'public.resumenes_enviados', 'insert')
  then n := n + 1; else fallas := fallas || ' [1 tablas cerradas]'; end if;

  -- 2. Permisos: lo del servidor no lo ejecuta nadie de fuera; anon solo piezas_extra
  total := total + 1;
  if not has_function_privilege('authenticated', 'public.pronos_anotar_consumo(text,text,integer,integer,integer,integer,text)', 'execute')
     and not has_function_privilege('authenticated', 'public.resumen_diario()', 'execute')
     and not has_function_privilege('authenticated', 'public.resumen_marcar(integer)', 'execute')
     and not has_function_privilege('authenticated', 'public.tablero_datos()', 'execute')
     and has_function_privilege('service_role', 'public.pronos_anotar_consumo(text,text,integer,integer,integer,integer,text)', 'execute')
     and has_function_privilege('service_role', 'public.resumen_diario()', 'execute')
     and not has_function_privilege('anon', 'public.admin_lista_cuentas(text,text,integer,text)', 'execute')
     and not has_function_privilege('anon', 'public.admin_pieza_crear(text,text,text,integer,text,text,text,jsonb,jsonb,text)', 'execute')
     and has_function_privilege('anon', 'public.piezas_extra()', 'execute')
  then n := n + 1; else fallas := fallas || ' [2 permisos]'; end if;

  -- 3. El costo de una llamada sale del precio por millón de config
  v_gastado := public.pronos_gastado_mes();
  r := public.pronos_anotar_consumo('razones', 'claude-opus-5-5', 1000000, 100000, 0, 0, 'ensayo');
  total := total + 1;
  if (r->>'costo')::numeric = 6 and public.pronos_gastado_mes() = v_gastado + 6 then n := n + 1; else fallas := fallas || ' [3 costo: ' || r::text || ']'; end if;

  -- 4. Al pasar el tope, la voz ya no puede
  update public.config set valor = jsonb_set(valor, '{presupuesto_usd}', to_jsonb(public.pronos_gastado_mes() + 1)) where clave = 'pronos_consumo';
  total := total + 1;
  ok := (public.pronos_presupuesto()->>'puede')::boolean;
  r := public.pronos_anotar_consumo('resumen', 'claude-opus-5-5', 0, 100000, 0, 0, null);
  if ok and not (r->>'puede')::boolean and (r->>'pct')::numeric >= 100 then n := n + 1; else fallas := fallas || ' [4 tope: ' || r::text || ']'; end if;

  -- 5. La campana: casos, incidencias y el aviso de Pronos; la insignia lo cuenta
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  execute 'set local role authenticated';
  r := public.admin_campana();
  v_inc := (public.admin_estado()->>'incidencias')::int;
  execute 'reset role';
  total := total + 1;
  if r ? 'casos' and r ? 'incidencias' and r->'pronos' is not null and jsonb_typeof(r->'pronos') = 'object'
     and v_inc = (select count(*) from public.incidencias()) + 1
     and (r->>'casos_total')::int = (select count(*) from public.reportes where atendido_en is null)
  then n := n + 1; else fallas := fallas || ' [5 campana]'; end if;

  -- 6. Ni la campana ni la lista se abren sin ser admin con segundo factor
  total := total + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_alguien, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    execute 'set local role authenticated';
    perform public.admin_lista_cuentas('todas', 'ultima', 1, null);
    execute 'reset role';
    fallas := fallas || ' [6 no admin]';
  exception when others then
    execute 'reset role';
    if sqlerrm like '%no_admin%' then n := n + 1; else fallas := fallas || ' [6 no admin: ' || sqlerrm || ']'; end if;
  end;

  -- 7. El tablero del panel no cambió: admin_tablero = tablero_datos
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  execute 'set local role authenticated';
  t := public.admin_tablero();
  l := public.admin_lista_cuentas('activas_7', 'ultima', 1, null);
  execute 'reset role';
  total := total + 1;
  if t = public.tablero_datos() then n := n + 1; else fallas := fallas || ' [7 tablero]'; end if;

  -- 8. Las cuentas cuadran con las tarjetas del tablero
  total := total + 1;
  if (l->'conteos'->>'todas')::int = (t->'registradas'->>'total')::int
     and (l->'conteos'->>'activas_7')::int = (t->'activas'->>'semana')::int
     and (l->'conteos'->>'activas_hoy')::int = (t->'activas'->>'hoy')::int
     and (l->'conteos'->>'activas_30')::int = (t->'activas'->>'mes')::int
     and (l->'conteos'->>'no_volvieron')::int = (t->'activas'->>'semana_antes')::int - (t->'activas'->>'vuelven')::int
     and (l->'conteos'->>'uep')::int = (t->'juegos'->>'uep')::int
     and (l->'conteos'->>'fantasy')::int = (t->'juegos'->>'fantasy')::int
     and (l->'conteos'->>'sin_avisos')::int = (t->'registradas'->>'total')::int - (t->'avisos'->>'personas')::int
     and (l->>'total')::int = (l->'conteos'->>'activas_7')::int
     and jsonb_array_length(l->'filas') = least((l->>'total')::int, 48)
  then n := n + 1; else fallas := fallas || ' [8 cuadran: ' || (l->'conteos')::text || ']'; end if;

  -- 9. Un filtro inventado no pasa
  total := total + 1;
  begin
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    perform public.admin_lista_cuentas('todo; drop table x', 'ultima', 1, null);
    execute 'reset role';
    fallas := fallas || ' [9 filtro]';
  exception when others then
    execute 'reset role';
    if sqlerrm like '%filtro_invalido%' then n := n + 1; else fallas := fallas || ' [9 filtro: ' || sqlerrm || ']'; end if;
  end;

  -- 10. Una pieza nueva por recolor nace apagada y se dibuja para todos
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  execute 'set local role authenticated';
  v_id := public.admin_pieza_crear('gorra_ensayo', 'cabeza', 'comun', 60, 'Gorra de ensayo', 'Test cap', 'gorra', '{"#ef3093": "#9be15d"}'::jsonb, null, 'Ensayo de la 078, se deshace');
  execute 'reset role';
  total := total + 1;
  if (select not activo and tipo = 'cabeza' and colores = '{"#EF3093": "#9BE15D"}'::jsonb and creada_por = v_admin from public.articulos where id = v_id)
     and exists (select 1 from jsonb_array_elements(public.piezas_extra()) e where e->>'clave' = 'gorra_ensayo' and e->>'base' = 'gorra')
     and exists (select 1 from public.auditoria where accion = 'pieza_creada' and detalle->>'articulo' = 'gorra_ensayo')
  then n := n + 1; else fallas := fallas || ' [10 recolor]'; end if;

  -- 11. Un dibujo con código no entra (la última red de la base)
  total := total + 1;
  begin
    execute 'set local role authenticated';
    perform public.admin_pieza_crear('mala_ensayo', 'fondo', 'raro', 250, 'Mala', 'Bad', null, null,
      jsonb_build_object('svg', '<circle r="3"/><script>alert(1)</script>', 'capa', 'fon', 'ancla', 'fijo'), 'Ensayo de la 078, se deshace');
    execute 'reset role';
    fallas := fallas || ' [11 dibujo malo]';
  exception when others then
    execute 'reset role';
    if sqlerrm like '%articulos_dibujo%' then n := n + 1; else fallas := fallas || ' [11 dibujo malo: ' || sqlerrm || ']'; end if;
  end;

  -- 12. Un dibujo limpio sí entra
  execute 'set local role authenticated';
  v_id := public.admin_pieza_crear('estrella_ensayo', 'mano', 'raro', 250, 'Estrella de ensayo', 'Test star', null, null,
    jsonb_build_object('svg', '<circle cx="100" cy="80" r="6" fill="#FFC53D"/>', 'capa', 'del', 'ancla', 'mano_der'), 'Ensayo de la 078, se deshace');
  execute 'reset role';
  total := total + 1;
  if (select dibujo->>'ancla' = 'mano_der' and base is null from public.articulos where id = v_id) then n := n + 1; else fallas := fallas || ' [12 dibujo limpio]'; end if;

  -- 13. Los candados de crear: base de otra ranura, la vida, base y dibujo juntos, clave repetida, colores
  total := total + 1;
  ok := true;
  declare
    casos text[][] := array[
      array['x_ensayo1', 'cara', 'gorra', 'ranura_de_la_base'],
      array['x_ensayo2', 'cabeza', 'vida_extra', 'base_invalida'],
      array['gorra_ensayo', 'cabeza', 'gorra', 'clave_repetida'],
      array['x_ensayo3', 'cabeza', 'gorra_ensayo', 'base_invalida']];
    c text[];
  begin
    foreach c slice 1 in array casos loop
      begin
        execute 'set local role authenticated';
        perform public.admin_pieza_crear(c[1], c[2], 'comun', 60, 'Prueba', 'Test', c[3], '{"#EF3093": "#000000"}'::jsonb, null, 'Ensayo de la 078, se deshace');
        execute 'reset role';
        ok := false; fallas := fallas || ' [13 ' || c[4] || ' pasó]';
      exception when others then
        execute 'reset role';
        if sqlerrm not like '%' || c[4] || '%' then ok := false; fallas := fallas || ' [13 ' || c[4] || ': ' || sqlerrm || ']'; end if;
      end;
    end loop;
    begin
      execute 'set local role authenticated';
      perform public.admin_pieza_crear('x_ensayo4', 'cabeza', 'comun', 60, 'Prueba', 'Test', 'gorra', '{"#EF3093": "rojo"}'::jsonb, null, 'Ensayo de la 078, se deshace');
      execute 'reset role'; ok := false; fallas := fallas || ' [13 colores pasó]';
    exception when others then execute 'reset role'; if sqlerrm not like '%colores_invalidos%' then ok := false; fallas := fallas || ' [13 colores: ' || sqlerrm || ']'; end if;
    end;
    begin
      execute 'set local role authenticated';
      perform public.admin_pieza_crear('x_ensayo5', 'cabeza', 'comun', 60, 'Prueba', 'Test', 'gorra', '{"#EF3093": "#000000"}'::jsonb,
        jsonb_build_object('svg', '<circle r="3"/>', 'capa', 'del', 'ancla', 'fijo'), 'Ensayo de la 078, se deshace');
      execute 'reset role'; ok := false; fallas := fallas || ' [13 base y dibujo pasó]';
    exception when others then execute 'reset role'; if sqlerrm not like '%base_o_dibujo%' then ok := false; fallas := fallas || ' [13 base y dibujo: ' || sqlerrm || ']'; end if;
    end;
  end;
  if ok then n := n + 1; end if;

  -- 14. Editar: nombre, rareza y orden de una del código; colores solo de un recolor
  execute 'set local role authenticated';
  perform public.admin_pieza_editar(v_gorra, 'Ensayo de la 078, se deshace', 'Gorra clásica', 'Classic cap', 'raro', 3, null, null);
  execute 'reset role';
  total := total + 1;
  ok := (select nombre_es = 'Gorra clásica' and nombre_en = 'Classic cap' and rareza = 'raro' and orden = 3 from public.articulos where id = v_gorra);
  begin
    execute 'set local role authenticated';
    perform public.admin_pieza_editar(v_gorra, 'Ensayo de la 078, se deshace', null, null, null, null, '{"#EF3093": "#000000"}'::jsonb, null);
    execute 'reset role'; ok := false;
  exception when others then execute 'reset role'; if sqlerrm not like '%colores_sin_base%' then ok := false; end if;
  end;
  if ok then n := n + 1; else fallas := fallas || ' [14 editar]'; end if;

  -- 15. Con alguien que ya la tiene, los colores no se cambian
  insert into public.inventario (usuario_id, articulo_id) select v_alguien, id from public.articulos where clave = 'gorra_ensayo';
  total := total + 1;
  v_id := (select id from public.articulos where clave = 'gorra_ensayo');
  begin
    execute 'set local role authenticated';
    perform public.admin_pieza_editar(v_id, 'Ensayo de la 078, se deshace', null, null, null, null, '{"#EF3093": "#000000"}'::jsonb, null);
    execute 'reset role';
    fallas := fallas || ' [15 ya la tienen]';
  exception when others then
    execute 'reset role';
    if sqlerrm like '%ya_la_tienen%' then n := n + 1; else fallas := fallas || ' [15 ya la tienen: ' || sqlerrm || ']'; end if;
  end;

  -- 16. Encendida, sale en la tienda de la app con su nombre
  v_id := (select id from public.articulos where clave = 'gorra_ensayo');
  execute 'set local role authenticated';
  perform public.admin_articulo_cambiar(v_id, 'Ensayo de la 078, se deshace', null, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_alguien, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  r := public.tienda_abierta();
  execute 'reset role';
  total := total + 1;
  if exists (select 1 from jsonb_array_elements(r->'articulos') e where e->>'clave' = 'gorra_ensayo' and e->'nombre'->>'es' = 'Gorra de ensayo' and e->'nombre'->>'en' = 'Test cap' and (e->>'tengo')::boolean)
     and exists (select 1 from jsonb_array_elements(r->'articulos') e where e->>'clave' = 'gorra' and e->'nombre'->>'es' = 'Gorra clásica')
  then n := n + 1; else fallas := fallas || ' [16 tienda]'; end if;

  -- 17. El correo sale una sola vez al día y lleva la dirección de config
  delete from public.resumenes_enviados;
  total := total + 1;
  if public.resumen_marcar(1) and not public.resumen_marcar(1)
     and (public.resumen_diario()->'config'->'a') ? 'braulio.rl@jaffett23.com'
     and public.resumen_diario() ?& array['tablero', 'casos', 'incidencias', 'cupo', 'pronos']
  then n := n + 1; else fallas := fallas || ' [17 correo]'; end if;

  raise exception 'ENSAYO 078: % de % pasaron.%', n, total, case when fallas = '' then ' Sin fallas.' else ' Fallaron:' || fallas end;
end $$;
