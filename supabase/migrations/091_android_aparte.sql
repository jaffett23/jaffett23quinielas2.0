-- 091 · Android se cuenta aparte
-- ---------------------------------------------------------------------------
-- Elegido por Braulio en tarjeta el 27 de diciembre de 2026, 10:01 CDMX («Solo contar los pasos»).
-- Un teléfono Android juega en la app web mientras la app no esté en Google Play, y hasta hoy se
-- contaba junto con las computadoras: no se sabía cuántos llegan ni en qué paso se van.
--
--   1. conteo_origen (080): la visita admite `web_android` y `pagina_android`; el alta, `web_android`.
--   2. conteo_pasos (085): la plataforma admite `web_android` y hay un paso nuevo, `acceso_visto`:
--      vio la pantalla para entrar o registrarse.
--
-- Sigue siendo un número por día: ni usuario, ni IP, ni aparato. Lo ya contado no cambia, y desde
-- hoy `web` y `app_web` quieren decir «la web, menos los teléfonos Android». Idempotente. Se corre
-- ANTES de publicar el sitio: lo de hoy sigue contando igual con ella puesta.

do $$ begin
  if to_regclass('public.conteo_origen') is null or to_regclass('public.conteo_pasos') is null
     or to_regprocedure('public.contar_origen(text, text, text)') is null or to_regprocedure('public.contar_paso(text, text)') is null then
    raise exception 'Proyecto equivocado: faltan conteo_origen (080) o conteo_pasos (085). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Las visitas y las altas ───────────────────────────────────────────────
alter table public.conteo_origen drop constraint if exists conteo_origen_detalle;
alter table public.conteo_origen add constraint conteo_origen_detalle check (
  (evento = 'visita' and detalle in ('tienda_apple', 'tienda_google', 'app_web', 'web_android', 'pagina', 'pagina_android'))
  or (evento = 'alta' and detalle in ('web', 'web_android', 'app_ios', 'app_android')));

create or replace function public.contar_origen(p_origen text, p_evento text, p_detalle text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_origen text := lower(btrim(coalesce(p_origen, '')));
  v_dia date := (now() at time zone 'America/Mexico_City')::date;
  v_yo uuid := (select auth.uid());
begin
  if v_origen !~ '^[a-z0-9][a-z0-9_-]{0,31}$' then raise exception 'origen_invalido' using errcode = '22023'; end if;
  if p_evento = 'visita' then
    if p_detalle is null or p_detalle not in ('tienda_apple', 'tienda_google', 'app_web', 'web_android', 'pagina', 'pagina_android') then
      raise exception 'detalle_invalido' using errcode = '22023';
    end if;
  elsif p_evento = 'alta' then
    if p_detalle is null or p_detalle not in ('web', 'web_android', 'app_ios', 'app_android') then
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

-- ── 2. Los pasos ─────────────────────────────────────────────────────────────
alter table public.conteo_pasos drop constraint if exists conteo_pasos_plataforma_check;
alter table public.conteo_pasos add constraint conteo_pasos_plataforma_check check (plataforma in ('ios', 'android', 'web', 'web_android'));

create or replace function public.contar_paso(p_paso text, p_plataforma text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_plataforma is null or p_plataforma not in ('ios', 'android', 'web', 'web_android') then raise exception 'plataforma_invalida' using errcode = '22023'; end if;
  if p_paso is null or p_paso not in (
    'acceso_visto', 'registro_abierto', 'correo_enviado', 'codigo_confirmado', 'perfil_creado',
    'puerta_quiniela', 'puerta_uep', 'puerta_fantasy', 'primeros_tres',
    'avisos_abrir_si', 'avisos_abrir_no', 'avisos_jornada_si', 'avisos_jornada_no', 'ver_todo', 'recibo') then
    raise exception 'paso_invalido' using errcode = '22023';
  end if;
  insert into public.conteo_pasos as c (dia, paso, plataforma, n) values ((now() at time zone 'America/Mexico_City')::date, p_paso, p_plataforma, 1)
  on conflict (dia, paso, plataforma) do update set n = c.n + 1;
end;
$$;
revoke all on function public.contar_paso(text, text) from public, anon, authenticated;
grant execute on function public.contar_paso(text, text) to anon, authenticated;

-- ── Verificación: todo en true ──────────────────────────────────────────────
select
  has_function_privilege('anon', 'public.contar_origen(text, text, text)', 'execute') as anon_cuenta_visitas,
  has_function_privilege('anon', 'public.contar_paso(text, text)', 'execute') as anon_cuenta_pasos,
  not has_table_privilege('anon', 'public.conteo_origen', 'select') as anon_no_lee,
  not has_table_privilege('authenticated', 'public.conteo_pasos', 'select') as nadie_lee_directo,
  (select pg_get_constraintdef(oid) like '%web_android%' from pg_constraint where conrelid = 'public.conteo_origen'::regclass and conname = 'conteo_origen_detalle') as visitas_android,
  (select count(*) = 1 and bool_and(pg_get_constraintdef(oid) like '%web_android%') from pg_constraint where conrelid = 'public.conteo_pasos'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%plataforma%') as pasos_android;
