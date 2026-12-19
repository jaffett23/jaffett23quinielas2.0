-- 079 · El enlace de un grupo: lo poco que se enseña sin cuenta en jaffett23.com/g/<código>
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 18 de diciembre de 2026 (hilo «Compartir un grupo con enlace directo»,
-- docs/etapa-6/76-enlace-de-grupo.html): compartir un grupo manda un enlace que abre la app en
-- la hoja de entrar con el grupo ya cargado, y sin la app lleva a la tienda o a la app web.
--
-- La página del sitio y su tarjeta de WhatsApp necesitan leer el grupo SIN sesión, y
-- `grupo_por_codigo` (067) es solo para `authenticated` porque trae quién administra y datos de
-- quien pregunta. Esta lectura es aparte y mínima:
--   · nombre, liga, juego, temporada, cuántos son, si está lleno, las vidas de Último en pie,
--     la imagen solo si está aprobada (031) y la portada de la casa;
--   · NUNCA quién está, quién administra ni el id del grupo (el id abre `grupo_abierto`);
--   · un grupo archivado desde el panel (024) no existe para el enlace.
-- El código ya es la llave de un grupo privado: quien tiene el enlace ya podía entrar. Son 8
-- letras y números (36^8 ≈ 2.8 billones): adivinar uno a ciegas no es práctico.
--
-- Idempotente. No toca datos.

do $$ begin
  if to_regprocedure('public.grupo_por_codigo(text)') is null or to_regclass('public.grupo_imagenes') is null
     or to_regprocedure('public.uep_vidas_en_grupo(uuid, uuid, smallint)') is null then
    raise exception 'Proyecto equivocado: faltan la 067 (grupo_por_codigo), la 031 (grupo_imagenes) o la 060. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.grupo_por_enlace(p_codigo text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'codigo', g.codigo,
    'nombre', g.nombre,
    'liga', l.nombre,
    'liga_clave', l.clave,
    'modalidad', g.modalidad,
    'temporada', (select t.nombre from public.temporadas t where t.id = g.temporada_id),
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'lleno', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id) >= 100,
    'uep_vidas', case when g.modalidad = 'ultimo_en_pie' then g.uep_vidas end,
    'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end,
    'portada', g.portada)
  from public.grupos g join public.ligas l on l.id = g.liga_id
  where g.codigo = upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'))
    and length(upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'))) = 8
    and g.archivado_en is null;
$$;

revoke all on function public.grupo_por_enlace(text) from public, anon, authenticated;
grant execute on function public.grupo_por_enlace(text) to anon, authenticated;

comment on function public.grupo_por_enlace(text) is
  '079 · La página jaffett23.com/g/<código>: nombre, liga, juego, cuántos y la imagen aprobada. Sin personas ni id. anon.';

-- ── Verificación: todo en true ──────────────────────────────────────────────
select
  has_function_privilege('anon', 'public.grupo_por_enlace(text)', 'execute') as anon_lee,
  position('admin' in pg_get_functiondef('public.grupo_por_enlace(text)'::regprocedure)) = 0 as sin_admin,
  position('archivado_en is null' in pg_get_functiondef('public.grupo_por_enlace(text)'::regprocedure)) > 0 as sin_archivados,
  public.grupo_por_enlace('no-existe') is null as codigo_malo_es_null;
