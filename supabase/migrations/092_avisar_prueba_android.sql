-- 092 · Que no se pase quien pide entrar a la prueba de Android
-- ---------------------------------------------------------------------------
-- Pedido de Braulio, 28 de diciembre de 2026, 10:25 CDMX (docs/etapa-6/decisiones.md §26): una
-- alerta en el panel, un correo para él cuando alguien pida entrar, y otro con las instrucciones
-- para esa persona, por Resend.
--
--   · prueba_android.avisado_en y .instrucciones_en: cuándo salió cada correo. Valen solo si son
--     posteriores a pedido_en: si la persona cambia de Gmail (080), pedido_en se renueva y las dos
--     vuelven a contar como pendientes sin tocar esa función.
--   · prueba_android_por_avisar() y prueba_android_avisada(): las usa la tarea de cada 5 minutos,
--     con la llave secreta. Leer no marca: se marca hasta que Resend acepta el correo.
--   · admin_prueba_android(): suma `agregadas_lista`, para mandar las instrucciones desde el panel.
--   · admin_prueba_android_destino() y admin_prueba_android_enviada(): a quién van y que ya salieron.
--
-- La alerta del panel sale de admin_prueba_android() y no necesita esta migración.
-- Idempotente. No borra ni cambia datos de nadie.

do $$ begin
  if to_regclass('public.prueba_android') is null or to_regprocedure('public.admin_ok()') is null
     or to_regprocedure('public.aviso_android_estado()') is null or to_regclass('public.conteo_pasos') is null then
    raise exception 'Proyecto equivocado: falta la 080 (prueba_android) o la 085. Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.prueba_android add column if not exists avisado_en timestamptz;
alter table public.prueba_android add column if not exists instrucciones_en timestamptz;
comment on column public.prueba_android.avisado_en is '092 · Cuándo salió el correo a quien administra. Cuenta solo si es posterior a pedido_en.';
comment on column public.prueba_android.instrucciones_en is '092 · Cuándo salieron las instrucciones a esta persona. Cuenta solo si es posterior a pedido_en.';

-- ── El correo a quien administra ────────────────────────────────────────────
create or replace function public.prueba_android_por_avisar()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'leido_en', now(),
    'peticiones', case when public.aviso_android_estado() <> 'prueba' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('usuario_id', pa.usuario_id, 'usuario', p.usuario, 'correo', pa.correo, 'pedido_en', pa.pedido_en) order by pa.pedido_en)
      from public.prueba_android pa join public.perfiles p on p.id = pa.usuario_id
      where pa.agregado_en is null and (pa.avisado_en is null or pa.avisado_en < pa.pedido_en)), '[]'::jsonb) end,
    -- Las mismas direcciones del correo de las 8:00; si no hay, las cuentas que administran.
    'a', coalesce(
      (select case when jsonb_typeof(c.valor -> 'a') = 'array' and jsonb_array_length(c.valor -> 'a') > 0 then c.valor -> 'a' end
       from public.config c where c.clave = 'resumen_correo'),
      (select jsonb_agg(u.email) from public.perfiles_privado pp join auth.users u on u.id = pp.id where pp.es_admin and u.email is not null),
      '[]'::jsonb));
$$;
revoke all on function public.prueba_android_por_avisar() from public, anon, authenticated;
grant execute on function public.prueba_android_por_avisar() to service_role;

-- p_leido_en: lo que se pidió después de esa lectura no iba en el correo y sigue pendiente.
create or replace function public.prueba_android_avisada(p_usuarios uuid[], p_leido_en timestamptz)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  update public.prueba_android set avisado_en = now()
  where usuario_id = any(coalesce(p_usuarios, '{}')) and pedido_en <= p_leido_en;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.prueba_android_avisada(uuid[], timestamptz) from public, anon, authenticated;
grant execute on function public.prueba_android_avisada(uuid[], timestamptz) to service_role;

-- ── El panel ────────────────────────────────────────────────────────────────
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
      where pa.agregado_en is null), '[]'::jsonb),
    'agregadas_lista', coalesce((
      select jsonb_agg(jsonb_build_object('usuario_id', pa.usuario_id, 'usuario', p.usuario, 'correo', pa.correo, 'agregado_en', pa.agregado_en,
        'instrucciones_en', case when pa.instrucciones_en >= pa.pedido_en then pa.instrucciones_en end) order by pa.agregado_en desc)
      from public.prueba_android pa join public.perfiles p on p.id = pa.usuario_id
      where pa.agregado_en is not null), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_prueba_android() from public, anon, authenticated;
grant execute on function public.admin_prueba_android() to authenticated;

-- A quién van las instrucciones: solo a quien ya está agregado, para que el enlace le funcione.
create or replace function public.admin_prueba_android_destino(p_usuario uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform public.admin_ok();
  if public.aviso_android_estado() <> 'prueba' then raise exception 'prueba_cerrada' using errcode = '22023'; end if;
  select jsonb_build_object('usuario', p.usuario, 'correo', pa.correo) into r
  from public.prueba_android pa join public.perfiles p on p.id = pa.usuario_id
  where pa.usuario_id = p_usuario and pa.agregado_en is not null;
  if r is null then raise exception 'sin_agregar' using errcode = '22023'; end if;
  return r;
end;
$$;
revoke all on function public.admin_prueba_android_destino(uuid) from public, anon, authenticated;
grant execute on function public.admin_prueba_android_destino(uuid) to authenticated;

create or replace function public.admin_prueba_android_enviada(p_usuario uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := public.admin_ok();
begin
  update public.prueba_android set instrucciones_en = now() where usuario_id = p_usuario and agregado_en is not null;
  if not found then raise exception 'sin_agregar' using errcode = '22023'; end if;
  perform public.admin_anotar(v_admin, 'prueba_android_instrucciones', 'instrucciones enviadas por correo', jsonb_build_object('usuario_id', p_usuario));
end;
$$;
revoke all on function public.admin_prueba_android_enviada(uuid) from public, anon, authenticated;
grant execute on function public.admin_prueba_android_enviada(uuid) to authenticated;

-- ── Verificación: todo en true ──────────────────────────────────────────────
select
  (select count(*) = 2 from information_schema.columns where table_schema = 'public' and table_name = 'prueba_android' and column_name in ('avisado_en', 'instrucciones_en')) as columnas,
  has_function_privilege('service_role', 'public.prueba_android_por_avisar()', 'execute') as tarea_lee,
  not has_function_privilege('authenticated', 'public.prueba_android_por_avisar()', 'execute') as nadie_mas_lee,
  not has_function_privilege('authenticated', 'public.prueba_android_avisada(uuid[], timestamptz)', 'execute') as nadie_mas_marca,
  not has_function_privilege('anon', 'public.admin_prueba_android_destino(uuid)', 'execute') as anon_sin_panel,
  not has_table_privilege('authenticated', 'public.prueba_android', 'select') as tabla_cerrada;
