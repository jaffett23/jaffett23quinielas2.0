-- ENSAYO de 058: todo se deshace al final (el último paso lanza un error a propósito con los
-- resultados). Se corre DESPUÉS de aplicar 058_avisos_uep_grupos.sql. Pégalo completo en el SQL
-- Editor de jaffett23-v2 y mándame el texto del error «ENSAYO {...}».
-- Tres personas de prueba, una temporada de Liga MX con una jornada que empieza en una hora y
-- dos grupos con elección propia. Nada se manda: avisos_log se deshace con todo lo demás.
do $$
declare
  oks integer := 0; fallas text[] := '{}';
  v_mx smallint := (select id from public.ligas where clave = 'liga-mx');
  v_t integer; v_j integer; eq integer[] := '{}'; pa bigint[] := '{}'; v bigint; i integer;
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid();
  g1 uuid; g2 uuid; c1 text; c2 text; r jsonb; a record; en_horario boolean;
begin
  if position('058: Último en pie en grupos' in pg_get_functiondef('public.avisos_generar()'::regprocedure)) = 0 then
    raise exception 'Falta aplicar 058_avisos_uep_grupos.sql';
  end if;
  update public.funciones_activas set activa = true where clave = 'ultimo_en_pie';   -- ya lo está en producción

  insert into auth.users (id, email) values (u1, 'e058a@ensayo.invalid'), (u2, 'e058b@ensayo.invalid'), (u3, 'e058c@ensayo.invalid');
  insert into public.perfiles (id, usuario, pais_codigo) values (u1, 'ensayo058a', 'MX'), (u2, 'ensayo058b', 'MX'), (u3, 'ensayo058c', 'MX');
  insert into public.perfiles_privado (id, fecha_nacimiento, acepto_terminos_en, zona_horaria)
  select x, date '1990-01-01', now(), 'America/Mexico_City' from unnest(array[u1, u2, u3]) x;
  insert into public.temporadas (liga_id, nombre, inicia) values (v_mx, 'Ensayo 058', current_date + 1) returning id into v_t;
  insert into public.jornadas (temporada_id, numero, nombre, tipo, cuenta_para_tabla) values (v_t, 1, 'E1', 'regular', true) returning id into v_j;
  insert into public.jornadas (temporada_id, numero, nombre, tipo, cuenta_para_tabla) values (v_t, 2, 'E2', 'regular', true);
  for i in 1 .. 4 loop
    insert into public.equipos (liga_id, nombre, nombre_corto, abreviatura) values (v_mx, 'Ensayo ' || i, 'E' || i, 'EN' || i) returning id into v;
    eq := eq || v::int;
  end loop;
  insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en) values (v_j, v_mx, eq[1], eq[2], now() + interval '1 hour') returning id into v; pa := pa || v;
  insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en) values (v_j, v_mx, eq[3], eq[4], now() + interval '2 hours') returning id into v; pa := pa || v;
  perform public.uep_asegurar_ediciones(v_t);

  -- u1 crea dos grupos propios; u2 entra a los dos; u3 a ninguno.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u1::text, true);
  r := public.crear_grupo('Aviso A 058', 'liga-mx', 'ultimo_en_pie', false, null, v_t, 1::smallint, 'propia', 'dificil'); g1 := (r->>'id')::uuid; c1 := r->>'codigo';
  r := public.crear_grupo('Aviso B 058', 'liga-mx', 'ultimo_en_pie', false, null, v_t, 1::smallint, 'propia', 'normal'); g2 := (r->>'id')::uuid; c2 := r->>'codigo';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u2, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u2::text, true);
  perform public.unirse_a_grupo(c1); perform public.unirse_a_grupo(c2);
  perform public.elegir_uep_grupo(g1, pa[1], eq[1]);     -- u2 ya eligió en A; le falta B.
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);

  perform public.avisos_generar();
  en_horario := now() >= public.avisos_ajustar((select min(inicia_en) from public.partidos where jornada_id = v_j) - interval '3 hours', 'America/Mexico_City', true);

  if en_horario then
    select * into a from public.avisos_log where usuario_id = u1 and clave = 'uep:' || v_j;
    if found and a.cuerpo like '%te faltan 2 grupos%' and a.destino = '/uep/liga-mx' and a.urgente then oks := oks + 1;
      else fallas := fallas || ('u1_dos_grupos: ' || coalesce(a.cuerpo, 'sin aviso')); end if;
    select * into a from public.avisos_log where usuario_id = u2 and clave = 'uep:' || v_j;
    if found and a.cuerpo like '%te falta 1 grupo%' then oks := oks + 1; else fallas := fallas || ('u2_un_grupo: ' || coalesce(a.cuerpo, 'sin aviso')); end if;
    if (select count(*) from public.avisos_log where usuario_id in (u1, u2) and clave = 'uep:' || v_j) = 2 then oks := oks + 1; else fallas := fallas || 'uno_por_persona'::text; end if;
  else
    -- Fuera del horario de avisos de la zona: no debe salir nada (se reintenta en la siguiente corrida).
    if not exists (select 1 from public.avisos_log where usuario_id in (u1, u2) and clave = 'uep:' || v_j) then oks := oks + 3; else fallas := fallas || 'fuera_de_horario_salio'::text; end if;
  end if;
  if not exists (select 1 from public.avisos_log where usuario_id = u3) then oks := oks + 1; else fallas := fallas || 'u3_sin_grupos'::text; end if;

  -- Con todo elegido, nada nuevo; y una segunda corrida no duplica.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u1, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u1::text, true);
  perform public.elegir_uep_grupo(g1, pa[1], eq[1]); perform public.elegir_uep_grupo(g2, pa[2], eq[3]);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  delete from public.avisos_log where usuario_id = u1;
  perform public.avisos_generar(); perform public.avisos_generar();
  if not exists (select 1 from public.avisos_log where usuario_id = u1 and clave = 'uep:' || v_j) then oks := oks + 1; else fallas := fallas || 'u1_ya_eligio'::text; end if;
  if (select count(*) from public.avisos_log where usuario_id = u2 and clave = 'uep:' || v_j) <= 1 then oks := oks + 1; else fallas := fallas || 'sin_duplicados'::text; end if;

  raise exception 'ENSAYO %', jsonb_build_object('bien', oks, 'fallas', to_jsonb(fallas), 'en_horario', en_horario);
end $$;
