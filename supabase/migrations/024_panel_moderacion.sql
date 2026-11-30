-- 024 · Panel de administración, entrega 1: moderación
-- Decidido por Braulio el 30 de noviembre de 2026 (docs/etapa-4/19-panel-moderacion.html):
--   · Variante A: una sola bandeja con el detalle al lado.
--   · Se entra con la misma cuenta de la app y un código de una app de autenticación.
--   · Suspender: 7 días, 30 días o indefinido, con motivo. La persona entra, ve el
--     aviso y no puede llenar ni crear.
--   · Un administrador de grupo queda «a revisar» con 2 reclamos en 30 días.
--   · Cerrar un grupo es ARCHIVARLO: nadie entra ni lo ve; la historia se conserva.
--   · Los nombres de grupos públicos salen directo y se revisan si alguien los reporta.
--   · Un solo rol de administración.
-- La puerta está en la base, no en la pantalla: toda función `admin_*` exige el rol
-- Y que la sesión haya pasado el segundo factor (aal2). Cada acción escribe en
-- `auditoria` con su motivo.

do $$ begin
  if to_regprocedure('public.grupo_candados(uuid)') is null or to_regprocedure('public.yo_abierto()') is null then
    raise exception 'Proyecto equivocado: faltan grupo_candados (018) o yo_abierto (021). Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.perfiles_privado add column if not exists suspendida_hasta timestamptz;
alter table public.perfiles_privado add column if not exists suspension_motivo text;
alter table public.grupos add column if not exists archivado_en timestamptz;
alter table public.reportes add column if not exists nota_atencion text;
alter table public.reportes add column if not exists atendido_por uuid references public.perfiles on delete set null;
create index if not exists reportes_pendientes on public.reportes (creado_en) where atendido_en is null;
create index if not exists auditoria_fecha on public.auditoria (creado_en desc);

-- ── La puerta ───────────────────────────────────────────────────────────────
create or replace function public.admin_ok()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null or not public.es_admin() then raise exception 'no_admin'; end if;
  if coalesce((select auth.jwt()) ->> 'aal', '') <> 'aal2' then raise exception 'falta_segundo_factor'; end if;
  return v_yo;
end;
$$;

