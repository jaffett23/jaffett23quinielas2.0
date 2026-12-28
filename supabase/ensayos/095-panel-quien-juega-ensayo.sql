-- Ensayo de la 095 · quiénes jugaron los minijuegos.
-- Un solo bloque que termina con una excepción a propósito: nada se queda.
do $$
declare
  pasan int := 0; total int := 0; fallas text := ''; ok boolean; g jsonb; c jsonb; f jsonb;
  v_admin uuid; v_otro uuid; v_hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  select pp.id into v_admin from public.perfiles_privado pp where pp.es_admin limit 1;
  select p.id into v_otro from public.perfiles p join public.perfiles_privado pp on pp.id = p.id
    where not pp.es_admin and not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null limit 1;
  if v_admin is null or v_otro is null then raise exception 'ENSAYO 095: faltan cuentas'; end if;

  -- 1 · sin sesión de administración no contesta
  perform set_config('request.jwt.claim.sub', v_otro::text, true), set_config('request.jwt.claims', json_build_object('sub', v_otro, 'aal', 'aal2')::text, true);
  total := total + 1; ok := false;
  begin perform public.admin_minijuegos_gente(); exception when others then ok := true; end;
  if ok then pasan := pasan + 1; else fallas := fallas || ' 1'; end if;

  perform set_config('request.jwt.claim.sub', v_admin::text, true), set_config('request.jwt.claims', json_build_object('sub', v_admin, 'aal', 'aal2')::text, true);
  delete from public.minijuegos_dias where usuario_id = v_otro;
  insert into public.minijuegos_dias values (v_otro, v_hoy, 'ultimo-hilo', 'mira', 2, 2, 20), (v_otro, v_hoy - 6, 'ultimo-hilo', 'tiros', 4900, 3, 40),
    (v_otro, v_hoy - 7, 'ultimo-hilo', 'mueve', 100, 1, 9);
  g := public.admin_minijuegos_gente(); c := public.admin_minijuegos(); f := g->'filas'->0;

  -- 2 · suma sus partidas y su tiempo de 7 días, sin el octavo
  total := total + 1; if f->>'id' = v_otro::text and (f->>'partidas')::int = 4902 and (f->>'segundos')::int = 60 then pasan := pasan + 1; else fallas := fallas || ' 2'; end if;
  -- 3 · los modos, el más jugado primero
  total := total + 1; if f->'modos' = '[{"modo":"tiros","partidas":4900},{"modo":"mira","partidas":2}]'::jsonb then pasan := pasan + 1; else fallas := fallas || ' 3'; end if;
  -- 4 · la lista y las tarjetas dicen lo mismo
  total := total + 1; if g->'total' = c->'personas' and (select sum((x->>'partidas')::int) from jsonb_array_elements(g->'filas') x) = (c->>'partidas')::int then pasan := pasan + 1; else fallas := fallas || ' 4'; end if;
  -- 5 · una cuenta interna no sale
  update public.perfiles_privado set cuenta_interna = true where id = v_otro;
  g := public.admin_minijuegos_gente();
  total := total + 1; if not exists (select 1 from jsonb_array_elements(g->'filas') x where x->>'id' = v_otro::text) then pasan := pasan + 1; else fallas := fallas || ' 5'; end if;

  raise exception 'ENSAYO 095: %/% %', pasan, total, case when fallas = '' then '' else ' · fallan' || fallas end;
end $$;
