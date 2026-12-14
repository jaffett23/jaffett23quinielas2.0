-- 068 · Coronar desde el panel
--
-- Campeones de temporada (decisiones.md §10). Visto bueno de Braulio el 14 de diciembre de 2026
-- (13:58 de CDMX, «Empieza con lo siguiente»): el botón «Coronar» del panel.
--   · Arregla la 063: `admin_coronar(integer)` hacía `not public.admin_ok()`, y admin_ok() devuelve
--     un uuid (lanza si no eres admin): la función fallaba siempre. Se borra y la reemplaza
--     `admin_coronar(p_liga, p_motivo)`, como las demás del panel: rol y segundo factor, motivo
--     obligatorio y bitácora.
--   · Corona la temporada más reciente de esa liga que tenga su última ronda terminada y no esté
--     coronada. No espera las 12 horas (para eso está el botón); la automática sí.
-- Idempotente.

do $$ begin
  if to_regprocedure('public.coronar_quiniela(integer, text)') is null or to_regprocedure('public.admin_anotar(uuid, text, text, jsonb)') is null
     or to_regprocedure('public.admin_motivo(text)') is null then
    raise exception 'Proyecto equivocado o falta la 063. Esta migración es de jaffett23-v2.';
  end if;
end $$;

drop function if exists public.admin_coronar(integer);

create or replace function public.admin_coronar(p_liga text, p_motivo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_t integer; v_nombre text; r jsonb;
begin
  select t.id, t.nombre into v_t, v_nombre
  from public.temporadas t join public.ligas l on l.id = t.liga_id
  where l.clave = p_liga
    and not exists (select 1 from public.coronaciones c where c.temporada_id = t.id and c.juego = 'quiniela')
    and public.temporada_lista_para_coronar(t.id) is not null
  order by t.inicia desc limit 1;
  if v_t is null then raise exception 'nada_por_coronar'; end if;
  r := public.coronar_quiniela(v_t, 'panel');
  perform public.admin_anotar(v_yo, 'temporada_coronada', v_motivo, jsonb_build_object('liga', p_liga, 'temporada_id', v_t, 'temporada', v_nombre, 'resultado', r));
  return r || jsonb_build_object('temporada', v_nombre);
end $$;

revoke all on function public.admin_coronar(text, text) from public, anon;
grant execute on function public.admin_coronar(text, text) to authenticated;

-- ── Verificación ──
select to_regprocedure('public.admin_coronar(integer)') is null as vieja_fuera,
       has_function_privilege('authenticated', 'public.admin_coronar(text, text)', 'execute') as nueva_abierta;
