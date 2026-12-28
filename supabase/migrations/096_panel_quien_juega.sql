-- 096 · Panel: quiénes jugaron los minijuegos
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 28 de diciembre de 2026: al tocar «Jugaron» en el Tablero, ver quiénes son y cuántas
-- partidas lleva cada quien. docs/etapa-6/decisiones.md §24.
--
-- `admin_minijuegos_gente()`: las mismas cuentas y los mismos 7 días que cuenta `admin_minijuegos()` (090), para
-- que la lista y la cifra digan lo mismo. Solo lee, y pasa por admin_ok(). Hasta 100 filas; `total` dice cuántas son.
-- Si cambia el filtro de una, cambia el de la otra. Idempotente.

do $$ begin
  if to_regclass('public.minijuegos_dias') is null or to_regprocedure('public.admin_minijuegos()') is null
     or to_regprocedure('public.admin_ok()') is null or to_regclass('public.blobatares') is null then
    raise exception 'Proyecto equivocado: faltan minijuegos_dias (090), admin_ok o blobatares. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.admin_minijuegos_gente()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  r jsonb;
begin
  perform public.admin_ok();
  with d as (
    select m.*, p.usuario::text as usuario, p.pais_codigo as pais
    from public.minijuegos_dias m
    join public.perfiles p on p.id = m.usuario_id
    join public.perfiles_privado pp on pp.id = p.id
    where not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null
      and m.dia > v_hoy - 7
  ),
  por_modo as (select usuario_id, modo, sum(partidas) as n from d group by usuario_id, modo),
  persona as (
    select usuario_id as id, usuario, pais, sum(partidas) as partidas, sum(segundos) as segundos, max(dia) as ultimo
    from d group by usuario_id, usuario, pais
  ),
  primeras as (select * from persona order by partidas desc, segundos desc, lower(usuario) limit 100)
  select jsonb_build_object(
    'hoy', v_hoy,
    'total', (select count(*) from persona),
    'filas', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'usuario', x.usuario, 'pais', x.pais, 'partidas', x.partidas, 'segundos', x.segundos, 'ultimo', x.ultimo,
        'modos', (select jsonb_agg(jsonb_build_object('modo', o.modo, 'partidas', o.n) order by o.n desc, o.modo) from por_modo o where o.usuario_id = x.id),
        'semilla', b.semilla, 'puestos', coalesce(b.equipados->'puestos', '[]'::jsonb))
        order by x.partidas desc, x.segundos desc, lower(x.usuario))
      from primeras x left join public.blobatares b on b.usuario_id = x.id), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;
revoke all on function public.admin_minijuegos_gente() from public, anon, authenticated;
grant execute on function public.admin_minijuegos_gente() to authenticated;

-- ── Verificación: todo en true ──────────────────────────────────────────────
select
  has_function_privilege('authenticated', 'public.admin_minijuegos_gente()', 'execute') as el_panel_lee,
  not has_function_privilege('anon', 'public.admin_minijuegos_gente()', 'execute') as anon_no_lee,
  (select prosecdef and provolatile = 's' from pg_proc where oid = 'public.admin_minijuegos_gente()'::regprocedure) as solo_lee;
