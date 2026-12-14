-- Ensayo de la 063 · campeones. Correr en el SQL Editor DESPUÉS de aplicar la 063.
-- Todo lo que hace se deshace: termina con un raise que dice cuántas pruebas pasaron (15 en total).
-- Escrito el 14 de diciembre de 2026 con los datos reales del Apertura 2026.
-- ── Ensayo de la 063: corre DESPUÉS de la migración, en el mismo bloque; el raise final lo deshace todo ──
do $$
declare
  ok text[] := '{}'; mal text[] := '{}';
  v_ben uuid := (select id from public.perfiles where usuario = 'Benhamin26');
  v_bra uuid := (select id from public.perfiles where usuario = 'brauliorobles23');
  v_pro uuid := public.pronos_id();
  v_grupo uuid := (select id from public.grupos where nombre = 'Liga Mx 🇲🇽' and modalidad = 'quiniela' limit 1);
  r jsonb; t timestamptz; s text;
  como_bra text := json_build_object('sub', (select id from public.perfiles where usuario = 'brauliorobles23'), 'role', 'authenticated')::text;
begin
  -- 1–2. Cuándo se puede coronar
  t := public.temporada_lista_para_coronar(6);
  -- La Final se recalificó el 14 dic a las 12:17 UTC: la coronación automática se puede desde las 00:17 UTC del 15.
  if t is not null then ok := ok || ('1 Apertura terminada, se corona desde ' || t::text); else mal := mal || '1 Apertura: null'::text; end if;
  if t > now() then
    r := public.coronar_quiniela(6, 'automatica');
    if r ? 'lista' then ok := ok || ('1b antes de las 12 horas la automática espera: ' || r::text); else mal := mal || ('1b ' || r::text); end if;
  else ok := ok || '1b ya pasaron las 12 horas'::text; end if;
  if public.temporada_lista_para_coronar(18) is null and public.temporada_lista_para_coronar(5) is null
     and public.temporada_lista_para_coronar(7) is null and public.temporada_lista_para_coronar(4) is null
  then ok := ok || '2 Clausura, NFL, LaLiga y Champions no están listas'::text; else mal := mal || '2 una temporada en curso salió lista'::text; end if;

  -- 3. Si Pronos terminara primero (se prueba y se deshace en un bloque propio)
  begin
    update public.puntajes_temporada set puntos = 500 where usuario_id = v_pro and temporada_id = 6;
    perform public.coronar_quiniela(6, 'panel');
    select string_agg(c.lugar || ':' || p.usuario || case when c.titulo then '*' else '' end, ' ' order by c.lugar) into s
    from public.campeones c join public.perfiles p on p.id = c.usuario_id where c.temporada_id = 6 and c.ambito = 'pais';
    if s = '1:Pronos23 2:Benhamin26* 3:brauliorobles23' then ok := ok || ('3 Pronos primero: ' || s); else mal := mal || ('3 Pronos primero: ' || coalesce(s, 'nada')); end if;
    raise exception 'deshacer_3';
  exception when raise_exception then
    if sqlerrm <> 'deshacer_3' then raise; end if;
  end;

  -- 4. La coronación (por el panel, que no espera las 12 horas; la automática hace lo mismo después)
  r := public.coronar_quiniela(6, 'panel');
  select string_agg(c.lugar || ':' || p.usuario || case when c.titulo then '*' else '' end, ' ' order by c.lugar) into s
  from public.campeones c join public.perfiles p on p.id = c.usuario_id where c.temporada_id = 6 and c.ambito = 'pais' and c.pais_codigo = 'MX';
  if s = '1:Benhamin26* 2:brauliorobles23 3:Pronos23' then ok := ok || ('4 podio MX ' || s || ' ' || r::text); else mal := mal || ('4 podio MX: ' || coalesce(s, 'nada') || ' ' || r::text); end if;

  -- 5. Sin título en países de menos de 5 (PE, CO) ni en ZZ
  if not exists (select 1 from public.campeones where temporada_id = 6 and ambito = 'pais' and pais_codigo <> 'MX')
  then ok := ok || '5 Perú, Colombia y revisión sin título'::text; else mal := mal || '5 hay campeón fuera de MX'::text; end if;

  -- 6. Grupo «Liga Mx»
  select string_agg(c.lugar || ':' || p.usuario || case when c.titulo then '*' else '' end, ' ' order by c.lugar) into s
  from public.campeones c join public.perfiles p on p.id = c.usuario_id where c.temporada_id = 6 and c.grupo_id = v_grupo;
  if s like '1:Benhamin26*%' then ok := ok || ('6 grupo Liga Mx ' || s); else mal := mal || ('6 grupo: ' || coalesce(s, 'nada')); end if;

  -- 7. Piezas: anillo y trofeo para Benhamin26
  if (select count(*) from public.inventario i join public.articulos a on a.id = i.articulo_id where i.usuario_id = v_ben and a.clave in ('anillo', 'trofeo')) = 2
  then ok := ok || '7 anillo y trofeo entregados'::text; else mal := mal || '7 faltan piezas'::text; end if;

  -- 8. Una sola vez
  r := public.coronar_quiniela(6, 'automatica');
  if r ? 'ya' and public.coronar_pendientes() = '{}'::jsonb then ok := ok || '8 no se corona dos veces'::text; else mal := mal || ('8 ' || r::text); end if;

  -- 9. Inmutable
  begin
    update public.campeones set puntos = 1 where temporada_id = 6;
    mal := mal || '9 se pudo editar un podio'::text;
  exception when raise_exception then ok := ok || '9 el podio no se edita'::text;
  end;

  -- 10–12. La ceremonia de brauliorobles23 (D1)
  perform set_config('request.jwt.claims', como_bra, true);
  perform set_config('request.jwt.claim.sub', v_bra::text, true);
  r := public.mi_ceremonia();
  if r->>'paso' = 'telon' and (r->'mio'->>'puesto')::int = 2 and (r->>'soy_campeon')::boolean = false
  then ok := ok || ('10 ceremonia: telón, 2.º de ' || (r->'mio'->>'de') || ', duelo ' || (r->'mio'->>'duelo') || ', mejor ' || (r->'mio'->>'mejor_jornada'));
  else mal := mal || ('10 ' || coalesce(r::text, 'null')); end if;
  perform public.ceremonia_vista(6, 'telon'); perform public.ceremonia_vista(6, 'salto');
  r := public.mi_ceremonia();
  if r->>'paso' = 'temporada' then ok := ok || '11 se la saltó una vez: vuelve «Tu temporada»'::text; else mal := mal || ('11 ' || coalesce(r::text, 'null')); end if;
  perform public.ceremonia_vista(6, 'salto');
  r := public.mi_ceremonia();
  if r is null then ok := ok || '12 a la segunda ya no sale'::text; else mal := mal || ('12 ' || r::text); end if;

  -- 13. Salón de la fama y sello
  r := public.salon_de_la_fama('liga-mx');
  if jsonb_array_length(r) = 1 and (r->0->'mio'->>'puesto')::int = 2 and jsonb_array_length(r->0->'grupos') = 1
  then ok := ok || '13 salón de la fama: una tarjeta, mi lugar 2, mi grupo'::text; else mal := mal || ('13 ' || r::text); end if;
  r := public.campeones_liga('liga-mx');
  if jsonb_array_length(r) = 2 then ok := ok || '14 sello: país y grupo'::text; else mal := mal || ('14 ' || r::text); end if;

  raise exception 'ENSAYO 063 · bien % de % · %', cardinality(ok), cardinality(ok) + cardinality(mal),
    array_to_string(case when cardinality(mal) > 0 then mal else ok end, ' | ');
end $$;
