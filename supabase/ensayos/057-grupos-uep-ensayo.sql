-- ENSAYO de 057: todo se deshace al final (el último paso lanza un error a propósito con los
-- resultados). Se corre DESPUÉS de aplicar 057_grupos_uep.sql. Pégalo completo en el SQL Editor
-- de jaffett23-v2 y mándame el texto del error «ENSAYO {...}».
-- Crea tres personas de prueba, una temporada de Liga MX y una anunciada de la NFL; nada queda.
do $$
declare
  oks integer := 0; fallas text[] := '{}';
  v_mx smallint := (select id from public.ligas where clave = 'liga-mx');
  v_nfl smallint := (select id from public.ligas where clave = 'nfl');
  v_t integer; v_tn integer; j integer[] := '{}'; jn integer; eq integer[] := '{}'; en integer[] := '{}';
  p integer[][]; pa bigint[] := '{}'; v bigint; i integer; k integer;
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid();
  g1 uuid; g2 uuid; g3 uuid; g4 uuid; c1 text; r jsonb; x record; n integer;
begin
  if to_regclass('public.uep_elecciones_grupo') is null then raise exception 'Falta aplicar 057_grupos_uep.sql'; end if;

  -- ── Datos de prueba ──
  update public.funciones_activas set activa = true where clave = 'ultimo_en_pie';   -- ya lo está en producción
  insert into auth.users (id, email) values (u1, 'e057a@ensayo.invalid'), (u2, 'e057b@ensayo.invalid'), (u3, 'e057c@ensayo.invalid');
  insert into public.perfiles (id, usuario, pais_codigo) values (u1, 'ensayo057a', 'MX'), (u2, 'ensayo057b', 'MX'), (u3, 'ensayo057c', 'MX');
  insert into public.temporadas (liga_id, nombre, inicia) values (v_mx, 'Ensayo 057', current_date + 1) returning id into v_t;
  for i in 1 .. 4 loop
    insert into public.jornadas (temporada_id, numero, nombre, tipo, cuenta_para_tabla) values (v_t, i, 'E' || i, 'regular', true) returning id into v;
    j := j || v::int;
  end loop;
  for i in 1 .. 6 loop
    insert into public.equipos (liga_id, nombre, nombre_corto, abreviatura) values (v_mx, 'Ensayo ' || i, 'E' || i, 'EN' || i) returning id into v;
    eq := eq || v::int;
  end loop;
  -- Tres partidos por jornada (1-2, 3-4, 5-6), una jornada por semana, desde mañana.
  for i in 1 .. 4 loop
    for k in 0 .. 2 loop
      insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en)
      values (j[i], v_mx, eq[2 * k + 1], eq[2 * k + 2], now() + make_interval(days => 1 + 7 * (i - 1), hours => k)) returning id into v;
      pa := pa || v;   -- pa[(i-1)*3 + k + 1]
    end loop;
  end loop;
  perform public.uep_asegurar_ediciones(v_t);

  -- ── 1. Qué se ofrece al crear ──
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u1::text, true);
  r := public.temporadas_para_grupo('liga-mx');
  if exists (select 1 from jsonb_array_elements(r) o where o->>'tipo' = 'siguiente' and (o->>'temporada_id')::int = v_t and (o->>'edicion')::int = 1)
    then oks := oks + 1; else fallas := fallas || ('ofrece_siguiente: ' || r::text); end if;

  -- ── 2. Crear ──
  begin perform public.crear_grupo('Mal', 'liga-mx', 'ultimo_en_pie', false, null, v_t, 1::smallint, 'general', 'dificil'); fallas := fallas || 'general_dificil_no_fallo'::text;
  exception when others then if sqlerrm = 'reglas_invalidas' then oks := oks + 1; else fallas := fallas || ('general_dificil: ' || sqlerrm); end if; end;
  begin perform public.crear_grupo('Lejos', 'liga-mx', 'ultimo_en_pie', false, null, v_t, 2::smallint, 'propia', 'normal'); fallas := fallas || 'edicion_inexistente_no_fallo'::text;
  exception when others then if sqlerrm = 'temporada_invalida' then oks := oks + 1; else fallas := fallas || ('edicion_inexistente: ' || sqlerrm); end if; end;
  r := public.crear_grupo('Difícil 057', 'liga-mx', 'ultimo_en_pie', true, null, v_t, 1::smallint, 'propia', 'dificil'); g1 := (r->>'id')::uuid; c1 := r->>'codigo';
  r := public.crear_grupo('Normal 057', 'liga-mx', 'ultimo_en_pie', false, null, v_t, 1::smallint, 'propia', 'normal'); g2 := (r->>'id')::uuid;
  r := public.crear_grupo('General 057', 'liga-mx', 'ultimo_en_pie', false, null, v_t, 1::smallint, 'general', 'normal'); g4 := (r->>'id')::uuid;
  if (select arranca_jornada_id = j[1] and temporada_id = v_t and edicion = 1 and not con_ia and uep_eleccion = 'propia' and uep_dificultad = 'dificil' from public.grupos where id = g1)
    then oks := oks + 1; else fallas := fallas || 'g1_creado'::text; end if;
  if (select con_ia from public.grupos where id = g4) then oks := oks + 1; else fallas := fallas || 'general_con_pronos'::text; end if;

  -- ── 3. Entran dos más; el general no deja elegir aquí; Pronos no entra al propio ──
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u2::text, true);
  perform public.unirse_a_grupo(c1);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u3, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u3::text, true);
  perform public.unirse_a_grupo(c1);
  -- El ensayo adelanta el reloj moviendo partidos al pasado: los miembros entraron antes.
  update public.grupo_miembros set unido_en = now() - interval '1 day' where grupo_id in (g1, g2, g4);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u1::text, true);
  begin perform public.elegir_uep_grupo(g4, pa[1], eq[1]); fallas := fallas || 'general_elige_no_fallo'::text;
  exception when others then if sqlerrm = 'grupo_general' then oks := oks + 1; else fallas := fallas || ('general_elige: ' || sqlerrm); end if; end;
  begin perform public.editar_grupo(g1, null, null, true); fallas := fallas || 'pronos_propio_no_fallo'::text;
  exception when others then if sqlerrm = 'pronos_solo_general' then oks := oks + 1; else fallas := fallas || ('pronos_propio: ' || sqlerrm); end if; end;

  -- ── 4. J1: eligen en los grupos propios, y el país no se entera ──
  perform public.elegir_uep_grupo(g1, pa[1], eq[1]);          -- u1: E1 en el Difícil
  perform public.elegir_uep_grupo(g2, pa[1], eq[1]);          -- u1: E1 en el Normal
  perform public.elegir_uep_grupo(g1, pa[2], eq[3]);          -- cambia de opinión: E3
  perform public.elegir_uep_grupo(g1, pa[1], eq[1]);          -- y regresa a E1
  if (select count(*) from public.uep_elecciones_grupo where grupo_id = g1 and usuario_id = u1 and not anulada) = 1 then oks := oks + 1; else fallas := fallas || 'una_por_jornada'::text; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u2::text, true);
  perform public.elegir_uep_grupo(g1, pa[2], eq[3]);          -- u2: E3
  begin perform public.elegir_uep_grupo(g2, pa[1], eq[1]); fallas := fallas || 'no_miembro_no_fallo'::text;
  exception when others then if sqlerrm = 'no_eres_miembro' then oks := oks + 1; else fallas := fallas || ('no_miembro: ' || sqlerrm); end if; end;
  if not exists (select 1 from public.uep_elecciones where usuario_id in (u1, u2, u3)) then oks := oks + 1; else fallas := fallas || 'pais_intacto'::text; end if;

  -- Se juega la J1: E1 gana 2-0, E3 pierde 0-1. u3 no eligió.
  update public.partidos set inicia_en = now() - interval '3 hours', estatus = 'final', goles_local = 2, goles_visitante = 0 where id = pa[1];
  update public.partidos set inicia_en = now() - interval '2 hours', estatus = 'final', goles_local = 0, goles_visitante = 1 where id = pa[2];
  update public.partidos set inicia_en = now() - interval '1 hours', estatus = 'final', goles_local = 1, goles_visitante = 1 where id = pa[3];
  perform public.calificar();
  if (select resultado from public.uep_elecciones_grupo where grupo_id = g1 and usuario_id = u1 and not anulada) = 'gano'
     and (select resultado from public.uep_elecciones_grupo where grupo_id = g1 and usuario_id = u2 and not anulada) = 'fallo'
    then oks := oks + 1; else fallas := fallas || 'resueltas'::text; end if;
  if (select vidas from public.uep_vidas_grupo(g1, u1, 1::smallint)) = 5 and (select vidas from public.uep_vidas_grupo(g1, u2, 1::smallint)) = 4
     and (select vidas from public.uep_vidas_grupo(g1, u3, 1::smallint)) = 4 and (select diferencia from public.uep_vidas_grupo(g1, u1, 1::smallint)) = 2
    then oks := oks + 1; else fallas := fallas || ('vidas_j1: ' || (select string_agg(x2.vidas::text, ',') from (select (public.uep_vidas_grupo(g1, uu, 1::smallint)).vidas from unnest(array[u1, u2, u3]) uu) x2)); end if;

  -- ── 5. J2: en Normal repetir no se puede; en Difícil sí, y sin pistas ──
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u1::text, true);
  begin perform public.elegir_uep_grupo(g2, pa[4], eq[1]); fallas := fallas || 'normal_repite_no_fallo'::text;
  exception when others then if sqlerrm = 'equipo_repetido' then oks := oks + 1; else fallas := fallas || ('normal_repite: ' || sqlerrm); end if; end;
  r := public.uep_grupo_tablero(g2);
  if jsonb_array_length(r->'usados') = 1 and (r->'usados'->0->>'equipo_id')::int = eq[1] then oks := oks + 1; else fallas := fallas || ('normal_usados: ' || r::text); end if;
  perform public.elegir_uep_grupo(g1, pa[4], eq[1]);          -- u1 repite E1 en el Difícil
  if (select repetida from public.uep_elecciones_grupo where grupo_id = g1 and usuario_id = u1 and jornada_id = j[2] and not anulada) then oks := oks + 1; else fallas := fallas || 'marcada_repetida'::text; end if;
  r := public.uep_grupo_tablero(g1);
  if r->'usados' = 'null'::jsonb and (r->'elegido'->>'repetida')::boolean = false and (r->>'vidas')::int = 5
    then oks := oks + 1; else fallas := fallas || ('memoria_antes: ' || r::text); end if;

  -- Probabilidades de la J3: E5 es el favorito (70 %); E1 ya está usado y tendría 80 %.
  insert into public.partido_contexto (partido_id, prob_local, prob_empate, prob_visitante) values
    (pa[7], 0.80, 0.10, 0.10), (pa[8], 0.30, 0.30, 0.40), (pa[9], 0.70, 0.20, 0.10)
  on conflict (partido_id) do update set prob_local = excluded.prob_local, prob_visitante = excluded.prob_visitante;

  -- Empieza el partido del repetido: cuesta la vida y nace el veto.
  update public.partidos set inicia_en = now() - interval '10 minutes', estatus = 'en_curso', goles_local = 0, goles_visitante = 0 where id = pa[4];
  perform public.calificar();
  if (select equipo_id from public.uep_vetos where grupo_id = g1 and usuario_id = u1 and jornada_id = j[3]) = eq[5] then oks := oks + 1;
    else fallas := fallas || ('veto: ' || coalesce((select equipo_id::text from public.uep_vetos where grupo_id = g1 and usuario_id = u1), 'ninguno')); end if;
  if (select vidas from public.uep_vidas_grupo(g1, u1, 1::smallint)) = 4 then oks := oks + 1; else fallas := fallas || 'vida_al_empezar'::text; end if;
  r := public.uep_grupo_tablero(g1);
  if (r->'elegido'->>'repetida')::boolean then oks := oks + 1; else fallas := fallas || ('se_descubre: ' || r::text); end if;

  -- El repetido gana… y no importa: sigue costando una vida y sus goles no cuentan.
  update public.partidos set estatus = 'final', goles_local = 3, goles_visitante = 0 where id = pa[4];
  update public.partidos set inicia_en = now() - interval '9 minutes', estatus = 'final', goles_local = 0, goles_visitante = 0 where id in (pa[5], pa[6]);
  perform public.calificar();
  if (select vidas from public.uep_vidas_grupo(g1, u1, 1::smallint)) = 4 and (select diferencia from public.uep_vidas_grupo(g1, u1, 1::smallint)) = 2
    then oks := oks + 1; else fallas := fallas || 'repetido_no_juega'::text; end if;
  if (select count(*) from public.uep_vetos where grupo_id = g1) = 1 then oks := oks + 1; else fallas := fallas || 'veto_unico'::text; end if;

  -- ── 6. J3: el castigo se ve y el vetado no se puede tocar ──
  r := public.uep_grupo_tablero(g1);
  if (r->>'jornada_id')::int = j[3] and (r->>'vetado')::int = eq[5] and (r->'castigo'->>'repitio')::int = eq[1] and (r->'castigo'->>'jornada')::int = 2
    then oks := oks + 1; else fallas := fallas || ('castigo: ' || r::text); end if;
  begin perform public.elegir_uep_grupo(g1, pa[9], eq[5]); fallas := fallas || 'vetado_no_fallo'::text;
  exception when others then if sqlerrm = 'equipo_vetado' then oks := oks + 1; else fallas := fallas || ('vetado: ' || sqlerrm); end if; end;
  perform public.elegir_uep_grupo(g1, pa[9], eq[6]);
  oks := oks + 1;

  -- ── 7. Memoria: el historial del Difícil no se ve; el del Normal, sí ──
  r := public.grupo_uep(g1, j[1]);
  if (r->>'oculta')::boolean and not exists (select 1 from jsonb_array_elements(r->'filas') f where f->>'equipo' is not null)
    then oks := oks + 1; else fallas := fallas || ('historial_oculto: ' || r::text); end if;
  r := public.grupo_uep(g2, j[1]);
  if exists (select 1 from jsonb_array_elements(r->'filas') f where (f->>'soy_yo')::boolean and f->>'equipo' is not null)
    then oks := oks + 1; else fallas := fallas || ('historial_normal: ' || r::text); end if;
  r := public.grupo_uep(g1);
  if (select count(*) from jsonb_array_elements(r->'filas')) = 3 and not exists (select 1 from jsonb_array_elements(r->'filas') f where (f->>'es_ia')::boolean)
    then oks := oks + 1; else fallas := fallas || ('tabla_sin_pronos: ' || r::text); end if;

  -- ── 8. Lecturas de siempre con lo nuevo ──
  if exists (select 1 from public.mis_grupos() m where m.id = g1 and m.uep_eleccion = 'propia' and m.uep_dificultad = 'dificil' and m.vidas = 4 and m.temporada = 'Ensayo 057')
    then oks := oks + 1; else fallas := fallas || 'mis_grupos'::text; end if;
  perform * from public.grupo_candados(g1);
  r := public.grupo_abierto(g1);
  if r->>'uep_eleccion' = 'propia' and (r->'temporada'->>'id')::int = v_t and jsonb_array_length(r->'jornadas') = 4 then oks := oks + 1; else fallas := fallas || ('grupo_abierto: ' || r::text); end if;
  if (public.grupo_por_codigo(c1))->>'uep_dificultad' = 'dificil' then oks := oks + 1; else fallas := fallas || 'por_codigo'::text; end if;

  -- ── 9. Temporada anunciada: el grupo espera y arranca solo cuando llega el calendario ──
  begin perform public.anunciar_temporada('nfl', 'Ensayo 2099', current_date + 30, 'ensayo'); fallas := fallas || 'anunciar_sin_admin_no_fallo'::text;
  exception when others then if sqlerrm = 'no_admin' then oks := oks + 1; else fallas := fallas || ('anunciar_sin_admin: ' || sqlerrm); end if; end;
  insert into public.temporadas (liga_id, nombre, inicia) values (v_nfl, 'Ensayo NFL 057', current_date + 200) returning id into v_tn;
  r := public.temporadas_para_grupo('nfl');
  if exists (select 1 from jsonb_array_elements(r) o where o->>'tipo' = 'siguiente' and (o->>'temporada_id')::int = v_tn and not (o->>'calendario')::boolean)
    then oks := oks + 1; else fallas := fallas || ('ofrece_anunciada: ' || r::text); end if;
  r := public.crear_grupo('Espera 057', 'nfl', 'ultimo_en_pie', true, null, v_tn, 1::smallint, 'propia', 'normal'); g3 := (r->>'id')::uuid;
  if (select arranca_jornada_id is null from public.grupos where id = g3) and (public.uep_grupo_tablero(g3))->>'estado' = 'en_espera'
     and exists (select 1 from public.mis_grupos() m where m.id = g3 and m.en_espera)
    then oks := oks + 1; else fallas := fallas || 'en_espera'::text; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u2::text, true);
  if exists (select 1 from public.grupos_publicos() gp where gp.id = g3 and gp.en_espera) then oks := oks + 1; else fallas := fallas || 'publico_en_espera'::text; end if;
  -- Llega el calendario.
  insert into public.jornadas (temporada_id, numero, nombre, tipo, cuenta_para_tabla) values (v_tn, 1, 'S1', 'regular', true) returning id into jn;
  for i in 1 .. 2 loop
    insert into public.equipos (liga_id, nombre, nombre_corto, abreviatura) values (v_nfl, 'Ensayo NFL ' || i, 'N' || i, 'NF' || i) returning id into v;
    en := en || v::int;
  end loop;
  insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en) values (jn, v_nfl, en[1], en[2], now() + interval '200 days');
  perform public.uep_asegurar_todas();
  if (select arranca_jornada_id from public.grupos where id = g3) = jn then oks := oks + 1; else fallas := fallas || 'arranca_solo'::text; end if;

  -- ── 10. La app de hoy sigue creando como antes (si hay una edición en curso con arranques) ──
  r := (select o from jsonb_array_elements(public.temporadas_para_grupo('laliga')) o where o->>'tipo' = 'en_curso' limit 1);
  if r is not null and jsonb_array_length(r->'arranques') > 0 then
    r := public.crear_grupo('Hoy 057', 'laliga', 'ultimo_en_pie', false, ((r->'arranques'->0->>'id')::int));
    if (select temporada_id is not null and edicion is not null and uep_eleccion = 'general' and con_ia from public.grupos where id = (r->>'id')::uuid)
      then oks := oks + 1; else fallas := fallas || 'app_de_hoy'::text; end if;
  end if;

  -- ── 11. Puertas ──
  if not has_table_privilege('authenticated', 'public.uep_elecciones_grupo', 'select') and not has_table_privilege('authenticated', 'public.uep_vetos', 'select')
     and not has_function_privilege('authenticated', 'public.uep_fijar_vetos()', 'execute') and not has_function_privilege('anon', 'public.elegir_uep_grupo(uuid, bigint, integer)', 'execute')
    then oks := oks + 1; else fallas := fallas || 'puertas'::text; end if;

  raise exception 'ENSAYO %', jsonb_build_object('bien', oks, 'fallas', to_jsonb(fallas));
end $$;