create or replace function public.admin_anotar(p_actor uuid, p_accion text, p_motivo text, p_detalle jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.auditoria (actor_id, accion, detalle) values (p_actor, p_accion, coalesce(p_detalle, '{}'::jsonb) || jsonb_build_object('motivo', p_motivo));
$$;

-- El motivo de una acción que no se deshace sola: diez caracteres como mínimo.
create or replace function public.admin_motivo(p text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if p is null or char_length(trim(p)) < 10 then raise exception 'falta_motivo'; end if;
  return left(trim(p), 500);
end;
$$;

-- ── La suspensión ───────────────────────────────────────────────────────────
-- Una cuenta suspendida entra y mira, pero no llena marcadores, no elige en
-- Último en pie, no crea grupos y no entra a ninguno. Lo impiden cuatro
-- disparadores, no las pantallas: ninguna función hay que acordarse de tocarla.
create or replace function public.esta_suspendida(p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles_privado pp where pp.id = p_usuario and pp.suspendida_hasta > now());
$$;

create or replace function public.frenar_suspendidos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Solo frena a quien actúa con su sesión; la ingesta y Pronos no tienen sesión.
  if (select auth.uid()) is not null and public.esta_suspendida((select auth.uid())) then raise exception 'cuenta_suspendida'; end if;
  return new;
end;
$$;
drop trigger if exists frenar_suspendidos on public.predicciones;
create trigger frenar_suspendidos before insert or update on public.predicciones for each row execute function public.frenar_suspendidos();
drop trigger if exists frenar_suspendidos on public.uep_elecciones;
create trigger frenar_suspendidos before insert on public.uep_elecciones for each row execute function public.frenar_suspendidos();
drop trigger if exists frenar_suspendidos on public.grupos;
create trigger frenar_suspendidos before insert on public.grupos for each row execute function public.frenar_suspendidos();
drop trigger if exists frenar_suspendidos on public.grupo_miembros;
create trigger frenar_suspendidos before insert on public.grupo_miembros for each row execute function public.frenar_suspendidos();

-- ── Un grupo archivado no se ve ni se pisa ──────────────────────────────────
create or replace function public.grupo_visible(p_grupo uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.grupos g where g.id = p_grupo and g.archivado_en is null and (g.publico or public.es_miembro(g.id)));
$$;

-- Tres funciones largas que solo necesitan una condición más: se parchan sobre
-- su definición vigente, y la migración falla si el texto que busca ya no está.
do $$
declare v text; n text;
begin
  v := pg_get_functiondef('public.mis_grupos()'::regprocedure);
  if position('g.archivado_en is null' in v) = 0 then
    n := replace(v, 'join public.grupos g on g.id = m.grupo_id', 'join public.grupos g on g.id = m.grupo_id and g.archivado_en is null');
    if n = v then raise exception 'mis_grupos cambió: no encuentro dónde poner el archivo'; end if;
    execute n;
  end if;
  v := pg_get_functiondef('public.grupos_publicos()'::regprocedure);
  if position('g.archivado_en is null' in v) = 0 then
    n := replace(v, 'where g.publico and', 'where g.archivado_en is null and g.publico and');
    if n = v then raise exception 'grupos_publicos cambió: no encuentro dónde poner el archivo'; end if;
    execute n;
  end if;
  v := pg_get_functiondef('public.unirse_a_grupo(text, uuid)'::regprocedure);
  if position('archivado_en' in v) = 0 then
    n := replace(v, 'if public.grupo_vetado(v_grupo.id, v_yo)', 'if v_grupo.archivado_en is not null then raise exception ''grupo_no_encontrado''; end if;' || E'\n  ' || 'if public.grupo_vetado(v_grupo.id, v_yo)');
    if n = v then raise exception 'unirse_a_grupo cambió: no encuentro dónde poner el archivo'; end if;
    execute n;
  end if;
  v := pg_get_functiondef('public.grupo_por_codigo(text)'::regprocedure);
  if position('archivado_en' in v) = 0 then
    n := replace(v, 'where g.codigo = upper(trim(p_codigo))', 'where g.codigo = upper(trim(p_codigo)) and g.archivado_en is null');
    if n = v then raise exception 'grupo_por_codigo cambió: no encuentro dónde poner el archivo'; end if;
    execute n;
  end if;
  -- La app tiene que poder decirle a la persona que está suspendida.
  v := pg_get_functiondef('public.yo_abierto()'::regprocedure);
  if position('suspendida_hasta' in v) = 0 then
    n := replace(v, '''borrado_el'', pp.borrado_solicitado_en + interval ''14 days'')',
                    '''borrado_el'', pp.borrado_solicitado_en + interval ''14 days'',' || E'\n                  ' || '''suspendida_hasta'', case when pp.suspendida_hasta > now() then pp.suspendida_hasta end)');
    if n = v then raise exception 'yo_abierto cambió: no encuentro dónde poner la suspensión'; end if;
    execute n;
  end if;
end $$;

-- ── La bandeja ──────────────────────────────────────────────────────────────
-- Todo lo que pide respuesta, lo más viejo arriba. «a_revisar»: quien sacó a esa
-- persona acumula 2 o más reclamos en 30 días.
create or replace function public.admin_bandeja(p_atendidos boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'tipo', case when r.motivo = 'expulsion_injusta' then 'reclamo' else 'reporte' end, 'motivo', r.motivo,
      'creado_en', r.creado_en, 'atendido_en', r.atendido_en,
      'de', de.usuario, 'contra', con.usuario, 'grupo', g.nombre,
      'reclamos_30', (select count(*) from public.reportes x where x.usuario_id = r.usuario_id and x.motivo = 'expulsion_injusta' and x.creado_en > now() - interval '30 days')
    ) order by case when p_atendidos then r.atendido_en end desc, r.creado_en)
    from (select * from public.reportes y where (y.atendido_en is not null) = p_atendidos order by y.creado_en desc limit 200) r
    left join public.perfiles de on de.id = r.reportante_id
    left join public.perfiles con on con.id = r.usuario_id
    left join public.grupos g on g.id = r.grupo_id), '[]'::jsonb);
end;
$$;

