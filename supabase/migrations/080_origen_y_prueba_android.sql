-- 080 · De dónde llega la gente (?r=) y el aviso de la prueba de Android en la app web
-- ---------------------------------------------------------------------------
-- Marketing de lanzamiento, semana 1 (docs/etapa-6/decisiones.md §14). Validado por Braulio el
-- 21 de diciembre de 2026, 11:23 CDMX:
--   · 73 · origen de las visitas, D1–D9: se CUENTA cuánta gente trae cada red, no se identifica a
--     nadie (el mismo principio que la 065 de la v1). Una tabla de números por día de México,
--     origen, evento y detalle. Ni usuario, ni IP, ni aparato.
--   · 74 · aviso de Android, variante A (franja en Inicio), D2: la prueba cerrada «alpha» de Play usa
--     listas de correo, así que quien juega en la app web desde un Android deja su Gmail y Braulio
--     lo agrega a mano. La petición vive aquí hasta que la app salga a producción en Play.
--   · 75 · aviso de privacidad v6 (cambio menor): el Gmail de la prueba y la cookie del origen ya
--     están nombrados en /privacidad.
--
-- Piezas:
--   1. conteo_origen + contar_origen(origen, evento, detalle) · anon y authenticated.
--      visita: tienda_apple | tienda_google | app_web | pagina (la suma el proxy del sitio).
--      alta:   web | app_ios | app_android (la suma la app justo después de crear_perfil), solo con
--              sesión, perfil de menos de una hora y UNA vez por cuenta (perfiles_privado.origen_contado,
--              que dice QUE contó, nunca qué origen).
--   2. config.aviso_android: 'prueba' | 'tienda' | 'apagado'. Encender o apagar = cambiar la fila.
--   3. prueba_android (una fila por cuenta: el correo y si ya se agregó) y sus funciones:
--      aviso_android() y pedir_prueba_android(correo) para la app; admin_prueba_android() y
--      admin_prueba_android_marcar(usuarios) para el panel. Al pasar config.aviso_android a 'tienda'
--      un disparador borra todas las filas: el correo solo servía para la prueba cerrada.
--
-- Idempotente. No toca datos de nadie.

do $$ begin
  if to_regclass('public.perfiles_privado') is null or to_regclass('public.config') is null
     or to_regprocedure('public.admin_ok()') is null or to_regprocedure('public.grupo_por_enlace(text)') is null then
    raise exception 'Proyecto equivocado: faltan perfiles_privado, config, admin_ok (024) o la 079. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. El origen de las visitas ──────────────────────────────────────────────
create table if not exists public.conteo_origen (
  dia     date    not null,
  origen  text    not null check (origen ~ '^[a-z0-9][a-z0-9_-]{0,31}$'),
  evento  text    not null check (evento in ('visita', 'alta')),
  detalle text    not null,
  n       integer not null default 0 check (n >= 0),
  primary key (dia, origen, evento, detalle),
  constraint conteo_origen_detalle check (
    (evento = 'visita' and detalle in ('tienda_apple', 'tienda_google', 'app_web', 'pagina'))
    or (evento = 'alta' and detalle in ('web', 'app_ios', 'app_android')))
);

comment on table public.conteo_origen is
  '080 · Visitas y altas por día (de México), origen (el ?r= del enlace) y detalle. Solo números: no guarda quién. Escribe contar_origen(); lee quien administra.';

alter table public.conteo_origen enable row level security;
drop policy if exists conteo_origen_lee_admin on public.conteo_origen;
create policy conteo_origen_lee_admin on public.conteo_origen for select to authenticated using ((select public.es_admin()));
revoke all on table public.conteo_origen from anon, authenticated;
grant select on table public.conteo_origen to authenticated;

alter table public.perfiles_privado add column if not exists origen_contado boolean not null default false;
comment on column public.perfiles_privado.origen_contado is
  '080 · El alta de esta cuenta ya se sumó a conteo_origen. Dice QUE contó, nunca de qué red.';

