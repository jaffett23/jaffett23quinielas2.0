-- Ensayo de la 086 · tus jornadas pasadas de Fantasy. Se pega ENTERO en el SQL Editor, DESPUÉS de la 086
-- (o con la 086 pegada arriba, dentro del mismo begin). No escribe nada: el raise del final lo deshace todo.
-- Lo que contesta es el texto del error: «ENSAYO {...}», con cada prueba en true.
begin;
do $$
declare
  r jsonb := '{}'; v_u uuid; v_t integer; v_otro uuid; v jsonb; v2 jsonb; v_n integer; v_esperadas integer; v_ok boolean;
begin
  -- Quien más jornadas cerradas tiene (en producción, una cuenta real: solo se lee).
  select usuario_id, temporada_id into v_u, v_t from public.fantasy_jornadas where cerrada
  group by usuario_id, temporada_id order by count(*) desc, usuario_id limit 1;
  select usuario_id into v_otro from public.fantasy_jornadas where temporada_id = v_t and usuario_id <> v_u limit 1;

  r := r || jsonb_build_object('01_columna_oculta', exists (select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'fantasy_jornadas' and column_name = 'oculta'));
  r := r || jsonb_build_object('02_igualdad_oculta', not exists (
        select 1 from public.fantasy_presupuesto fp join public.fantasy_jornadas fj
          on fj.usuario_id = fp.usuario_id and fp.referencia = 'igualdad_benjamin:jornada:' || fj.jornada_id
        where fp.motivo = 'ajuste_admin' and not fj.oculta));
  r := r || jsonb_build_object('03_anon_no_ejecuta', not has_function_privilege('anon', 'public.fantasy_mis_jornadas(integer)', 'execute'));
  r := r || jsonb_build_object('04_authenticated_ejecuta', has_function_privilege('authenticated', 'public.fantasy_mis_jornadas(integer)', 'execute'));

  -- Sin sesión.
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  begin perform public.fantasy_mis_jornadas(v_t); r := r || '{"05_sin_sesion":false}';
  exception when others then r := r || jsonb_build_object('05_sin_sesion', sqlerrm = 'sin_sesion'); end;

  -- Con sesión.
  perform set_config('request.jwt.claim.sub', v_u::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
  v := public.fantasy_mis_jornadas(v_t);
  select count(*) into v_esperadas from public.fantasy_jornadas where usuario_id = v_u and temporada_id = v_t and cerrada and not oculta;
  r := r || jsonb_build_object('06_solo_cerradas_no_ocultas', jsonb_array_length(v->'jornadas') = v_esperadas);
  r := r || jsonb_build_object('07_solo_las_mias', not exists (
        select 1 from jsonb_array_elements(v->'jornadas') j
        where not exists (select 1 from public.fantasy_jornadas fj where fj.usuario_id = v_u and fj.jornada_id = (j->>'id')::int)));
  r := r || jsonb_build_object('08_once_de_11', not exists (select 1 from jsonb_array_elements(v->'jornadas') j where jsonb_array_length(j->'once') <> 11));
  r := r || jsonb_build_object('09_once_mas_banca_14', not exists (select 1 from jsonb_array_elements(v->'jornadas') j
        where jsonb_array_length(j->'once') + jsonb_array_length(j->'banca') <> 14));
  r := r || jsonb_build_object('10_once_el_que_conto', not exists (select 1 from jsonb_array_elements(v->'jornadas') j
        join public.fantasy_jornadas fj on fj.usuario_id = v_u and fj.jornada_id = (j->>'id')::int
        where cardinality(fj.once) = 11 and (j->'once') <> to_jsonb(fj.once)));
  r := r || jsonb_build_object('11_fichas_de_todos', not exists (select 1 from jsonb_array_elements(v->'jornadas') j,
        jsonb_array_elements_text((j->'once') || (j->'banca')) x where not (j->'fichas') ? x));
  r := r || jsonb_build_object('12_jugadores_de_todos', not exists (select 1 from jsonb_array_elements(v->'jornadas') j,
        jsonb_array_elements_text((j->'once') || (j->'banca')) x
        where not exists (select 1 from jsonb_array_elements(v->'jugadores') g where g->>'id' = x)));
  r := r || jsonb_build_object('13_en_orden', (select coalesce(bool_and(a <= b), true) from (
        select (j->>'numero')::int a, lead((j->>'numero')::int) over (order by o) b
        from jsonb_array_elements(v->'jornadas') with ordinality t(j, o)) s where b is not null));
  r := r || jsonb_build_object('14_puntos_oficiales', not exists (select 1 from jsonb_array_elements(v->'jornadas') j
        join public.fantasy_jornadas fj on fj.usuario_id = v_u and fj.jornada_id = (j->>'id')::int where (j->>'puntos')::int <> fj.puntos));

  -- Una jornada que se oculta deja de salir (se deshace con el resto).
  if v_esperadas > 0 then
    update public.fantasy_jornadas set oculta = true
    where usuario_id = v_u and jornada_id = ((v->'jornadas'->0)->>'id')::int;
    v2 := public.fantasy_mis_jornadas(v_t);
    r := r || jsonb_build_object('15_oculta_no_sale', jsonb_array_length(v2->'jornadas') = v_esperadas - 1);
  else
    r := r || '{"15_oculta_no_sale":"sin jornadas para probar"}';
  end if;

  -- La de otra persona no se cuela aunque tenga jornadas en la misma edición.
  if v_otro is not null then
    perform set_config('request.jwt.claim.sub', v_otro::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_otro, 'role', 'authenticated')::text, true);
    v2 := public.fantasy_mis_jornadas(v_t);
    r := r || jsonb_build_object('16_otra_cuenta_lo_suyo', not exists (select 1 from jsonb_array_elements(v2->'jornadas') j
          where not exists (select 1 from public.fantasy_jornadas fj where fj.usuario_id = v_otro and fj.jornada_id = (j->>'id')::int)));
  else
    r := r || '{"16_otra_cuenta_lo_suyo":"sin otra cuenta"}';
  end if;

  raise exception 'ENSAYO %', r;
end $$;
rollback;