create or replace function public.admin_caso(p_id bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.reportes%rowtype; x public.grupo_expulsiones%rowtype;
begin
  perform public.admin_ok();
  select * into r from public.reportes where id = p_id;
  if not found then return null; end if;
  if r.motivo = 'expulsion_injusta' then
    select * into x from public.grupo_expulsiones where id = (r.retrato->>'expulsion_id')::bigint;
  end if;
  return jsonb_build_object(
    'id', r.id, 'tipo', case when r.motivo = 'expulsion_injusta' then 'reclamo' else 'reporte' end, 'motivo', r.motivo, 'detalle', r.detalle,
    'retrato', r.retrato, 'creado_en', r.creado_en, 'atendido_en', r.atendido_en, 'nota', r.nota_atencion,
    'atendido_por', (select usuario from public.perfiles where id = r.atendido_por),
    'de', (select jsonb_build_object('id', p.id, 'usuario', p.usuario, 'alta', p.creado_en) from public.perfiles p where p.id = r.reportante_id),
    'contra', (select jsonb_build_object('id', p.id, 'usuario', p.usuario, 'alta', p.creado_en,
                 'reclamos_30', (select count(*) from public.reportes y where y.usuario_id = p.id and y.motivo = 'expulsion_injusta' and y.creado_en > now() - interval '30 days'),
                 'expulsiones_30', (select count(*) from public.grupo_expulsiones y where y.por_id = p.id and y.creado_en > now() - interval '30 days'),
                 'ultimas', coalesce((select jsonb_agg(jsonb_build_object('usuario', pu.usuario, 'motivo', y.motivo, 'fecha', y.creado_en, 'reclamo', y.reclamado_en is not null) order by y.creado_en desc)
                                      from (select * from public.grupo_expulsiones z where z.por_id = p.id order by z.creado_en desc limit 8) y join public.perfiles pu on pu.id = y.usuario_id), '[]'::jsonb))
               from public.perfiles p where p.id = r.usuario_id),
    'grupo', (select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'publico', g.publico, 'archivado', g.archivado_en is not null,
                'administra', (select usuario from public.perfiles where id = g.admin_id),
                'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id))
              from public.grupos g where g.id = r.grupo_id),
    'expulsion', case when x.id is not null then jsonb_build_object('id', x.id, 'motivo', x.motivo, 'fecha', x.creado_en, 'vetado', x.levantado_en is null) end,
    -- El motivo dado no cuadra con lo que la base vio en ese momento.
    'choca', x.id is not null and x.motivo = 'inactivo' and coalesce((r.retrato->>'inactivo')::boolean, false) = false
  );
end;
$$;

create or replace function public.admin_atender(p_id bigint, p_nota text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok();
begin
  update public.reportes set atendido_en = now(), atendido_por = v_yo, nota_atencion = left(nullif(trim(coalesce(p_nota, '')), ''), 500)
   where id = p_id and atendido_en is null;
  if not found then raise exception 'ya_atendido'; end if;
  perform public.admin_anotar(v_yo, 'reporte_atendido', p_nota, jsonb_build_object('reporte', p_id));
end;
$$;

create or replace function public.admin_levantar_veto(p_expulsion bigint, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); x record;
begin
  update public.grupo_expulsiones set levantado_en = now() where id = p_expulsion and levantado_en is null returning grupo_id, usuario_id into x;
  if not found then raise exception 'sin_veto'; end if;
  perform public.admin_anotar(v_yo, 'veto_levantado', v_motivo, jsonb_build_object('expulsion', p_expulsion, 'grupo', x.grupo_id, 'usuario', x.usuario_id));
end;
$$;

-- ── Grupos ──────────────────────────────────────────────────────────────────
create or replace function public.admin_grupos(p_buscar text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'modalidad', g.modalidad, 'publico', g.publico,
      'archivado', g.archivado_en is not null, 'creado_en', g.creado_en, 'administra', pa.usuario,
      'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
      'expulsiones', (select count(*) from public.grupo_expulsiones x where x.grupo_id = g.id)) order by g.creado_en desc)
    from (select * from public.grupos y
          where p_buscar is null or trim(p_buscar) = '' or y.nombre ilike '%' || trim(p_buscar) || '%' or y.codigo = upper(trim(p_buscar))
          order by y.creado_en desc limit 100) g
    join public.ligas l on l.id = g.liga_id left join public.perfiles pa on pa.id = g.admin_id), '[]'::jsonb);
end;
$$;

create or replace function public.admin_grupo(p_grupo uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return (
    select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'modalidad', g.modalidad, 'publico', g.publico, 'codigo', g.codigo,
      'archivado_en', g.archivado_en, 'creado_en', g.creado_en, 'administra', pa.usuario,
      'miembros', coalesce((select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'unido_en', m.unido_en, 'administra', p.id = g.admin_id) order by m.unido_en)
                            from public.grupo_miembros m join public.perfiles p on p.id = m.usuario_id where m.grupo_id = g.id), '[]'::jsonb),
      'movimientos', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'usuario', pu.usuario, 'por', pp.usuario, 'motivo', x.motivo, 'fecha', x.creado_en,
                                 'vetado', x.levantado_en is null, 'reclamo', x.reclamado_en is not null) order by x.creado_en desc)
                               from public.grupo_expulsiones x join public.perfiles pu on pu.id = x.usuario_id left join public.perfiles pp on pp.id = x.por_id
                               where x.grupo_id = g.id), '[]'::jsonb))
    from public.grupos g join public.ligas l on l.id = g.liga_id left join public.perfiles pa on pa.id = g.admin_id where g.id = p_grupo);
