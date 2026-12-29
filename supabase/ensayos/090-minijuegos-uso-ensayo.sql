-- Ensayo de la 090 · minijuegos: cuánta gente y cuánto tiempo.
-- Un solo bloque que termina con una excepción a propósito: nada se queda.
do $$
declare
  pasan int := 0; total int := 0; fallas text := '';
  v_admin uuid; v_ana uuid; v_beto uuid; a jsonb; b jsonb; f public.minijuegos_dias; ok boolean; v_hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  select pp.id into v_admin from public.perfiles_privado pp join public.perfiles p on p.id = pp.id where pp.es_admin and not p.es_ia limit 1;
  select min(id::text)::uuid, max(id::text)::uuid into v_ana, v_beto from (
    select p.id from public.perfiles p join public.perfiles_privado pp on pp.id = p.id
    where not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null and not pp.es_admin limit 2) x;
  if v_admin is null or v_ana = v_beto then raise exception 'ENSAYO sin datos para probar'; end if;
  delete from public.minijuegos_dias;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  a := public.admin_minijuegos();
  total := total + 1; if (a ->> 'personas')::int = 0 and a -> 'modos' = '[]' and jsonb_array_length(a -> 'serie') = 30 and a -> 'desde' = 'null' then pasan := pasan + 1; else fallas := fallas || ' [1 vacío]'; end if;

  -- Ana: dos partidas, una terminada y una a medias; lo viejo se borra al anotar
  insert into public.minijuegos_dias (usuario_id, dia, juego, modo, partidas) values (v_ana, v_hoy - 91, 'ultimo-hilo', 'mira', 1), (v_beto, v_hoy - 8, 'ultimo-hilo', 'mira', 4);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_ana::text, true);
  execute 'set local role authenticated';
  perform public.anotar_minijuego('ultimo-hilo', 'mueve', true, false, 0);
  perform public.anotar_minijuego('ultimo-hilo', 'mueve', false, true, 9);
  perform public.anotar_minijuego('ultimo-hilo', 'mueve', true, false, 0);
  perform public.anotar_minijuego('ultimo-hilo', 'mueve', false, false, 99999);
  perform public.anotar_minijuego('ultimo-hilo', 'mueve', false, false, -5);
  execute 'reset role';
  select * into f from public.minijuegos_dias where usuario_id = v_ana and dia = v_hoy;
  total := total + 1; if f.partidas = 2 and f.terminadas = 1 and f.segundos = 609 then pasan := pasan + 1; else fallas := fallas || ' [2 suma ' || f::text || ']'; end if;
  total := total + 1; if not exists (select 1 from public.minijuegos_dias where usuario_id = v_ana and dia < v_hoy - 90) then pasan := pasan + 1; else fallas := fallas || ' [3 viejo]'; end if;

  execute 'set local role authenticated';
  begin perform public.anotar_minijuego('otro', 'mira', true, false, 0); ok := false; exception when check_violation then ok := true; end;
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [4 juego inventado]'; end if;
  begin perform 1 from public.minijuegos_dias; ok := false; exception when insufficient_privilege then ok := true; end;
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [5 lee directo]'; end if;
  begin perform public.admin_minijuegos(); ok := false; exception when others then ok := true; end;
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [6 panel abierto]'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_beto, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_beto::text, true);
  perform public.anotar_minijuego('ultimo-hilo', 'mira', true, true, 21);
  execute 'reset role';

  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  b := public.admin_minijuegos();
  total := total + 1; if (b ->> 'personas')::int = 2 and (b ->> 'personas_hoy')::int = 2 and (b ->> 'personas_antes')::int = 1 and (b ->> 'partidas')::int = 3 and (b ->> 'partidas_antes')::int = 4
    and (b ->> 'segundos')::int = 630 and (b ->> 'mediana')::int = 315 and (b #>> '{serie,29}')::int = 2 and (b #>> '{serie,21}')::int = 1 and b #>> '{modos,0,modo}' = 'mueve'
    then pasan := pasan + 1; else fallas := fallas || ' [7 cifras ' || b::text || ']'; end if;
  update public.perfiles_privado set cuenta_interna = true where id = v_beto;
  b := public.admin_minijuegos();
  total := total + 1; if (b ->> 'personas')::int = 1 and (b ->> 'personas_antes')::int = 0 then pasan := pasan + 1; else fallas := fallas || ' [8 interna]'; end if;

  perform set_config('request.jwt.claims', '{"role":"anon"}', true); perform set_config('request.jwt.claim.sub', '', true);
  execute 'set local role anon';
  begin perform public.anotar_minijuego('ultimo-hilo', 'mira', true, false, 0); ok := false; exception when insufficient_privilege then ok := true; end;
  execute 'reset role';
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [9 anon]'; end if;
  raise exception 'ENSAYO 090: %/% %', pasan, total, fallas;
end $$;
