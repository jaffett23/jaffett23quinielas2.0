-- Migración de la v1 · 3 · Migrar
-- Escribe en la v2 lo que 02_mapear emparejó. Todo lo que toca a una cuenta que YA existía en la
-- v2 (las fusiones) queda en migracion_v1.bitacora, para que 05_deshacer lo devuelva tal cual; lo
-- de las cuentas nuevas se va solo al borrar la cuenta (todo cuelga de perfiles en cascada).
--
-- Qué pasa:
--   · Cuentas nuevas: auth.users y auth.identities como estaban en la v1 (mismo identificador y la
--     misma contraseña cifrada: nadie se registra de nuevo), perfil, datos privados con
--     origen_v1 = true y avisos con los valores de siempre. acepto_terminos_en es la de la v1, más
--     vieja que el corte de la 035: al entrar verán «Actualizamos los términos».
--   · Fusiones: a una cuenta de la v2 con el mismo correo se le agrega el acceso con correo y la
--     contraseña de la v1 (si no tenía) y origen_v1 = true; Claudini23 pasa a Pronos23 sin tocar
--     su acceso. Si los dos predijeron el mismo partido, gana la v1: era la competencia de verdad.
--   · Ligas, favoritos, amistades, grupos (con código nuevo de 8: la app no acepta los de 6),
--     predicciones, coronas por país y la insignia de fundador.
--   · Al final, los partidos tocados se vuelven a calificar con el motor de la v2.
--   · Se archiva sin migrar (esquema archivo_v1): Ligue 1, la Último en pie de la Liguilla y los
--     reportes, que eran pruebas.
-- No migra: fotos de perfil ni imágenes de grupo (van aparte, por Storage), tokens de push,
-- bitácoras ni contadores.
do $$ begin
  if (select count(*) from public.ligas where clave = 'serie-a') = 0 then raise exception 'Este no es el proyecto de la v2'; end if;
end $$;

create table if not exists migracion_v1.bitacora (
  id bigserial primary key,
  tabla text not null,
  accion text not null check (accion in ('insertado', 'cambiado')),
  clave jsonb not null,
  antes jsonb
);
create table if not exists migracion_v1.estado (
  id boolean primary key default true check (id),
  migrado_en timestamptz,
  resumen jsonb
);
-- Lo que se decidió durante el ensayo sobre los grupos (borrar uno, cambiarle el nombre) se
-- guarda aquí por su id de la v1, y se respeta en cada migración: el día del relevo la copia de la
-- v1 llega fresca, pero no se resucita un grupo de prueba ni se pierde un nombre nuevo.
create table if not exists migracion_v1.ajustes_grupo (
  v1 bigint primary key,
  accion text not null check (accion in ('borrar', 'nombre')),
  nombre text,
  anotado_en timestamptz not null default now()
);
create schema if not exists archivo_v1;
revoke all on schema archivo_v1 from public, anon, authenticated;

create or replace function migracion_v1.migrar() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cols text;
  n int;
  r jsonb := '{}';
  partidos_tocados bigint[];