end;
$$;

-- Renombrar, pasar a privado o archivar. Solo cambia lo que llega.
create or replace function public.admin_grupo_cambiar(p_grupo uuid, p_motivo text, p_nombre text default null, p_privado boolean default null, p_archivar boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); antes public.grupos%rowtype;
begin
  select * into antes from public.grupos where id = p_grupo for update;
  if not found then raise exception 'grupo_no_encontrado'; end if;
  if p_nombre is not null and char_length(trim(p_nombre)) not between 3 and 40 then raise exception 'nombre_invalido'; end if;
  update public.grupos set
    nombre = coalesce(trim(p_nombre), nombre),
    publico = case when p_privado then false else publico end,
    archivado_en = case when p_archivar then coalesce(archivado_en, now()) when p_archivar = false then null else archivado_en end
  where id = p_grupo;
  perform public.admin_anotar(v_yo, case when p_archivar then 'grupo_archivado' when p_archivar = false then 'grupo_reabierto' when p_nombre is not null then 'grupo_renombrado' else 'grupo_a_privado' end,
    v_motivo, jsonb_build_object('grupo', p_grupo, 'nombre_antes', antes.nombre, 'nombre', coalesce(trim(p_nombre), antes.nombre), 'era_publico', antes.publico));
end;
$$;

-- Quitarle la administración a quien abusó: pasa al miembro más antiguo que no sea esa persona.
create or replace function public.admin_quitar_administracion(p_grupo uuid, p_motivo text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_antes uuid; v_nuevo uuid;
begin
  select admin_id into v_antes from public.grupos where id = p_grupo for update;
  if not found then raise exception 'grupo_no_encontrado'; end if;
  select m.usuario_id into v_nuevo from public.grupo_miembros m where m.grupo_id = p_grupo and m.usuario_id <> v_antes order by m.unido_en limit 1;
  if v_nuevo is null then raise exception 'sin_quien_la_reciba'; end if;
  update public.grupos set admin_id = v_nuevo where id = p_grupo;
  perform public.admin_anotar(v_yo, 'administracion_retirada', v_motivo, jsonb_build_object('grupo', p_grupo, 'antes', v_antes, 'ahora', v_nuevo));
  return (select usuario::text from public.perfiles where id = v_nuevo);
end;
$$;

-- ── Cuentas ─────────────────────────────────────────────────────────────────
-- Buscar por usuario o por correo. Nunca devuelve marcadores ni nada de la sesión.
create or replace function public.admin_cuentas(p_buscar text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v text := lower(trim(coalesce(p_buscar, '')));
begin
  perform public.admin_ok();
  if char_length(v) < 2 then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'usuario', p.usuario, 'correo', u.email, 'pais', p.pais_codigo, 'alta', p.creado_en, 'es_ia', p.es_ia,
      'suspendida_hasta', case when pp.suspendida_hasta > now() then pp.suspendida_hasta end, 'borrado', pp.borrado_solicitado_en is not null) order by p.creado_en desc)
    from (select y.* from public.perfiles y join auth.users au on au.id = y.id
          where lower(y.usuario::text) like '%' || v || '%' or lower(au.email) like '%' || v || '%' order by y.creado_en desc limit 50) p
    join auth.users u on u.id = p.id join public.perfiles_privado pp on pp.id = p.id), '[]'::jsonb);
end;
$$;

