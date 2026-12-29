-- 100 · Los enlaces de una misma red, juntos (artefacto 100 · A y D3, elegidos por Braulio el 29 dic 2026)
-- «juntarlos en el reparto y dejar el enlace exacto en la ficha». Instagram, Facebook y WhatsApp tienen varios
-- enlaces cada uno (doc 73). El filtro «r:ig» de admin_lista_cuentas (099) solo hallaba el enlace `ig`: ahora
-- trae todos los de esa red. Lo guardado y los conteos no cambian: siguen con el enlace exacto.
-- red_de() es gemela de `redDe` (packages/reglas/src/origen.ts): si cambia una, cambia la otra. Idempotente.

do $$ begin
  if to_regprocedure('public.cuenta_llegada(uuid)') is null then
    raise exception 'Falta la 099 o es el proyecto equivocado. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.red_de(p_llegada text)
returns text language sql immutable set search_path = '' as $$
  select case when p_llegada ~ '^igh?(-|$)' then 'ig'
              when p_llegada ~ '^fbg?(-|$)' then 'fb'
              when p_llegada ~ '^wac?(-|$)' then 'wa'
              when p_llegada ~ '^tt(-|$)' then 'tt'
              when p_llegada ~ '^yt(-|$)' then 'yt'
              when p_llegada ~ '^pauta(-|$)' then 'pauta'
              else p_llegada end;
$$;
revoke all on function public.red_de(text) from public, anon, authenticated;

do $$
declare
  f constant regprocedure := 'public.admin_lista_cuentas(text, text, integer, text)'::regprocedure;
  antes constant text := 'coalesce(m.llegada, ''sin-dato'') = substr(v_filtro, 3)';
  despues constant text := 'substr(v_filtro, 3) in (coalesce(m.llegada, ''sin-dato''), public.red_de(m.llegada))';
  d text := pg_get_functiondef(f);
begin
  if position(despues in d) > 0 then return; end if;
  if position(antes in d) = 0 then raise exception '100: no se encontró el ancla en admin_lista_cuentas'; end if;
  execute replace(d, antes, despues);
end $$;

-- ── Verificación: todo en true ───────────────────────────────────────────────
select
  public.red_de('igh-personal') = 'ig' and public.red_de('fbg') = 'fb' and public.red_de('directo') = 'directo' as junta,
  position('public.red_de(' in pg_get_functiondef('public.admin_lista_cuentas(text, text, integer, text)'::regprocedure)) > 0 as filtro,
  not has_function_privilege('anon', 'public.red_de(text)', 'execute') as anon_no_ejecuta;