begin
  if exists (select 1 from migracion_v1.estado where migrado_en is not null) then
    raise exception 'Ya hay una migración aplicada (%). Corre migracion_v1.deshacer() antes.', (select migrado_en from migracion_v1.estado);
  end if;
  if not exists (select 1 from migracion_v1.mapa_usuarios) then raise exception 'Corre migracion_v1.mapear() antes'; end if;
  delete from migracion_v1.bitacora;

  -- ── Cuentas nuevas: Auth tal cual ───────────────────────────────────────────
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns where table_schema = 'auth' and table_name = 'users' and is_generated = 'NEVER';
  execute format('insert into auth.users (%s) select %s from migracion_v1.copia c cross join lateral jsonb_populate_record(null::auth.users, c.fila) r
                  join migracion_v1.mapa_usuarios m on m.v1 = r.id and m.modo = ''nueva'' where c.tabla = ''auth.users''',
                 cols, (select string_agg('r.' || x, ', ') from unnest(string_to_array(cols, ', ')) x));
  get diagnostics n = row_count; r := r || jsonb_build_object('cuentas', n);

  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns where table_schema = 'auth' and table_name = 'identities' and is_generated = 'NEVER';
  execute format('insert into auth.identities (%s) select %s from migracion_v1.copia c cross join lateral jsonb_populate_record(null::auth.identities, c.fila) r
                  join migracion_v1.mapa_usuarios m on m.v1 = r.user_id and m.modo = ''nueva'' where c.tabla = ''auth.identities''',
                 cols, (select string_agg('r.' || x, ', ') from unnest(string_to_array(cols, ', ')) x));

  -- ── Fusiones por correo: el acceso con correo y contraseña de la v1 ─────────
  insert into migracion_v1.bitacora (tabla, accion, clave, antes)
  select 'auth.users', 'cambiado', jsonb_build_object('id', u.id), jsonb_build_object('encrypted_password', u.encrypted_password)
  from migracion_v1.mapa_usuarios m join auth.users u on u.id = m.v2
  where m.modo = 'fusion' and m.motivo = 'mismo correo en la v2' and coalesce(u.encrypted_password, '') = '';
  update auth.users u set encrypted_password = v1.fila->>'encrypted_password', updated_at = now()
  from migracion_v1.mapa_usuarios m join migracion_v1.copia v1 on v1.tabla = 'auth.users' and (v1.fila->>'id')::uuid = m.v1
  where u.id = m.v2 and m.modo = 'fusion' and m.motivo = 'mismo correo en la v2' and coalesce(u.encrypted_password, '') = '';

  with nuevas as (
    insert into auth.identities (id, user_id, provider, provider_id, identity_data, last_sign_in_at, created_at, updated_at)
    select gen_random_uuid(), m.v2, 'email', m.v2::text,
           jsonb_set(jsonb_set(i.fila->'identity_data', '{sub}', to_jsonb(m.v2::text)), '{email_verified}', 'true'::jsonb), null, now(), now()
    from migracion_v1.mapa_usuarios m
    join migracion_v1.copia i on i.tabla = 'auth.identities' and (i.fila->>'user_id')::uuid = m.v1 and i.fila->>'provider' = 'email'
    where m.modo = 'fusion' and m.motivo = 'mismo correo en la v2'
      and not exists (select 1 from auth.identities x where x.user_id = m.v2 and x.provider = 'email')
    returning id)
  insert into migracion_v1.bitacora (tabla, accion, clave) select 'auth.identities', 'insertado', jsonb_build_object('id', id) from nuevas;

  -- ── Perfiles ────────────────────────────────────────────────────────────────
  insert into public.perfiles (id, usuario, pais_codigo, es_ia, creado_en)
  select m.v2, p.fila->>'username', coalesce(p.fila->>'pais_iso2', 'MX'), false, (p.fila->>'creado_en')::timestamptz
  from migracion_v1.mapa_usuarios m join migracion_v1.copia p on p.tabla = 'public.perfiles' and (p.fila->>'id')::uuid = m.v1
  where m.modo = 'nueva';

  insert into public.perfiles_privado (id, fecha_nacimiento, zona_horaria, idioma, es_admin, acepto_terminos_en, acepta_email_en, origen_v1)
  select m.v2, (p.fila->>'fecha_nacimiento')::date, coalesce(p.fila->>'zona_horaria', 'America/Mexico_City'), 'es', false,
         coalesce((p.fila->>'acepto_terminos_en')::timestamptz, (p.fila->>'creado_en')::timestamptz),
         case when (p.fila->>'acepta_email')::boolean then (p.fila->>'acepta_email_en')::timestamptz end, true
  from migracion_v1.mapa_usuarios m join migracion_v1.copia p on p.tabla = 'public.perfiles' and (p.fila->>'id')::uuid = m.v1
  where m.modo = 'nueva';

  insert into public.preferencias_avisos (usuario_id)
  select v2 from migracion_v1.mapa_usuarios where modo = 'nueva' on conflict do nothing;

  insert into migracion_v1.bitacora (tabla, accion, clave, antes)
  select 'public.perfiles_privado', 'cambiado', jsonb_build_object('id', pp.id), jsonb_build_object('origen_v1', pp.origen_v1)
  from migracion_v1.mapa_usuarios m join public.perfiles_privado pp on pp.id = m.v2
  where m.modo = 'fusion' and not pp.origen_v1;
  update public.perfiles_privado pp set origen_v1 = true
  from migracion_v1.mapa_usuarios m where pp.id = m.v2 and m.modo = 'fusion';

  -- ── Ligas y favoritos ───────────────────────────────────────────────────────
  with x as (
    insert into public.ligas_usuario (usuario_id, liga_id, creado_en)
    select distinct on (m.v2, l.id) m.v2, l.id, (c.fila->>'agregada_en')::timestamptz
    from migracion_v1.copia c join migracion_v1.mapa_usuarios m on m.v1 = (c.fila->>'usuario_id')::uuid and m.v2 is not null
    join public.ligas l on l.clave = case c.fila->>'deporte_slug' when 'seriea' then 'serie-a' else c.fila->>'deporte_slug' end
    where c.tabla = 'public.ligas_usuario'
    on conflict do nothing
    returning usuario_id, liga_id)
  insert into migracion_v1.bitacora (tabla, accion, clave)
  select 'public.ligas_usuario', 'insertado', jsonb_build_object('usuario_id', x.usuario_id, 'liga_id', x.liga_id)
  from x join migracion_v1.mapa_usuarios m on m.v2 = x.usuario_id and m.modo = 'fusion';

  with x as (
    insert into public.equipos_favoritos (usuario_id, equipo_id, creado_en)
    select distinct on (m.v2, e.v2) m.v2, e.v2, (c.fila->>'agregado_en')::timestamptz
    from migracion_v1.copia c join migracion_v1.mapa_usuarios m on m.v1 = (c.fila->>'usuario_id')::uuid and m.v2 is not null
    join migracion_v1.mapa_equipos e on e.v1 = (c.fila->>'equipo_id')::bigint
    where c.tabla = 'public.equipos_favoritos'
    on conflict do nothing
    returning usuario_id, equipo_id)
  insert into migracion_v1.bitacora (tabla, accion, clave)
  select 'public.equipos_favoritos', 'insertado', jsonb_build_object('usuario_id', x.usuario_id, 'equipo_id', x.equipo_id)
  from x join migracion_v1.mapa_usuarios m on m.v2 = x.usuario_id and m.modo = 'fusion';

  -- ── Amistades: la IA no tiene amigos; un par repetido o al revés, una sola vez ─
  with x as (
    insert into public.amistades (solicitante_id, receptor_id, estatus, creado_en)
    select distinct on (least(a.v2, b.v2), greatest(a.v2, b.v2)) a.v2, b.v2, c.fila->>'estatus', (c.fila->>'creado_en')::timestamptz
    from migracion_v1.copia c
    join migracion_v1.mapa_usuarios a on a.v1 = (c.fila->>'solicitante_id')::uuid and a.v2 is not null
    join migracion_v1.mapa_usuarios b on b.v1 = (c.fila->>'destinatario_id')::uuid and b.v2 is not null
    where c.tabla = 'public.amistades' and a.v2 <> b.v2 and c.fila->>'estatus' in ('pendiente', 'aceptada')
      and public.pronos_id() not in (a.v2, b.v2)
      and not exists (select 1 from public.amistades y where (y.solicitante_id, y.receptor_id) in ((a.v2, b.v2), (b.v2, a.v2)))
    order by least(a.v2, b.v2), greatest(a.v2, b.v2), (c.fila->>'estatus' = 'aceptada') desc
    on conflict do nothing
    returning solicitante_id, receptor_id)
  insert into migracion_v1.bitacora (tabla, accion, clave)
  select 'public.amistades', 'insertado', jsonb_build_object('solicitante_id', solicitante_id, 'receptor_id', receptor_id) from x;
  get diagnostics n = row_count; r := r || jsonb_build_object('amistades', n);

  -- ── Grupos: código nuevo, la IA dentro si Claudini23 estaba ─────────────────
  drop table if exists migracion_v1.mapa_grupos;
  create table migracion_v1.mapa_grupos (v1 bigint primary key, v2 uuid not null default gen_random_uuid());
  insert into migracion_v1.mapa_grupos (v1) select (fila->>'id')::bigint from migracion_v1.copia where tabla = 'public.grupos' and (fila->>'activa')::boolean
    and (fila->>'id')::bigint not in (select v1 from migracion_v1.ajustes_grupo where accion = 'borrar');

  insert into public.grupos (id, nombre, liga_id, modalidad, publico, admin_id, creado_en, con_ia)
  select mg.v2, coalesce((select a.nombre from migracion_v1.ajustes_grupo a where a.v1 = mg.v1 and a.accion = 'nombre'), left(g.fila->>'nombre', 40)), l.id, 'quiniela', false,
    coalesce(
      (select mu.v2 from migracion_v1.copia gm join migracion_v1.mapa_usuarios mu on mu.v1 = (gm.fila->>'usuario_id')::uuid and mu.v2 is not null and mu.v2 <> public.pronos_id()
        where gm.tabla = 'public.grupo_miembros' and (gm.fila->>'grupo_id')::bigint = mg.v1 and gm.fila->>'rol' = 'admin' order by (gm.fila->>'unido_en') limit 1),
      (select mu.v2 from migracion_v1.mapa_usuarios mu where mu.v1 = (g.fila->>'creador_id')::uuid and mu.v2 <> public.pronos_id()),
      (select mu.v2 from migracion_v1.copia gm join migracion_v1.mapa_usuarios mu on mu.v1 = (gm.fila->>'usuario_id')::uuid and mu.v2 is not null and mu.v2 <> public.pronos_id()
        where gm.tabla = 'public.grupo_miembros' and (gm.fila->>'grupo_id')::bigint = mg.v1 order by (gm.fila->>'unido_en') limit 1)),
    (g.fila->>'creado_en')::timestamptz,
    exists (select 1 from migracion_v1.copia gm join migracion_v1.mapa_usuarios mu on mu.v1 = (gm.fila->>'usuario_id')::uuid
            where gm.tabla = 'public.grupo_miembros' and (gm.fila->>'grupo_id')::bigint = mg.v1 and mu.v2 = public.pronos_id())
  from migracion_v1.mapa_grupos mg
  join migracion_v1.copia g on g.tabla = 'public.grupos' and (g.fila->>'id')::bigint = mg.v1
  join public.ligas l on l.clave = case g.fila->>'deporte_slug' when 'seriea' then 'serie-a' else g.fila->>'deporte_slug' end;
  get diagnostics n = row_count; r := r || jsonb_build_object('grupos', n);
  delete from migracion_v1.mapa_grupos mg where not exists (select 1 from public.grupos g where g.id = mg.v2);

  insert into public.grupo_miembros (grupo_id, usuario_id, unido_en)
  select distinct on (mg.v2, mu.v2) mg.v2, mu.v2, (gm.fila->>'unido_en')::timestamptz
  from migracion_v1.copia gm
  join migracion_v1.mapa_grupos mg on mg.v1 = (gm.fila->>'grupo_id')::bigint
  join migracion_v1.mapa_usuarios mu on mu.v1 = (gm.fila->>'usuario_id')::uuid and mu.v2 is not null and mu.v2 <> public.pronos_id()
  where gm.tabla = 'public.grupo_miembros'
  on conflict do nothing;
  get diagnostics n = row_count; r := r || jsonb_build_object('miembros', n);

  -- ── Predicciones: gana la v1 ────────────────────────────────────────────────
  drop table if exists pend;
  create temp table pend on commit drop as
  select distinct on (mu.v2, mp.v2) mu.v2 usuario_id, mp.v2 partido_id, (c.fila->>'pred_local')::smallint l, (c.fila->>'pred_visitante')::smallint v,
         (c.fila->>'creado_en')::timestamptz creado, (c.fila->>'actualizado_en')::timestamptz actualizado, mu.modo
  from migracion_v1.copia c
  join migracion_v1.mapa_usuarios mu on mu.v1 = (c.fila->>'usuario_id')::uuid and mu.v2 is not null
  join migracion_v1.mapa_partidos mp on mp.v1 = (c.fila->>'partido_id')::bigint
  where c.tabla = 'public.predicciones'
  order by mu.v2, mp.v2, (c.fila->>'actualizado_en')::timestamptz desc;

  insert into migracion_v1.bitacora (tabla, accion, clave, antes)
  select 'public.predicciones', 'cambiado', jsonb_build_object('usuario_id', p.usuario_id, 'partido_id', p.partido_id),
         jsonb_build_object('local', p.local, 'visitante', p.visitante, 'creado_en', p.creado_en, 'actualizado_en', p.actualizado_en)
  from pend x join public.predicciones p on p.usuario_id = x.usuario_id and p.partido_id = x.partido_id;
  insert into migracion_v1.bitacora (tabla, accion, clave)
  select 'public.predicciones', 'insertado', jsonb_build_object('usuario_id', x.usuario_id, 'partido_id', x.partido_id)
  from pend x where x.modo = 'fusion' and not exists (select 1 from public.predicciones p where p.usuario_id = x.usuario_id and p.partido_id = x.partido_id);

  insert into public.predicciones (usuario_id, partido_id, local, visitante, creado_en, actualizado_en)
  select usuario_id, partido_id, l, v, creado, coalesce(actualizado, creado) from pend
  on conflict (usuario_id, partido_id) do update set local = excluded.local, visitante = excluded.visitante,
    creado_en = excluded.creado_en, actualizado_en = excluded.actualizado_en;
  get diagnostics n = row_count; r := r || jsonb_build_object('predicciones', n);

  -- ── Coronas y podios por país ───────────────────────────────────────────────
  with x as (
    insert into public.reconocimientos (jornada_id, ambito, ambito_id, usuario_id, puesto)
    select mj.v2, 'pais', c.fila->>'pais_iso2', mu.v2, (c.fila->>'posicion')::smallint
    from migracion_v1.copia c
    join migracion_v1.mapa_jornadas mj on mj.v1 = (c.fila->>'periodo_id')::bigint
    join migracion_v1.mapa_usuarios mu on mu.v1 = (c.fila->>'usuario_id')::uuid and mu.v2 is not null
    where c.tabla = 'public.reconocimientos'
    on conflict do nothing
    returning jornada_id, ambito, ambito_id, usuario_id)
  insert into migracion_v1.bitacora (tabla, accion, clave)
  select 'public.reconocimientos', 'insertado', jsonb_build_object('jornada_id', x.jornada_id, 'ambito', x.ambito, 'ambito_id', x.ambito_id, 'usuario_id', x.usuario_id)
  from x join migracion_v1.mapa_usuarios m on m.v2 = x.usuario_id and m.modo = 'fusion';
  r := r || jsonb_build_object('reconocimientos', (select count(*) from public.reconocimientos x join migracion_v1.mapa_usuarios m on m.v2 = x.usuario_id));

  -- ── Insignia de fundador: quien jugó la v1 (la IA no) ───────────────────────
  with x as (
    insert into public.insignias_usuario (usuario_id, insignia_clave, referencia, obtenida_en)
    select m.v2, 'fundador', '', coalesce((p.fila->>'creado_en')::timestamptz, now())
    from migracion_v1.mapa_usuarios m join migracion_v1.copia p on p.tabla = 'public.perfiles' and (p.fila->>'id')::uuid = m.v1
    where m.v2 is not null and m.v2 <> public.pronos_id()
    on conflict do nothing
    returning usuario_id)
  insert into migracion_v1.bitacora (tabla, accion, clave)
  select 'public.insignias_usuario', 'insertado', jsonb_build_object('usuario_id', x.usuario_id, 'insignia_clave', 'fundador', 'referencia', '')
  from x join migracion_v1.mapa_usuarios m on m.v2 = x.usuario_id and m.modo = 'fusion';

  -- ── Archivo: lo que no tiene dónde vivir en la v2 ───────────────────────────
  drop table if exists archivo_v1.predicciones_ligue1, archivo_v1.ultimo_en_pie, archivo_v1.reportes;
  create table archivo_v1.predicciones_ligue1 as
  select c.fila prediccion, to_jsonb(m) partido, mu.v2 usuario_v2
  from migracion_v1.copia c join migracion_v1.v_partidos m on m.id = (c.fila->>'partido_id')::bigint
  left join migracion_v1.mapa_usuarios mu on mu.v1 = (c.fila->>'usuario_id')::uuid
  where c.tabla = 'public.predicciones' and m.deporte = 'ligue1';
  create table archivo_v1.ultimo_en_pie as select tabla, fila from migracion_v1.copia where tabla in ('public.uep_elecciones', 'public.uep_estado');
  create table archivo_v1.reportes as select fila from migracion_v1.copia where tabla = 'public.reportes';

  -- ── Recalificar con el motor de la v2 ───────────────────────────────────────
  select array_agg(distinct partido_id) into partidos_tocados from pend;
  update public.partidos set calificado_en = null where id = any (partidos_tocados) and estatus in ('final', 'cancelado');
  r := r || jsonb_build_object('calificar', public.calificar());

  insert into migracion_v1.estado (id, migrado_en, resumen) values (true, now(), r)
  on conflict (id) do update set migrado_en = excluded.migrado_en, resumen = excluded.resumen;
  return r;
end;
$$;
revoke all on function migracion_v1.migrar() from public, anon, authenticated;

select migracion_v1.migrar();