create or replace function public.admin_cuenta(p_usuario uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return (
    select jsonb_build_object('id', p.id, 'usuario', p.usuario, 'correo', u.email, 'pais', p.pais_codigo, 'alta', p.creado_en, 'ultima_entrada', u.last_sign_in_at, 'es_ia', p.es_ia,
      'es_admin', pp.es_admin, 'suspendida_hasta', case when pp.suspendida_hasta > now() then pp.suspendida_hasta end, 'suspension_motivo', pp.suspension_motivo,
      'borrado_el', pp.borrado_solicitado_en + interval '14 days',
      'ligas', coalesce((select jsonb_agg(l.nombre order by l.orden) from public.ligas_usuario lu join public.ligas l on l.id = lu.liga_id where lu.usuario_id = p.id), '[]'::jsonb),
      'grupos', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'nombre', g.nombre, 'administra', g.admin_id = p.id) order by m.unido_en)
                          from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id where m.usuario_id = p.id), '[]'::jsonb),
      'predicciones', (select count(*) from public.predicciones pr where pr.usuario_id = p.id),
      'reportes_hechos', (select count(*) from public.reportes r where r.reportante_id = p.id),
      'reportes_recibidos', (select count(*) from public.reportes r where r.usuario_id = p.id),
      'expulsiones_hechas', (select count(*) from public.grupo_expulsiones x where x.por_id = p.id),
      'expulsiones_sufridas', (select count(*) from public.grupo_expulsiones x where x.usuario_id = p.id))
    from public.perfiles p join auth.users u on u.id = p.id join public.perfiles_privado pp on pp.id = p.id where p.id = p_usuario);
end;
$$;

-- p_dias: 7, 30 o null para indefinido. A quien administra no se le suspende desde aquí.
create or replace function public.admin_suspender(p_usuario uuid, p_dias integer, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo);
begin
  if p_dias is not null and p_dias not in (7, 30) then raise exception 'plazo_invalido'; end if;
  if p_usuario = v_yo or exists (select 1 from public.perfiles_privado where id = p_usuario and es_admin) then raise exception 'es_admin'; end if;
  if exists (select 1 from public.perfiles where id = p_usuario and es_ia) then raise exception 'es_ia'; end if;
  update public.perfiles_privado set suspendida_hasta = case when p_dias is null then 'infinity'::timestamptz else now() + make_interval(days => p_dias) end,
         suspension_motivo = v_motivo where id = p_usuario;
  if not found then raise exception 'cuenta_no_encontrada'; end if;
  perform public.admin_anotar(v_yo, 'cuenta_suspendida', v_motivo, jsonb_build_object('usuario', p_usuario, 'dias', p_dias));
end;
$$;

create or replace function public.admin_reactivar(p_usuario uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo);
begin
  update public.perfiles_privado set suspendida_hasta = null, suspension_motivo = null where id = p_usuario and suspendida_hasta is not null;
  if not found then raise exception 'no_suspendida'; end if;
  perform public.admin_anotar(v_yo, 'cuenta_reactivada', v_motivo, jsonb_build_object('usuario', p_usuario));
end;
$$;

-- ── Auditoría ───────────────────────────────────────────────────────────────
create or replace function public.admin_auditoria(p_limite integer default 100)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'accion', a.accion, 'por', p.usuario, 'fecha', a.creado_en, 'motivo', a.detalle->>'motivo',
      'grupo', (select nombre from public.grupos where id::text = a.detalle->>'grupo'),
      'usuario', (select usuario from public.perfiles where id::text = a.detalle->>'usuario'),
      'detalle', a.detalle - 'motivo') order by a.creado_en desc)
    from (select * from public.auditoria order by creado_en desc limit least(greatest(coalesce(p_limite, 100), 1), 500)) a
    left join public.perfiles p on p.id = a.actor_id), '[]'::jsonb);
end;
$$;

-- Lo que el panel necesita saber para pintar la puerta: quién soy, si administro
-- y si ya pasé el segundo factor. No exige nada: para eso se pregunta.
create or replace function public.admin_estado()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('usuario', (select usuario from public.perfiles where id = (select auth.uid())),
    'es_admin', public.es_admin(), 'aal', coalesce((select auth.jwt()) ->> 'aal', 'aal1'),
    'pendientes', case when public.es_admin() and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' then (select count(*) from public.reportes where atendido_en is null) end);
$$;

revoke execute on function public.admin_ok, public.admin_anotar, public.admin_motivo, public.esta_suspendida, public.frenar_suspendidos, public.admin_bandeja, public.admin_caso,
  public.admin_atender, public.admin_levantar_veto, public.admin_grupos, public.admin_grupo, public.admin_grupo_cambiar, public.admin_quitar_administracion,
  public.admin_cuentas, public.admin_cuenta, public.admin_suspender, public.admin_reactivar, public.admin_auditoria, public.admin_estado from public, anon, authenticated;
grant execute on function public.admin_bandeja, public.admin_caso, public.admin_atender, public.admin_levantar_veto, public.admin_grupos, public.admin_grupo, public.admin_grupo_cambiar,
  public.admin_quitar_administracion, public.admin_cuentas, public.admin_cuenta, public.admin_suspender, public.admin_reactivar, public.admin_auditoria, public.admin_estado to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'admin\_%' order by 1;
