-- Ensayo de la 082 (la jornada de otro desde la tabla de Fantasy · Mini cancha).
-- Un solo bloque: arma una LaLiga de prueba con una jornada a medias (un partido terminado, uno en
-- juego y uno por jugar), una plantilla 4-4-2 y lo pregunta como OTRA persona. Lo deshace todo con
-- el raise del final. Pégalo entero en el SQL Editor DESPUÉS de 082_fantasy_jornada_de.sql, córrelo
-- y mándame el texto del error que empieza con ENSAYO. Si dice "fallas": [], pasó todo.
do $$
declare
  oks integer := 0; fallas text[] := '{}'; info jsonb := '{}';
  v_laliga smallint := (select id from public.ligas where clave = 'laliga');
  v_mx smallint := (select id from public.ligas where clave = 'liga-mx');
  v_t integer; v_otra integer; v_j integer; v_j0 integer; p1 bigint; p2 bigint; p3 bigint;
  eq integer[] := '{}'; jg bigint[] := '{}'; u1 uuid; u2 uuid; v bigint; i integer; r jsonb; r2 jsonb; m text; v_capi integer;
begin
  if to_regprocedure('public.fantasy_jornada_de(uuid, integer, integer)') is null then raise exception 'Falta aplicar 082_fantasy_jornada_de.sql'; end if;

  -- ── Una LaLiga de prueba: jornada 1 cerrada y vacía, jornada 2 a medias ──
  insert into public.temporadas (liga_id, nombre) values (v_laliga, 'Ensayo 082') returning id into v_t;
  insert into public.temporadas (liga_id, nombre) values (v_mx, 'Ensayo 082 MX') returning id into v_otra;
  insert into public.jornadas (temporada_id, numero, nombre, tipo) values (v_t, 1, 'E 1', 'regular') returning id into v_j0;
  insert into public.jornadas (temporada_id, numero, nombre, tipo) values (v_t, 2, 'E 2', 'regular') returning id into v_j;
  for i in 1 .. 6 loop
    insert into public.equipos (liga_id, nombre, nombre_corto, abreviatura) values (v_laliga, 'Ensayo 082 ' || i, 'E' || i, 'E8' || i) returning id into v;
    eq := eq || v::int;
  end loop;
  insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en, estatus, goles_local, goles_visitante)
    values (v_j, v_laliga, eq[1], eq[2], now() - interval '3 hours', 'final', 2, 0) returning id into p1;
  insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en, estatus, goles_local, goles_visitante)
    values (v_j, v_laliga, eq[3], eq[4], now() - interval '30 minutes', 'en_curso', 1, 0) returning id into p2;
  insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en)
    values (v_j, v_laliga, eq[5], eq[6], now() + interval '1 day') returning id into p3;

  -- 14 jugadores. Titulares 4-4-2: 1 POR e1 · 2 DEF e1 · 3 DEF e2 · 4 DEF e3 · 5 DEF e5 · 6 MED e1 (capitán)
  -- · 7 MED e2 (vice) · 8 MED e3 · 9 MED e5 · 10 DEL e2 · 11 DEL e5. Banca: 12 DEF e6 · 13 MED e4 · 14 DEL e6.
  for i in 1 .. 14 loop
    insert into public.fantasy_jugadores (liga_id, equipo_id, nombre, nombre_corto, posicion)
    values (v_laliga, eq[(array[1,1,2,3,5,1,2,3,5,2,5,6,4,6])[i]], 'Ensayo 082 J' || i, 'J' || i,
            (array['POR','DEF','DEF','DEF','DEF','MED','MED','MED','MED','DEL','DEL','DEF','MED','DEL'])[i])
    returning id into v;
    jg := jg || v;
    insert into public.fantasy_precios (temporada_id, jugador_id, precio) values (v_t, v, 10);
  end loop;

  -- Dos personas reales: u1 juega, u2 mira.
  select p.id into u1 from public.perfiles p where not p.es_ia order by p.creado_en limit 1;
  select p.id into u2 from public.perfiles p where not p.es_ia and p.id <> u1 order by p.creado_en limit 1;
  if u2 is null then raise exception 'el ensayo necesita dos personas'; end if;
  update public.funciones_activas set activa = true where clave = 'fantasy';
  insert into public.fantasy_plantillas (usuario_id, temporada_id, jornada_id, titulares, banca, capitan, vice, primera)
  values (u1, v_t, v_j, jg[1:11], jg[12:14], jg[6], jg[7], true);

  -- Cifras: el partido 1 terminó (J6 capitán hizo gol), el 2 va (J8 con gol, J13 de la banca juega).
  insert into public.fantasy_cifras (partido_id, jugador_id, equipo_id, titular, minutos, goles, asistencias) values
    (p1, jg[1], eq[1], true, 90, 0, 0), (p1, jg[2], eq[1], true, 90, 0, 1), (p1, jg[6], eq[1], true, 90, 1, 0),
    (p1, jg[3], eq[2], true, 90, 0, 0), (p1, jg[7], eq[2], true, 75, 0, 0), (p1, jg[10], eq[2], true, 90, 0, 0),
    (p2, jg[4], eq[3], true, 30, 0, 0), (p2, jg[8], eq[3], true, 30, 1, 0), (p2, jg[13], eq[4], true, 30, 0, 0);
  perform public.fantasy_calcular_jornada(v_j);

  -- ── Como la otra persona ──
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u2::text, true);
  r := public.fantasy_jornada_de(u1, v_t, v_j);
  info := info || jsonb_build_object('vivo', r);

  if r is not null and jsonb_array_length(r->'once') = 11 and jsonb_array_length(r->'banca') = 3 then oks := oks + 1; else fallas := fallas || '01 once de 11 y banca de 3'::text; end if;
  -- D2: ninguna ficha trae algo más que posición, puntos, estado y capitán.
  if not exists (select 1 from jsonb_array_elements((r->'once') || (r->'banca')) f, jsonb_object_keys(f) k where k not in ('pos', 'puntos', 'estado', 'capitan'))
    then oks := oks + 1; else fallas := fallas || '02 las fichas no traen ids, nombres ni equipos'::text; end if;
  if position('Ensayo 082 J' in r::text) = 0 and position('"E1"' in r::text) = 0 then oks := oks + 1; else fallas := fallas || '03 ni un nombre de jugador ni de equipo en la respuesta'::text; end if;
  if (select count(*) from jsonb_array_elements(r->'once') f where f->>'estado' = 'jugo') = 6
     and (select count(*) from jsonb_array_elements(r->'once') f where f->>'estado' = 'juega') = 2
     and (select count(*) from jsonb_array_elements(r->'once') f where f->>'estado' = 'falta') = 3
    then oks := oks + 1; else fallas := fallas || '04 jugó 6, juega 2, faltan 3'::text; end if;
  if not exists (select 1 from jsonb_array_elements((r->'once') || (r->'banca')) f where f->>'estado' = 'falta' and f->'puntos' <> 'null'::jsonb)
    then oks := oks + 1; else fallas := fallas || '05 lo que falta va sin puntos'::text; end if;
  select (puntos) into v_capi from public.fantasy_cifras where partido_id = p1 and jugador_id = jg[6];
  if (select count(*) from jsonb_array_elements(r->'once') f where (f->>'capitan')::boolean) = 1
     and exists (select 1 from jsonb_array_elements(r->'once') f where (f->>'capitan')::boolean and f->>'pos' = 'MED' and (f->>'puntos')::int = 2 * v_capi)
    then oks := oks + 1; else fallas := fallas || '06 el capitán: una sola C, en su medio, al doble'::text; end if;
  if (r->>'puntos')::int = (select puntos from public.fantasy_jornadas where usuario_id = u1 and jornada_id = v_j)
     and (r->>'puntos')::int = (select sum((f->>'puntos')::int) from jsonb_array_elements(r->'once') f where f->>'estado' <> 'falta')
    then oks := oks + 1; else fallas := fallas || '07 el total es el de la tabla y la suma de las fichas'::text; end if;
  -- D6: líneas en orden y lo que falta al final de su línea.
  if (select array_agg(f->>'pos' order by n) from jsonb_array_elements(r->'once') with ordinality x(f, n))
       = array['POR','DEF','DEF','DEF','DEF','MED','MED','MED','MED','DEL','DEL']
     and (select (f->>'estado') from jsonb_array_elements(r->'once') with ordinality x(f, n) where n = 5) = 'falta'
     and (select (f->>'estado') from jsonb_array_elements(r->'once') with ordinality x(f, n) where n = 11) = 'falta'
    then oks := oks + 1; else fallas := fallas || '08 orden: POR, DEF, MED, DEL; lo que falta al final de la línea'::text; end if;
  -- D1: sin jornada, la última con cuenta de esa persona.
  r2 := public.fantasy_jornada_de(u1, v_t, null);
  if (r2->'jornada'->>'id')::int = v_j then oks := oks + 1; else fallas := fallas || '09 sin jornada: la en curso (ya empezó)'::text; end if;
  begin
    perform public.fantasy_jornada_de(u1, v_otra, v_j);
    fallas := fallas || '10 una jornada de otra temporada: pasó sin error'::text;
  exception when others then
    if sqlerrm = 'jornada_invalida' then oks := oks + 1; else fallas := fallas || ('10 otra temporada: ' || sqlerrm); end if;
  end;
  if public.fantasy_jornada_de(u2, v_t, v_j) is null then oks := oks + 1; else fallas := fallas || '11 alguien sin plantilla: null'::text; end if;
  if not has_function_privilege('anon', 'public.fantasy_jornada_de(uuid, integer, integer)', 'execute')
     and has_function_privilege('authenticated', 'public.fantasy_jornada_de(uuid, integer, integer)', 'execute')
    then oks := oks + 1; else fallas := fallas || '12 anon no la ejecuta; authenticated sí'::text; end if;

  -- D3: con el capitán por jugar, la C no sale en su ficha punteada (dobla el vice, que ya jugó).
  update public.fantasy_plantillas set capitan = jg[9], vice = jg[6] where usuario_id = u1 and jornada_id = v_j;
  perform public.fantasy_calcular_jornada(v_j);
  r2 := public.fantasy_jornada_de(u1, v_t, v_j);
  if not exists (select 1 from jsonb_array_elements(r2->'once') f where f->>'estado' = 'falta' and (f->>'capitan')::boolean)
     and exists (select 1 from jsonb_array_elements(r2->'once') f where (f->>'capitan')::boolean and (f->>'puntos')::int = 2 * v_capi)
    then oks := oks + 1; else fallas := fallas || '13 capitán por jugar: sin C en lo que falta; la C va con quien dobla'::text; end if;

  -- D5: se cierra la jornada. El partido 3 se jugó sin nadie de los nuestros: entra J13 de la banca.
  update public.partidos set estatus = 'final', goles_local = 0, goles_visitante = 0, inicia_en = now() - interval '1 hour' where id in (p2, p3);
  update public.fantasy_cifras set minutos = 90 where partido_id = p2;
  perform set_config('request.jwt.claim.sub', '', true);
  perform public.fantasy_calcular_jornada(v_j);
  perform set_config('request.jwt.claim.sub', u2::text, true);
  r2 := public.fantasy_jornada_de(u1, v_t, v_j);
  info := info || jsonb_build_object('cerrada', r2);
  if (r2->>'cerrada')::boolean and not exists (select 1 from jsonb_array_elements((r2->'once') || (r2->'banca')) f where f->>'estado' <> 'jugo')
    then oks := oks + 1; else fallas := fallas || '14 jornada cerrada: todo jugó'::text; end if;
  -- El primero sin minutos es el DEF J5: entra J13 (MED) y queda 3-5-2; J5 baja a la banca con 0.
  if (select count(*) from jsonb_array_elements(r2->'once') f where f->>'pos' = 'MED') = 5
     and (select count(*) from jsonb_array_elements(r2->'once') f where f->>'pos' = 'DEF') = 3
     and not exists (select 1 from jsonb_array_elements(r2->'banca') f where f->>'pos' = 'MED')
     and (select count(*) from jsonb_array_elements(r2->'banca') f where f->>'pos' = 'DEF' and (f->>'puntos')::int = 0) = 2
    then oks := oks + 1; else fallas := fallas || '15 el de la banca entra al once con su posición y el que no jugó baja'::text; end if;

  -- D1 entre jornadas: la 3 aún no empieza, así que se ve la última que se jugó (la 2).
  insert into public.jornadas (temporada_id, numero, nombre, tipo) values (v_t, 3, 'E 3', 'regular') returning id into v_j0;
  insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en) values (v_j0, v_laliga, eq[1], eq[3], now() + interval '3 days');
  if public.fantasy_jornada_en_curso(v_t) = v_j0 and (public.fantasy_jornada_de(u1, v_t, null)->'jornada'->>'id')::int = v_j
    then oks := oks + 1; else fallas := fallas || '17 entre jornadas: la última que se jugó'::text; end if;

  -- Sin sesión, nada. (En Supabase auth.uid() también lee request.jwt.claims: se vacían las dos.)
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  begin
    perform public.fantasy_jornada_de(u1, v_t, v_j);
    fallas := fallas || '16 sin sesión: pasó sin error'::text;
  exception when others then
    if sqlerrm = 'sin_sesion' then oks := oks + 1; else fallas := fallas || ('16 sin sesión: ' || sqlerrm); end if;
  end;

  raise exception 'ENSAYO %', jsonb_build_object('oks', oks, 'fallas', to_jsonb(fallas), 'info', info);
end $$;
