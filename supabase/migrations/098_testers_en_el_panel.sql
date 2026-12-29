-- 098 · Los testers, separados en el panel (artefacto 99 · A, elegido por Braulio el 29 dic 2026)
-- «No sacarlos de las metricas de uso, si no solo separarlos y saber que no llegaron de las campañas
-- en redes sociales». Un tester CUENTA en todo, también en la coronación: `es_tester` es solo una
-- etiqueta. No confundir con `cuenta_interna` (063), que sí saca de las métricas.
--   1. perfiles_privado.es_tester, con los cinco de hoy marcados (solo la primera vez que corre).
--   2. admin_marcar_tester(): desde la ficha, sin motivo, y queda en la auditoría.
--   3. admin_lista_cuentas: filtro «testers», su conteo y el campo en cada fila.
--   4. admin_cuenta, tablero_datos y admin_embudo dicen quién es y cuántos son. Ningún total cambia.
-- Las visitas por red (conteo_origen) no llevan nombre: ahí no se puede separar a nadie. Idempotente.

do $$ begin
  if to_regprocedure('public.admin_lista_cuentas(text, text, integer, text)') is null or to_regprocedure('public.admin_embudo()') is null
     or to_regprocedure('public.tablero_datos()') is null then
    raise exception 'Proyecto equivocado: faltan admin_lista_cuentas, admin_embudo o tablero_datos. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. La etiqueta ───────────────────────────────────────────────────────────
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'perfiles_privado' and column_name = 'es_tester') then
    alter table public.perfiles_privado add column es_tester boolean not null default false;
    update public.perfiles_privado pp set es_tester = true from public.perfiles p
     where p.id = pp.id and p.usuario in ('sergioclfonta', 'davidtineo309', 'roedmad', 'zdevelop96', 'luiggivalles');
  end if;
end $$;
comment on column public.perfiles_privado.es_tester is 'Tester de Android: cuenta en las métricas, pero no llegó por las campañas (098).';

-- ── 2. Marcar y desmarcar ────────────────────────────────────────────────────
create or replace function public.admin_marcar_tester(p_usuario uuid, p_tester boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_antes boolean;
begin
  if p_tester is null then raise exception 'cuenta_no_encontrada'; end if;
  if exists (select 1 from public.perfiles where id = p_usuario and es_ia) then raise exception 'pronos_no_es_tester'; end if;
  select es_tester into v_antes from public.perfiles_privado where id = p_usuario for update;
  if not found then raise exception 'cuenta_no_encontrada'; end if;
  if v_antes = p_tester then return; end if;
  update public.perfiles_privado set es_tester = p_tester where id = p_usuario;
  perform public.admin_anotar(v_yo, case when p_tester then 'tester_marcado' else 'tester_quitado' end, null, jsonb_build_object('usuario', p_usuario));
end;
$$;
revoke all on function public.admin_marcar_tester(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_marcar_tester(uuid, boolean) to authenticated;

-- ── 3 y 4. Las lecturas del panel ────────────────────────────────────────────
do $$
declare x record; d text;
begin
  for x in select * from (values
    ('public.admin_lista_cuentas(text, text, integer, text)', 'pp.cuenta_interna, pp.es_revision,', 'pp.cuenta_interna, pp.es_tester, pp.es_revision,'),
    ('public.admin_lista_cuentas(text, text, integer, text)', '''suspendidas'', ''borrandose'') then', '''suspendidas'', ''borrandose'', ''testers'') then'),
    ('public.admin_lista_cuentas(text, text, integer, text)', 'when ''suspendidas'' then m.suspendida and not m.es_ia', 'when ''testers'' then m.cuenta and m.es_tester when ''suspendidas'' then m.suspendida and not m.es_ia'),
    ('public.admin_lista_cuentas(text, text, integer, text)', '''todas'', count(*) filter (where cuenta),', '''testers'', count(*) filter (where cuenta and es_tester), ''todas'', count(*) filter (where cuenta),'),
    ('public.admin_lista_cuentas(text, text, integer, text)', '''interna'', x.cuenta_interna,', '''interna'', x.cuenta_interna, ''tester'', x.es_tester,'),
    ('public.admin_cuenta(uuid)', '''es_admin'', pp.es_admin,', '''es_admin'', pp.es_admin, ''tester'', pp.es_tester,'),
    ('public.tablero_datos()', 'p.pais_codigo, pp.origen_v1', 'p.pais_codigo, pp.es_tester, pp.origen_v1'),
    ('public.tablero_datos()', '''de_v1'', (select count(*) from gente where origen_v1),', '''testers'', (select count(*) from gente where es_tester), ''de_v1'', (select count(*) from gente where origen_v1),'),
    ('public.admin_embudo()', 'select p.id, p.creado_en, (p.creado_en at time zone v_zona)::date as alta,', 'select p.id, pp.es_tester, p.creado_en, (p.creado_en at time zone v_zona)::date as alta,'),
    ('public.admin_embudo()', 'select g.semana,', 'select g.semana, g.es_tester,'),
    ('public.admin_embudo()', '''nuevas'', s.nuevas,', '''testers'', s.testers, ''nuevas'', s.nuevas,'),
    ('public.admin_embudo()', 'select semana, count(*) as nuevas,', 'select semana, count(*) filter (where es_tester) as testers, count(*) as nuevas,')
  ) as v(funcion, antes, despues) loop
    d := pg_get_functiondef(x.funcion::regprocedure);
    if position(x.despues in d) > 0 then continue; end if;
    if position(x.antes in d) = 0 then raise exception '098: no se encontró el ancla «%» en %', x.antes, x.funcion; end if;
    execute replace(d, x.antes, x.despues);
  end loop;
end $$;

-- ── Verificación: cinco testers y lo demás en true ───────────────────────────
select
  (select count(*) from public.perfiles_privado where es_tester) as testers,
  has_function_privilege('authenticated', 'public.admin_marcar_tester(uuid, boolean)', 'execute') as el_panel_marca,
  not has_function_privilege('anon', 'public.admin_marcar_tester(uuid, boolean)', 'execute') as anon_no_marca,
  position('''testers'', count(*)' in pg_get_functiondef('public.admin_lista_cuentas(text, text, integer, text)'::regprocedure)) > 0 as cuentas,
  position('''tester'', pp.es_tester' in pg_get_functiondef('public.admin_cuenta(uuid)'::regprocedure)) > 0 as ficha,
  position('''testers''' in pg_get_functiondef('public.tablero_datos()'::regprocedure)) > 0 as tablero,
  position('''testers''' in pg_get_functiondef('public.admin_embudo()'::regprocedure)) > 0 as quien_llega;
