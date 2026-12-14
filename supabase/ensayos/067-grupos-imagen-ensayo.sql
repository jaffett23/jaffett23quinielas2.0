-- Ensayo de la 067 · se corre DESPUÉS de aplicarla, en el SQL Editor, en un solo bloque.
-- Crea dos grupos de prueba con dos personas reales, prueba y lo deshace todo: termina SIEMPRE
-- en un error «ENSAYO 067: N de N bien.» (ese error es lo que borra todo lo que hizo).
do $t$
declare
  a uuid; b uuid; g uuid; cod text; g2 uuid;
  r text := ''; ok int := 0; mal int := 0; v jsonb; x text; nuevo jsonb; err text;
begin
  -- Dos personas de verdad (no Pronos) con su fila privada.
  select p.id into a from public.perfiles p join public.perfiles_privado pp on pp.id = p.id
    where not p.es_ia and not pp.es_revision and (pp.suspendida_hasta is null or pp.suspendida_hasta < now()) order by p.creado_en limit 1;
  select p.id into b from public.perfiles p join public.perfiles_privado pp on pp.id = p.id
    where not p.es_ia and not pp.es_revision and (pp.suspendida_hasta is null or pp.suspendida_hasta < now()) and p.id <> a order by p.creado_en limit 1;
  if a is null or b is null then raise exception 'ENSAYO 067: faltan dos personas para probar'; end if;

  -- A crea un grupo público de quiniela y le pone la portada «cancha».
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  nuevo := public.crear_grupo('Ensayo 067', 'liga-mx', 'quiniela', true);
  g := (nuevo->>'id')::uuid; cod := nuevo->>'codigo';
  perform public.portada_grupo(g, 'cancha');

  -- 1-3. Las tres lecturas de quien es miembro traen la portada.
  select portada into x from public.mis_grupos() where id = g;
  if x = 'cancha' then ok := ok + 1; else mal := mal + 1; r := r || ' [1 mis_grupos=' || coalesce(x, 'null') || ']'; end if;
  v := public.grupo_abierto(g);
  if v->>'portada' = 'cancha' and v ? 'imagen' then ok := ok + 1; else mal := mal + 1; r := r || ' [2 grupo_abierto]'; end if;
  v := public.grupo_por_codigo(cod);
  if v->>'portada' = 'cancha' then ok := ok + 1; else mal := mal + 1; r := r || ' [3 grupo_por_codigo]'; end if;

  -- 4-5. Una foto aprobada sale; una que no está aprobada, no.
  update public.grupos set imagen_url = 'https://ejemplo.invalid/foto.jpg', imagen_estado = 'aprobada' where id = g;
  select imagen into x from public.mis_grupos() where id = g;
  if x = 'https://ejemplo.invalid/foto.jpg' then ok := ok + 1; else mal := mal + 1; r := r || ' [4 aprobada]'; end if;
  update public.grupos set imagen_estado = 'sin_imagen' where id = g;
  select imagen into x from public.mis_grupos() where id = g;
  if x is null then ok := ok + 1; else mal := mal + 1; r := r || ' [5 sin aprobar sale]'; end if;

  -- 6. B lo ve en el catálogo con su portada.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select portada into x from public.grupos_publicos() where id = g;
  if x = 'cancha' then ok := ok + 1; else mal := mal + 1; r := r || ' [6 catalogo=' || coalesce(x, 'null') || ']'; end if;

  -- 7-9. Archivado desde el panel: fuera del catálogo, del código y de «Mis grupos».
  update public.grupos set archivado_en = now() where id = g;
  if not exists (select 1 from public.grupos_publicos() where id = g) then ok := ok + 1; else mal := mal + 1; r := r || ' [7 catalogo archivado]'; end if;
  if public.grupo_por_codigo(cod) is null then ok := ok + 1; else mal := mal + 1; r := r || ' [8 codigo archivado]'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  if not exists (select 1 from public.mis_grupos() where id = g) then ok := ok + 1; else mal := mal + 1; r := r || ' [9 mis_grupos archivado]'; end if;

  -- 10. Último en pie apagado: no se crea su grupo.
  update public.funciones_activas set activa = false where clave = 'ultimo_en_pie' and pais_codigo is null;
  begin
    perform public.crear_grupo('Ensayo 067 uep', 'liga-mx', 'ultimo_en_pie', false);
    mal := mal + 1; r := r || ' [10 se creo con UeP apagado]';
  exception when others then
    get stacked diagnostics err = message_text;
    if err = 'uep_cerrado' then ok := ok + 1; else mal := mal + 1; r := r || ' [10 ' || err || ']'; end if;
  end;

  -- 11-12. La cuenta de revisión: su grupo nace privado y no se vuelve público al editar.
  update public.perfiles_privado set es_revision = true where id = b;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  g2 := (public.crear_grupo('Ensayo 067 rev', 'liga-mx', 'quiniela', true)->>'id')::uuid;
  if not (select publico from public.grupos where id = g2) then ok := ok + 1; else mal := mal + 1; r := r || ' [11 revision nace publico]'; end if;
  perform public.editar_grupo(g2, null, true);
  if not (select publico from public.grupos where id = g2) then ok := ok + 1; else mal := mal + 1; r := r || ' [12 revision lo hizo publico]'; end if;

  -- 13. Alguien normal sí lo cambia de privado a público.
  update public.perfiles_privado set es_revision = false where id = b;
  perform public.editar_grupo(g2, null, true);
  if (select publico from public.grupos where id = g2) then ok := ok + 1; else mal := mal + 1; r := r || ' [13 normal no pudo hacerlo publico]'; end if;

  raise exception 'ENSAYO 067: % de % bien.%', ok, ok + mal, r;
end $t$;
