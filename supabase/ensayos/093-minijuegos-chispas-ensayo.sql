-- Ensayo de la 093 · 5 Chispas por la primera victoria del día.
-- Un solo bloque que termina con una excepción a propósito: nada se queda.
do $$
declare
  pasan int := 0; total int := 0; fallas text := ''; ok boolean; r jsonb; r2 jsonb; p uuid; q uuid; antes int; despues int;
  v_ana uuid; v_beto uuid; v_nom text;
  v_dia text := 'ultimo-hilo:' || (now() at time zone 'America/Mexico_City')::date;
begin
  select min(id::text)::uuid, max(id::text)::uuid into v_ana, v_beto from (
    select x.id from public.perfiles x where not x.es_ia and not exists (select 1 from public.monedas_libro l where l.usuario_id = x.id and l.motivo = 'minijuego' and l.referencia = v_dia) limit 2) y;
  if v_ana = v_beto or v_ana is null then raise exception 'ENSAYO sin datos para probar'; end if;
  select usuario::text into v_nom from public.perfiles where id = v_ana;
  delete from public.funciones_activas where clave = 'minijuegos';
  update public.config set valor = jsonb_build_object('chispas', 5, 'solo', jsonb_build_array(v_nom)) where clave = 'minijuegos';

  -- 1. En prueba: solo a quien está en la lista
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_beto, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', v_beto::text, true);
  execute 'set local role authenticated';
  ok := public.minijuego_hoy('ultimo-hilo') = 0 and public.minijuego_empezar('ultimo-hilo', 'mueve', 4, 2, 1) is null;
  execute 'reset role';
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [1 lista]'; end if;

  -- 2. Abierto para todos
  update public.config set valor = '{"chispas": 5, "solo": null}' where clave = 'minijuegos';
  execute 'set local role authenticated'; ok := public.minijuego_hoy('ultimo-hilo') = 5; execute 'reset role';
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [2 todos]'; end if;

  -- 3. Ana empieza dos partidas; la semilla cabe en 32 bits
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_ana, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', v_ana::text, true);
  execute 'set local role authenticated';
  r := public.minijuego_empezar('ultimo-hilo', 'mueve', 4, 2, 1); r2 := public.minijuego_empezar('ultimo-hilo', 'tiros', 8, 4, 1);
  execute 'reset role';
  p := (r ->> 'partida')::uuid; q := (r2 ->> 'partida')::uuid;
  total := total + 1; if (r ->> 'semilla')::bigint between 0 and 4294967295 and r ->> 'semilla' <> r2 ->> 'semilla' and p <> q then pasan := pasan + 1; else fallas := fallas || ' [3 empieza]'; end if;

  -- 4. «Elige y mira», sin Pronos y pelotas de más no entran
  total := total + 1; ok := true;
  execute 'set local role authenticated';
  begin perform public.minijuego_empezar('ultimo-hilo', 'mira', 4, 2, 1); ok := false; exception when check_violation then null; end;
  begin perform public.minijuego_empezar('ultimo-hilo', 'mueve', 4, null, 1); ok := false; exception when not_null_violation then null; end;
  begin perform public.minijuego_empezar('ultimo-hilo', 'mueve', 9, 2, 1); ok := false; exception when check_violation then null; end;
  begin perform public.minijuego_empezar('ultimo-hilo', 'mueve', 4, 0, 1); ok := false; exception when check_violation then null; end;
  -- 5. Nadie se paga solo
  if ok then pasan := pasan + 1; else fallas := fallas || ' [4 modos]'; end if;
  begin perform public.minijuego_resolver(p, v_ana, 'gano', 1200); ok := false; exception when insufficient_privilege then ok := true; end;
  execute 'reset role';
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [5 se paga solo]'; end if;

  -- 6. Demasiado rápido: no paga
  select coalesce(sum(ganadas), 0) into antes from public.monedas_saldo where usuario_id = v_ana;
  r := public.minijuego_resolver(q, v_ana, 'gano', 1200);
  total := total + 1; if r ->> 'estado' = 'no_coincide' and (r ->> 'chispas')::int = 0 then pasan := pasan + 1; else fallas := fallas || ' [6 rápido ' || r::text || ']'; end if;

  -- 7. A su tiempo: paga 5 y el saldo sube 5; repetir contesta igual y no paga
  update public.minijuegos_partidas set empezada_en = now() - interval '12 seconds' where id = p;
  r := public.minijuego_resolver(p, v_ana, 'gano', 1200); r2 := public.minijuego_resolver(p, v_ana, 'gano', 1200);
  select coalesce(sum(ganadas), 0) into despues from public.monedas_saldo where usuario_id = v_ana;
  total := total + 1; if r = '{"estado":"pagada","chispas":5}'::jsonb and r2 = r and despues = antes + 5 then pasan := pasan + 1; else fallas := fallas || ' [7 paga ' || r::text || r2::text || ']'; end if;

  -- 8. Ya cobró: hoy no hay premio, y otra victoria abierta queda en «repetida»
  insert into public.minijuegos_partidas (usuario_id, juego, modo, pelotas, de_pronos, semilla, motor, empezada_en) values (v_ana, 'ultimo-hilo', 'mueve', 3, 1, 7, 1, now() - interval '1 minute') returning id into q;
  r := public.minijuego_resolver(q, v_ana, 'gano', 1200);
  execute 'set local role authenticated'; ok := public.minijuego_hoy('ultimo-hilo') = 0 and public.minijuego_empezar('ultimo-hilo', 'mueve', 4, 2, 1) is null; execute 'reset role';
  total := total + 1; if ok and r ->> 'estado' = 'repetida' then pasan := pasan + 1; else fallas := fallas || ' [8 repetida]'; end if;

  -- 9. La partida de otra cuenta no se puede resolver
  begin perform public.minijuego_resolver(q, v_beto, 'gano', 1200); ok := false; exception when others then ok := sqlerrm = 'partida_no_encontrada'; end;
  total := total + 1; if ok and public.minijuego_partida(q, v_beto) is null and public.minijuego_partida(q, v_ana) ->> 'semilla' = '7' then pasan := pasan + 1; else fallas := fallas || ' [9 ajena]'; end if;

  -- 10. Perder no paga; una de hace más de una hora tampoco
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_beto, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', v_beto::text, true);
  insert into public.minijuegos_partidas (usuario_id, juego, modo, pelotas, de_pronos, semilla, motor, empezada_en) values (v_beto, 'ultimo-hilo', 'mueve', 3, 1, 7, 1, now() - interval '1 minute') returning id into p;
  insert into public.minijuegos_partidas (usuario_id, juego, modo, pelotas, de_pronos, semilla, motor, empezada_en) values (v_beto, 'ultimo-hilo', 'mueve', 3, 1, 7, 1, now() - interval '61 minutes') returning id into q;
  r := public.minijuego_resolver(p, v_beto, 'perdio', 1200); r2 := public.minijuego_resolver(q, v_beto, 'gano', 1200);
  total := total + 1; if r ->> 'estado' = 'perdida' and r2 ->> 'estado' = 'no_coincide' and not exists (select 1 from public.monedas_libro where usuario_id = v_beto and motivo = 'minijuego' and referencia = v_dia) then pasan := pasan + 1; else fallas := fallas || ' [10 perdida]'; end if;

  -- 11. El interruptor también apaga el premio
  insert into public.funciones_activas (clave, pais_codigo, activa) values ('minijuegos', null, false);
  execute 'set local role authenticated'; ok := public.minijuego_hoy('ultimo-hilo') = 0; execute 'reset role';
  total := total + 1; if ok then pasan := pasan + 1; else fallas := fallas || ' [11 apagado]'; end if;
  raise exception 'ENSAYO 093: %/% %', pasan, total, fallas;
end $$;