create or replace function public.contar_origen(p_origen text, p_evento text, p_detalle text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_origen text := lower(btrim(coalesce(p_origen, '')));
  v_dia date := (now() at time zone 'America/Mexico_City')::date;
  v_yo uuid := (select auth.uid());
begin
  if v_origen !~ '^[a-z0-9][a-z0-9_-]{0,31}$' then raise exception 'origen_invalido' using errcode = '22023'; end if;
  if p_evento = 'visita' then
    if p_detalle is null or p_detalle not in ('tienda_apple', 'tienda_google', 'app_web', 'pagina') then
      raise exception 'detalle_invalido' using errcode = '22023';
    end if;
  elsif p_evento = 'alta' then
    if p_detalle is null or p_detalle not in ('web', 'app_ios', 'app_android') then
      raise exception 'detalle_invalido' using errcode = '22023';
    end if;
    -- Una vez por cuenta y solo recién creada: lo marca la misma sentencia que lo comprueba.
    update public.perfiles_privado pp set origen_contado = true
    from public.perfiles p
    where pp.id = v_yo and p.id = pp.id and not pp.origen_contado and p.creado_en > now() - interval '1 hour';
    if not found then return; end if;
  else
    raise exception 'evento_invalido' using errcode = '22023';
  end if;
  insert into public.conteo_origen as c (dia, origen, evento, detalle, n) values (v_dia, v_origen, p_evento, p_detalle, 1)
  on conflict (dia, origen, evento, detalle) do update set n = c.n + 1;
end;
$$;

revoke all on function public.contar_origen(text, text, text) from public, anon, authenticated;
grant execute on function public.contar_origen(text, text, text) to anon, authenticated;
comment on function public.contar_origen(text, text, text) is
  '080 · Suma uno a conteo_origen. visita: cualquiera. alta: con sesión, perfil de menos de una hora y una vez por cuenta (si no, no hace nada).';

-- ── 2. El interruptor del aviso ──────────────────────────────────────────────
insert into public.config (clave, valor, nota) values
  ('aviso_android', '"prueba"'::jsonb,
   '080 · Aviso de Android en la app web: prueba (pide el Gmail para la prueba cerrada) | tienda (ya está en Google Play: se borran las peticiones) | apagado.')
on conflict (clave) do nothing;

-- ── 3. Las peticiones de la prueba cerrada ───────────────────────────────────
create table if not exists public.prueba_android (
  usuario_id  uuid primary key references public.perfiles on delete cascade,
  correo      text not null check (char_length(correo) <= 254 and correo ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'),
  cambios     smallint not null default 0 check (cambios between 0 and 3),
  pedido_en   timestamptz not null default now(),
  agregado_en timestamptz
);
comment on table public.prueba_android is
  '080 · Quien pidió entrar a la prueba cerrada de Android desde la app web: su Gmail y si Braulio ya lo agregó. Se vacía al pasar config.aviso_android a tienda.';
alter table public.prueba_android enable row level security;
revoke all on table public.prueba_android from anon, authenticated;

create or replace function public.aviso_android_estado()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select valor #>> '{}' from public.config where clave = 'aviso_android'), 'apagado');
$$;
revoke all on function public.aviso_android_estado() from public, anon, authenticated;

-- Lo que la app necesita para pintar la franja y la hoja: el estado y TU petición.
create or replace function public.aviso_android()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'estado', public.aviso_android_estado(),
    'correo', pa.correo,
    'agregado', pa.agregado_en is not null,
    'cambios_restantes', 3 - coalesce(pa.cambios, 0))
  from (select 1) uno
  left join public.prueba_android pa on pa.usuario_id = (select auth.uid());
$$;
revoke all on function public.aviso_android() from public, anon, authenticated;
grant execute on function public.aviso_android() to authenticated;

create or replace function public.pedir_prueba_android(p_correo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_correo text := lower(btrim(coalesce(p_correo, '')));
  v_previa public.prueba_android;
begin
  if v_yo is null or not exists (select 1 from public.perfiles where id = v_yo) then raise exception 'sin_sesion' using errcode = '42501'; end if;
  if public.aviso_android_estado() <> 'prueba' then raise exception 'prueba_cerrada' using errcode = '22023'; end if;
  if char_length(v_correo) > 254 or v_correo !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
    raise exception 'correo_invalido' using errcode = '22023';
  end if;
  select * into v_previa from public.prueba_android where usuario_id = v_yo for update;
  if not found then
    insert into public.prueba_android (usuario_id, correo) values (v_yo, v_correo);
  elsif v_previa.correo <> v_correo then
    if v_previa.cambios >= 3 then raise exception 'tope_cambios' using errcode = '22023'; end if;
    -- Otro correo es otra persona para Play: vuelve a la lista de pendientes.
    update public.prueba_android set correo = v_correo, cambios = cambios + 1, pedido_en = now(), agregado_en = null
    where usuario_id = v_yo;
  end if;
  return public.aviso_android();
end;
$$;
revoke all on function public.pedir_prueba_android(text) from public, anon, authenticated;
grant execute on function public.pedir_prueba_android(text) to authenticated;

-- El panel: las pendientes (para «Copiar todos») y cuántas ya están dentro.
create or replace function public.admin_prueba_android()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return jsonb_build_object(
    'estado', public.aviso_android_estado(),
    'agregadas', (select count(*) from public.prueba_android where agregado_en is not null),
    'pendientes', coalesce((
      select jsonb_agg(jsonb_build_object('usuario_id', pa.usuario_id, 'usuario', p.usuario, 'correo', pa.correo, 'pedido_en', pa.pedido_en) order by pa.pedido_en)
      from public.prueba_android pa join public.perfiles p on p.id = pa.usuario_id
      where pa.agregado_en is null), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_prueba_android() from public, anon, authenticated;
grant execute on function public.admin_prueba_android() to authenticated;

create or replace function public.admin_prueba_android_marcar(p_usuarios uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := public.admin_ok(); v_n integer;
begin
  update public.prueba_android set agregado_en = now()
  where usuario_id = any(coalesce(p_usuarios, '{}')) and agregado_en is null;
  get diagnostics v_n = row_count;
  perform public.admin_anotar(v_admin, 'prueba_android_agregar', 'agregados a la lista de Play', jsonb_build_object('n', v_n));
  return v_n;
end;
$$;
revoke all on function public.admin_prueba_android_marcar(uuid[]) from public, anon, authenticated;
grant execute on function public.admin_prueba_android_marcar(uuid[]) to authenticated;

-- Al salir a producción en Play, los correos ya no sirven para nada: se borran solos.
create or replace function public.prueba_android_vaciar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.clave = 'aviso_android' and new.valor #>> '{}' = 'tienda' then delete from public.prueba_android where true; end if;
  return new;
end;
$$;
revoke all on function public.prueba_android_vaciar() from public, anon, authenticated;
drop trigger if exists prueba_android_vaciar on public.config;
create trigger prueba_android_vaciar after insert or update of valor on public.config
  for each row when (new.clave = 'aviso_android') execute function public.prueba_android_vaciar();

-- ── Verificación: todo en true ──────────────────────────────────────────────
select
  has_function_privilege('anon', 'public.contar_origen(text, text, text)', 'execute') as anon_cuenta,
  not has_table_privilege('anon', 'public.conteo_origen', 'select') as anon_no_lee,
  not has_function_privilege('anon', 'public.pedir_prueba_android(text)', 'execute') as anon_no_pide,
  not has_function_privilege('authenticated', 'public.prueba_android_vaciar()', 'execute') as vaciar_interno,
  (select relrowsecurity from pg_class where oid = 'public.prueba_android'::regclass) as rls_peticiones,
  (select relrowsecurity from pg_class where oid = 'public.conteo_origen'::regclass) as rls_conteo,
  public.aviso_android_estado() in ('prueba', 'tienda', 'apagado') as estado_valido;
