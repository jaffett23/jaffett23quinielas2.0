-- 099 · De qué red llegó cada cuenta nueva, y las etiquetas «amigo» y «familia» (Braulio, 29 dic 2026)
-- Cambia la D1 del doc 73 («se cuenta, no se identifica»): la cuenta que NACE EN LA WEB, con el aviso de
-- privacidad v11 ya publicado, guarda la red del último enlace. De las de antes no se sabe, y no se deduce
-- cruzando el conteo con las fechas de alta. conteo_origen (080) sigue igual, sin nombres.
--   1. perfiles_privado.origen y guardar_origen(): una sola vez, en la primera hora de la cuenta.
--   2. cuenta_llegada(): lo que se sabe de cada cuenta, en este orden: tester (098), amigo o familia, su red, la versión
--      anterior de la app, la app de la tienda (por la visita del día en que se registró) o nada.
--   3. admin_lista_cuentas y admin_cuenta dicen `llegada`; la lista cuenta por llegada (y cuántas
--      volvieron esta semana) y filtra con «r:<llegada>».
--   4. perfiles_privado.relacion y admin_etiquetar(): amigo o familia, igual que tester (098): cuentan en todo y
--      solo se distinguen. Una cuenta lleva una sola etiqueta. Aquí no se marca a nadie: se hace en el panel.
-- mis_datos() ya entrega perfiles_privado completo: quien descarga sus datos ve su origen. Idempotente.

do $$ begin
  if to_regprocedure('public.admin_marcar_tester(uuid, boolean)') is null or to_regprocedure('public.contar_origen(text, text, text)') is null then
    raise exception 'Falta la 098 o es el proyecto equivocado. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. El dato ───────────────────────────────────────────────────────────────
alter table public.perfiles_privado add column if not exists origen text;
alter table public.perfiles_privado drop constraint if exists perfiles_privado_origen_forma;
alter table public.perfiles_privado add constraint perfiles_privado_origen_forma check (origen ~ '^[a-z0-9][a-z0-9_-]{0,31}$');
comment on column public.perfiles_privado.origen is 'La red del último enlace (?r=) o «directo», solo de cuentas creadas en la web desde la 099. Aviso de privacidad v11.';

alter table public.perfiles_privado add column if not exists relacion text;
alter table public.perfiles_privado drop constraint if exists perfiles_privado_una_etiqueta;
alter table public.perfiles_privado add constraint perfiles_privado_una_etiqueta check (relacion in ('amigo', 'familia') and not es_tester or relacion is null);
comment on column public.perfiles_privado.relacion is 'Amigo o familia de quien hace Jaffett23: cuenta en las métricas, pero no llegó por las campañas (099).';

