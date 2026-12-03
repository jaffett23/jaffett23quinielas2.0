-- 037 · La cuenta de revisión de Apple y Google
-- Las tiendas piden una cuenta de prueba con correo y contraseña para revisar la app. Juega
-- como cualquiera —predice, entra a grupos, ve las tablas— pero NO compite con nadie:
--   · Su país es «ZZ · Revisión», inactivo (no sale en el selector). Todas las tablas por país
--     (liga, inicio, avisos, coronas, la ficha del partido) cuentan a la gente de TU país, así que
--     nadie la ve y ella no le quita un puesto a nadie. Esa es la exclusión de raíz.
--   · No sale al buscar personas ni en «Quizá los conozcas».
--   · Un grupo que cree es privado aunque pida público: no aparece en el catálogo de nadie.
-- La crea o la restaura `crear_cuenta_revision(correo, contraseña)`, que se corre a mano en el
-- SQL Editor: la contraseña se escribe ahí y no pasa por ningún otro lado. Es idempotente: si
-- un revisor borró la cuenta, la suspendió alguien o se olvidó la contraseña, correrla de nuevo
-- la deja lista (reactiva, misma contraseña, términos aceptados).

do $$ begin
  if to_regclass('public.perfiles_privado') is null or to_regprocedure('public.persona_buscable(text)') is null then
    raise exception 'Proyecto equivocado: faltan perfiles_privado o persona_buscable. Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.perfiles_privado add column if not exists es_revision boolean not null default false;

insert into public.paises (codigo, nombre, activo) values ('ZZ', 'Revisión', false)
on conflict (codigo) do update set activo = false;

create or replace function public.es_revision(p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select pp.es_revision from public.perfiles_privado pp where pp.id = p_usuario), false);
$$;
revoke all on function public.es_revision(uuid) from public, anon;
grant execute on function public.es_revision(uuid) to authenticated;

do $$
declare d text; n text;
begin
  -- Nadie la encuentra por su usuario.
  d := pg_get_functiondef('public.persona_buscable(text)'::regprocedure);
  if position('es_revision' in d) = 0 then
    n := replace(d, $x$lower(usuario) = lower(trim(coalesce(p_usuario, ''))) and not es_ia;$x$,
                    $x$lower(usuario) = lower(trim(coalesce(p_usuario, ''))) and not es_ia and not public.es_revision(id);$x$);
    if n = d then raise exception 'No se pudo parchar persona_buscable'; end if;
    execute n;
  end if;

  -- Ni en las sugerencias.
  d := pg_get_functiondef('public.mis_amigos(text)'::regprocedure);
  if position('es_revision' in d) = 0 then
    n := replace(d, $x$join public.perfiles p on p.id = m.usuario_id and not p.es_ia$x$,
                    $x$join public.perfiles p on p.id = m.usuario_id and not p.es_ia and not public.es_revision(p.id)$x$);
    if n = d then raise exception 'No se pudo parchar mis_amigos'; end if;
    execute n;
  end if;

  -- Sus grupos, siempre privados.
  d := pg_get_functiondef('public.crear_grupo(text, text, public.modalidad, boolean, integer)'::regprocedure);
  if position('es_revision' in d) = 0 then
    n := replace(d, $x$values (trim(p_nombre), v_liga, p_modalidad, p_publico,$x$,
                    $x$values (trim(p_nombre), v_liga, p_modalidad, p_publico and not public.es_revision(v_yo),$x$);
    if n = d then raise exception 'No se pudo parchar crear_grupo'; end if;
    execute n;
  end if;
end $$;

-- Crear o restaurar. Solo desde el SQL Editor (nadie más la puede ejecutar).
create or replace function public.crear_cuenta_revision(p_correo text, p_contrasena text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_correo text := lower(trim(p_correo));
  v_id uuid;
  v_usuario text := 'revision_tiendas';
  v_nueva boolean := false;
begin
  if v_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Correo inválido'; end if;
  if char_length(coalesce(p_contrasena, '')) < 12 then raise exception 'La contraseña necesita al menos 12 caracteres'; end if;

  select id into v_id from auth.users where lower(email) = v_correo;
  if v_id is null then
    v_nueva := true;
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current,
                            phone_change, phone_change_token, reauthentication_token, is_sso_user, is_anonymous)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_correo,
            extensions.crypt(p_contrasena, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
            '', '', '', '', '', '', '', '', false, false);
    insert into auth.identities (id, user_id, provider, provider_id, identity_data, created_at, updated_at)
    values (gen_random_uuid(), v_id, 'email', v_id::text,
            jsonb_build_object('sub', v_id::text, 'email', v_correo, 'email_verified', true, 'phone_verified', false), now(), now());
  else
    update auth.users set encrypted_password = extensions.crypt(p_contrasena, extensions.gen_salt('bf')),
      email_confirmed_at = coalesce(email_confirmed_at, now()), banned_until = null, deleted_at = null, updated_at = now()
    where id = v_id;
  end if;

  insert into public.perfiles (id, usuario, pais_codigo, es_ia)
  values (v_id, v_usuario, 'ZZ', false)
  on conflict (id) do update set pais_codigo = 'ZZ';

  insert into public.perfiles_privado (id, fecha_nacimiento, zona_horaria, idioma, acepto_terminos_en, es_revision)
  values (v_id, '1990-01-01', 'America/Mexico_City', 'es', now(), true)
  on conflict (id) do update set es_revision = true, acepto_terminos_en = now(),
    borrado_solicitado_en = null, suspendida_hasta = null, suspension_motivo = null;

  insert into public.preferencias_avisos (usuario_id) values (v_id) on conflict do nothing;
  -- Las seis ligas: que el revisor vea el juego completo.
  insert into public.ligas_usuario (usuario_id, liga_id) select v_id, l.id from public.ligas l where l.activa on conflict do nothing;

  return jsonb_build_object('cuenta', case when v_nueva then 'creada' else 'restaurada' end, 'usuario', v_usuario, 'correo', v_correo);
end;
$$;
revoke all on function public.crear_cuenta_revision(text, text) from public, anon, authenticated;

select (select activo from public.paises where codigo = 'ZZ') = false as zz_oculto,
       position('es_revision' in pg_get_functiondef('public.persona_buscable(text)'::regprocedure)) > 0 as busqueda,
       position('es_revision' in pg_get_functiondef('public.mis_amigos(text)'::regprocedure)) > 0 as sugerencias,
       position('es_revision' in pg_get_functiondef('public.crear_grupo(text, text, public.modalidad, boolean, integer)'::regprocedure)) > 0 as grupos;
