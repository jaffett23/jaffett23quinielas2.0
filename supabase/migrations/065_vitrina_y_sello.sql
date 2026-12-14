-- 065 · Campeones en la app: la vitrina del perfil y el sello con nombre.
--
-- Paso 3 de campeones (decisiones.md §10). Braulio dio el visto bueno el 14 de diciembre de 2026
-- (12:44 de CDMX) para construir la app: Telón y «Tu temporada», el sello en las tablas (D2 · A),
-- el salón de la fama (D3 · C) y la vitrina del perfil (la de A dentro de C).
--
-- Qué hace:
--   1. vitrina(p_usuario): los títulos de una persona, del más nuevo al más viejo. El nombre de
--      un grupo solo se enseña a quien es miembro de ese grupo; a los demás les llega null.
--   2. campeones_liga(p_liga) se reescribe con el usuario de cada campeón: las tablas de grupo
--      identifican a la gente por usuario, no por id. Mismo resultado, una llave más.
--
-- Idempotente. Lecturas nada más: no toca tablas.

do $$ begin
  if to_regclass('public.campeones') is null or to_regclass('public.coronaciones') is null
     or to_regprocedure('public.salon_de_la_fama(text)') is null then
    raise exception 'Falta la 063 (campeones) o es el proyecto equivocado. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. La vitrina ───────────────────────────────────────────────────────────
create or replace function public.vitrina(p_usuario text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'juego', c.juego, 'ambito', c.ambito, 'pais', c.pais_codigo,
    'liga', l.clave, 'liga_nombre', l.nombre, 'temporada', t.nombre, 'puntos', c.puntos,
    'grupo', case when c.grupo_id is not null and exists (
                    select 1 from public.grupo_miembros m where m.grupo_id = c.grupo_id and m.usuario_id = (select auth.uid()))
                  then g.nombre end
  ) order by t.inicia desc, c.ambito desc, l.clave), '[]'::jsonb)
  from public.campeones c
  join public.perfiles p on p.id = c.usuario_id
  join public.temporadas t on t.id = c.temporada_id
  join public.ligas l on l.id = t.liga_id
  left join public.grupos g on g.id = c.grupo_id
  where lower(p.usuario) = lower(p_usuario) and c.titulo and (select auth.uid()) is not null;
$$;

-- ── 2. El sello, con el usuario ─────────────────────────────────────────────
create or replace function public.campeones_liga(p_liga text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with ult as (
    select c.temporada_id from public.coronaciones c join public.temporadas t on t.id = c.temporada_id join public.ligas l on l.id = t.liga_id
    where l.clave = p_liga and c.juego = 'quiniela' order by t.inicia desc limit 1
  )
  select coalesce(jsonb_agg(jsonb_build_object('usuario_id', c.usuario_id, 'usuario', p.usuario, 'ambito', c.ambito, 'pais', c.pais_codigo,
                                               'grupo_id', c.grupo_id, 'temporada', t.nombre)), '[]'::jsonb)
  from public.campeones c join public.temporadas t on t.id = c.temporada_id join public.perfiles p on p.id = c.usuario_id
  where c.temporada_id = (select temporada_id from ult) and c.juego = 'quiniela' and c.titulo;
$$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke all on function public.vitrina(text), public.campeones_liga(text) from public, anon, authenticated;
grant execute on function public.vitrina(text), public.campeones_liga(text) to authenticated;