create or replace function public.guardar_origen(p_origen text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_origen text := lower(btrim(coalesce(p_origen, ''))); v_yo uuid := (select auth.uid());
begin
  if v_origen !~ '^[a-z0-9][a-z0-9_-]{0,31}$' then raise exception 'origen_invalido' using errcode = '22023'; end if;
  -- Son nombres nuestros, no redes: un enlace no puede hacerse pasar por ellos.
  if v_origen in ('tester', 'amigo', 'familia', 'version-anterior', 'app-iphone', 'app-android', 'sin-dato') then return; end if;
  update public.perfiles_privado pp set origen = v_origen
    from public.perfiles p
   where pp.id = v_yo and p.id = pp.id and pp.origen is null and p.creado_en > now() - interval '1 hour';
end;
$$;
revoke all on function public.guardar_origen(text) from public, anon, authenticated;
grant execute on function public.guardar_origen(text) to authenticated;

-- ── 2. Lo que se sabe de una cuenta ──────────────────────────────────────────
create or replace function public.cuenta_llegada(p_usuario uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case when p.es_ia then null
              when pp.es_tester then 'tester'
              when pp.relacion is not null then pp.relacion
              when pp.origen is not null then pp.origen
              when pp.origen_v1 then 'version-anterior'
              else (select case v.plataforma when 'ios' then 'app-iphone' when 'android' then 'app-android' end
                    from public.visitas v where v.usuario_id = p.id and v.dia = (p.creado_en at time zone 'America/Mexico_City')::date) end
  from public.perfiles p join public.perfiles_privado pp on pp.id = p.id where p.id = p_usuario;
$$;
revoke all on function public.cuenta_llegada(uuid) from public, anon, authenticated;

-- ── 3. Persona, tester, amigo o familia ───────────────────────────────────────
create or replace function public.admin_etiquetar(p_usuario uuid, p_etiqueta text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_nueva text := nullif(btrim(coalesce(p_etiqueta, '')), ''); v_antes text;
begin
  if v_nueva is not null and v_nueva not in ('tester', 'amigo', 'familia') then raise exception 'etiqueta_invalida'; end if;
  if exists (select 1 from public.perfiles where id = p_usuario and es_ia) then raise exception 'pronos_no_es_tester'; end if;
  select case when es_tester then 'tester' else relacion end into v_antes from public.perfiles_privado where id = p_usuario for update;
  if not found then raise exception 'cuenta_no_encontrada'; end if;
  if v_antes is not distinct from v_nueva then return; end if;
  update public.perfiles_privado set es_tester = coalesce(v_nueva = 'tester', false), relacion = nullif(v_nueva, 'tester') where id = p_usuario;
  perform public.admin_anotar(v_yo, 'cuenta_etiquetada', null, jsonb_build_object('usuario', p_usuario, 'antes', v_antes, 'etiqueta', v_nueva));
end;
$$;
revoke all on function public.admin_etiquetar(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_etiquetar(uuid, text) to authenticated;

-- ── 4. Las lecturas del panel ────────────────────────────────────────────────
do $$
declare x record; d text;
begin
  for x in select * from (values
    ('public.admin_lista_cuentas(text, text, integer, text)', 'pp.cuenta_interna, pp.es_tester,', 'pp.cuenta_interna, public.cuenta_llegada(p.id) as llegada, pp.relacion, pp.es_tester,'),
    ('public.admin_lista_cuentas(text, text, integer, text)', 'if v_filtro not in (', 'if v_filtro !~ ''^r:[a-z0-9][a-z0-9_-]{0,31}$'' and v_filtro not in ('),
    ('public.admin_lista_cuentas(text, text, integer, text)', 'when ''borrandose'' then m.borrado and not m.es_ia', 'when ''borrandose'' then m.borrado and not m.es_ia else m.cuenta and coalesce(m.llegada, ''sin-dato'') = substr(v_filtro, 3)'),
    ('public.admin_lista_cuentas(text, text, integer, text)', '''filas'', coalesce(', '''llegadas'', (select coalesce(jsonb_object_agg(z.k, jsonb_build_object(''n'', z.n, ''semana'', z.s)), ''{}''::jsonb) from (select coalesce(llegada, ''sin-dato'') as k, count(*) as n, count(*) filter (where semana) as s from marcas where cuenta group by 1) z), ''filas'', coalesce('),
    ('public.admin_lista_cuentas(text, text, integer, text)', '''tester'', x.es_tester,', '''tester'', x.es_tester, ''etiqueta'', case when x.es_tester then ''tester'' else x.relacion end, ''llegada'', x.llegada,'),
    ('public.admin_cuenta(uuid)', '''tester'', pp.es_tester,', '''tester'', pp.es_tester, ''etiqueta'', case when pp.es_tester then ''tester'' else pp.relacion end, ''llegada'', public.cuenta_llegada(p.id),'),
    ('public.tablero_datos()', 'p.pais_codigo, pp.es_tester,', 'p.pais_codigo, pp.relacion, pp.es_tester,'),
    ('public.tablero_datos()', '''de_v1'', (select count(*) from gente where origen_v1),', '''amigos'', (select count(*) from gente where relacion = ''amigo''), ''familia'', (select count(*) from gente where relacion = ''familia''), ''de_v1'', (select count(*) from gente where origen_v1),'),
    ('public.admin_embudo()', 'select p.id, pp.es_tester,', 'select p.id, pp.relacion, pp.es_tester,'),
    ('public.admin_embudo()', 'select g.semana, g.es_tester,', 'select g.semana, g.relacion, g.es_tester,'),
    ('public.admin_embudo()', '''testers'', s.testers,', '''amigos'', s.amigos, ''familia'', s.familia, ''testers'', s.testers,'),
    ('public.admin_embudo()', 'select semana, count(*) filter (where es_tester) as testers,', 'select semana, count(*) filter (where relacion = ''amigo'') as amigos, count(*) filter (where relacion = ''familia'') as familia, count(*) filter (where es_tester) as testers,')
  ) as v(funcion, antes, despues) loop
    d := pg_get_functiondef(x.funcion::regprocedure);
    if position(x.despues in d) > 0 then continue; end if;
    if position(x.antes in d) = 0 then raise exception '099: no se encontró el ancla «%» en %', x.antes, x.funcion; end if;
    execute replace(d, x.antes, x.despues);
  end loop;
end $$;

-- ── Verificación: todo en true ───────────────────────────────────────────────
select
  has_function_privilege('authenticated', 'public.guardar_origen(text)', 'execute') as la_web_guarda,
  not has_function_privilege('anon', 'public.guardar_origen(text)', 'execute') as anon_no_guarda,
  not has_function_privilege('authenticated', 'public.cuenta_llegada(uuid)', 'execute') as nadie_la_lee_directo,
  has_function_privilege('authenticated', 'public.admin_etiquetar(uuid, text)', 'execute') and not has_function_privilege('anon', 'public.admin_etiquetar(uuid, text)', 'execute') as el_panel_etiqueta,
  position('''amigos''' in pg_get_functiondef('public.tablero_datos()'::regprocedure)) > 0 as tablero,
  position('''amigos''' in pg_get_functiondef('public.admin_embudo()'::regprocedure)) > 0 as quien_llega,
  position('''llegadas''' in pg_get_functiondef('public.admin_lista_cuentas(text, text, integer, text)'::regprocedure)) > 0 as cuentas,
  position('cuenta_llegada' in pg_get_functiondef('public.admin_cuenta(uuid)'::regprocedure)) > 0 as ficha;
