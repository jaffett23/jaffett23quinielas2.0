-- 067 · Los grupos recuperan su imagen (y tres candados que la 057 dejó atrás)
--
-- Encontrado el 14 de diciembre de 2026, cuando Braulio avisó que las imágenes de los grupos no
-- se veían. La causa: la 057 (11 de diciembre) reescribió mis_grupos, grupos_publicos,
-- grupo_por_codigo y grupo_abierto partiendo de la 017/018, no de la versión vigente; la 060 las
-- volvió a reescribir sobre la 057. Se perdió lo que otras migraciones les habían añadido:
--   · 031 · la imagen del grupo: `imagen` (la foto, solo si está aprobada) y `portada` (la de la
--     casa). Sin ellas la app enseña la sigla en lugar de la imagen, en todas partes.
--   · 024 · el grupo archivado desde el panel: dejaba de salir en «Mis grupos», en el catálogo y
--     al buscar su código. Hoy volvía a salir (grupo_abierto sí lo respeta, por grupo_visible).
--   · 036 · crear un grupo de Último en pie con el juego apagado (`funcion_activa`): hoy no frena.
--   · 037 · la cuenta de revisión de las tiendas: sus grupos nacen privados. Hoy no.
-- Además, lo que la 037 no cubrió: editar_grupo tampoco deja que esa cuenta los haga públicos.
--
-- Las cuatro lecturas se reescriben completas: son las de la 060 con lo de arriba añadido (mismo
-- orden de columnas más `imagen` y `portada` al final). crear_grupo y editar_grupo se parchan sobre
-- su definición vigente, como la 024, 036 y 037: la migración falla si el texto que busca ya no está.
-- Lección (docs/TRAMPAS.md): una función se reescribe desde `pg_get_functiondef`, no desde la
-- migración que la creó.
--
-- Idempotente. No toca datos.

do $$ begin
  if to_regprocedure('public.uep_vidas_en_grupo(uuid, uuid, smallint)') is null or to_regclass('public.grupo_cambios') is null
     or to_regclass('public.grupo_imagenes') is null or to_regprocedure('public.es_revision(uuid)') is null
     or to_regprocedure('public.funcion_activa(text)') is null then
    raise exception 'Proyecto equivocado: faltan la 060 (grupo_cambios), la 031 (grupo_imagenes), la 037 (es_revision) o la 036 (funcion_activa). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Las cuatro lecturas, con la imagen y sin los archivados ─────────────────

drop function if exists public.mis_grupos();
create function public.mis_grupos()
returns table (id uuid, nombre text, liga_clave text, liga text, deporte text, modalidad public.modalidad, publico boolean, favorito boolean, soy_admin boolean,
               miembros integer, puesto integer, puntos integer, vidas integer, oficial boolean, lider text, pendientes integer,
               uep_eleccion text, uep_dificultad text, en_espera boolean, temporada text, uep_vidas smallint,
               imagen text, portada text)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  mios as (
    select g.*, m.favorito, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte,
           case when g.modalidad = 'ultimo_en_pie' then coalesce(g.temporada_id, ja.temporada_id) else t.id end as temp_id
    from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id and g.archivado_en is null
    join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where m.usuario_id = (select id from yo)
  ),
  filas as (
    select mi.id as grupo_id, ge.id as usuario_id, ge.usuario,
           coalesce(pt.puntos, 0) as puntos, coalesce(pt.exactos, 0) as exactos, v.vidas, v.diferencia, dd.oficial
    from mios mi cross join lateral public.grupo_gente(mi.id) ge
    left join public.puntajes_temporada pt on mi.modalidad = 'quiniela' and pt.usuario_id = ge.id and pt.temporada_id = mi.temp_id
    left join lateral public.uep_desde_en_grupo(mi.id, ge.id) dd on mi.modalidad = 'ultimo_en_pie'
    left join lateral public.uep_vidas_en_grupo(mi.id, ge.id, dd.desde) v on mi.modalidad = 'ultimo_en_pie'
  ),
  orden as (
    select f.*, rank() over (partition by f.grupo_id, coalesce(f.oficial, true)
                             order by coalesce(f.vidas, 0) desc, coalesce(f.diferencia, 0) desc, f.puntos desc, f.exactos desc)::int as puesto
    from filas f
  )
  select mi.id, mi.nombre, mi.liga_clave, mi.liga_nombre, mi.deporte, mi.modalidad, mi.publico, mi.favorito, mi.admin_id = (select id from yo),
         (select count(*)::int from public.grupo_miembros m where m.grupo_id = mi.id),
         o.puesto, o.puntos, o.vidas, coalesce(o.oficial, true),
         (select o2.usuario from orden o2 where o2.grupo_id = mi.id and coalesce(o2.oficial, true) order by o2.puesto, o2.usuario limit 1),
         case when mi.modalidad = 'quiniela' then
           (select count(*)::int from public.partidos p
             where p.jornada_id = public.jornada_en_curso(mi.temp_id) and p.estatus = 'programado' and p.inicia_en > now()
               and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = (select id from yo)))
         when mi.arranca_jornada_id is null then 0
         else
           (case when coalesce(o.vidas, mi.uep_vidas) > 0 and exists (select 1 from public.partidos p where p.jornada_id = public.uep_jornada(mi.temp_id) and p.estatus = 'programado' and p.inicia_en > now())
                  and not exists (select 1 from public.uep_elecciones e where mi.uep_eleccion = 'general' and e.usuario_id = (select id from yo) and e.jornada_id = public.uep_jornada(mi.temp_id) and not e.anulada)
                  and not exists (select 1 from public.uep_elecciones_grupo e where mi.uep_eleccion = 'propia' and e.grupo_id = mi.id and e.usuario_id = (select id from yo) and e.jornada_id = public.uep_jornada(mi.temp_id) and not e.anulada)
                 then 1 else 0 end)
         end,
         mi.uep_eleccion, mi.uep_dificultad, mi.modalidad = 'ultimo_en_pie' and mi.arranca_jornada_id is null,
         (select t.nombre from public.temporadas t where t.id = mi.temp_id),
         case when mi.modalidad = 'ultimo_en_pie' then mi.uep_vidas end,
         case when mi.imagen_estado = 'aprobada' then mi.imagen_url end, mi.portada
  from mios mi left join orden o on o.grupo_id = mi.id and o.usuario_id = (select id from yo)
  order by mi.favorito desc, mi.creado_en;
$$;

drop function if exists public.grupos_publicos();
create function public.grupos_publicos()
returns table (id uuid, nombre text, liga text, liga_clave text, modalidad public.modalidad, miembros integer,
               uep_eleccion text, uep_dificultad text, en_espera boolean, temporada text, uep_vidas smallint,
               imagen text, portada text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.nombre, l.nombre, l.clave, g.modalidad, x.n, g.uep_eleccion, g.uep_dificultad,
         g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null, t.nombre,
         case when g.modalidad = 'ultimo_en_pie' then g.uep_vidas end,
         case when g.imagen_estado = 'aprobada' then g.imagen_url end, g.portada
  from public.grupos g join public.ligas l on l.id = g.liga_id and l.activa
  left join public.temporadas t on t.id = g.temporada_id
  cross join lateral (select count(*)::int as n from public.grupo_miembros m where m.grupo_id = g.id) x
  where g.archivado_en is null and g.publico and x.n < 100 and not public.es_miembro(g.id)
    and not public.grupo_vetado(g.id, (select auth.uid()))
    and (g.modalidad <> 'ultimo_en_pie' or g.arranca_jornada_id is null
         or exists (select 1 from public.partidos p where p.jornada_id = g.arranca_jornada_id and p.estatus = 'programado' and p.inicia_en > now()))
  order by exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())) desc, x.n desc, g.creado_en
  limit 50;
$$;

create or replace function public.grupo_por_codigo(p_codigo text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'liga_clave', l.clave, 'modalidad', g.modalidad,
    'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end, 'portada', g.portada,
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'admin', (select pf.usuario from public.perfiles pf where pf.id = g.admin_id),
    'ya_soy', public.es_miembro(g.id),
    'vetado', public.grupo_vetado(g.id, (select auth.uid())),
    'juego_la_liga', exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())),
    'uep_eleccion', g.uep_eleccion, 'uep_dificultad', g.uep_dificultad,
    'uep_vidas', case when g.modalidad = 'ultimo_en_pie' then g.uep_vidas end,
    'en_espera', g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null,
    'temporada', (select t.nombre from public.temporadas t where t.id = g.temporada_id))
  from public.grupos g join public.ligas l on l.id = g.liga_id
  where g.codigo = upper(trim(p_codigo)) and g.archivado_en is null;
$$;

create or replace function public.grupo_abierto(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.*, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte,
           case when g.modalidad = 'ultimo_en_pie' then coalesce(g.temporada_id, ja.temporada_id) else t.id end as temp_id,
           ja.numero as arranca_num,
           g.admin_id = (select auth.uid()) as soy_admin
    from public.grupos g join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo and public.grupo_visible(g.id)
  )
  select jsonb_build_object(
    'id', g.id, 'nombre', g.nombre, 'liga', g.liga_nombre, 'liga_clave', g.liga_clave, 'deporte', g.deporte, 'modalidad', g.modalidad,
    'publico', g.publico, 'con_ia', g.con_ia,
    'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end, 'portada', g.portada,
    'uep_eleccion', g.uep_eleccion, 'uep_dificultad', g.uep_dificultad,
    'uep_vidas', case when g.modalidad = 'ultimo_en_pie' then g.uep_vidas end,
    'vidas_editables', case when g.modalidad = 'ultimo_en_pie' and g.soy_admin then public.uep_vidas_editables(g.id) end,
    'en_espera', g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null,
    'temporada', (select jsonb_build_object('id', t.id, 'nombre', t.nombre, 'inicia', t.inicia, 'edicion', g.edicion,
                                            'ediciones', (select l.uep_ediciones from public.ligas l where l.id = g.liga_id))
                  from public.temporadas t where t.id = g.temp_id),
    'soy_miembro', public.es_miembro(g.id), 'soy_admin', g.soy_admin,
    'favorito', coalesce((select m.favorito from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = (select auth.uid())), false),
    -- El código es la llave: solo lo ven los miembros.
    'codigo', case when public.es_miembro(g.id) then g.codigo end,
    'arranca', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre) from public.jornadas j where j.id = g.arranca_jornada_id),
    'en_curso', case when g.modalidad = 'ultimo_en_pie' then coalesce((select j.id from public.jornadas j where j.id = public.uep_jornada(g.temp_id) and j.numero >= g.arranca_num), g.arranca_jornada_id) else public.jornada_en_curso(g.temp_id) end,
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) order by j.numero)
                          from public.jornadas j
                          where j.temporada_id = g.temp_id
                            and case when g.modalidad = 'ultimo_en_pie' then j.tipo = 'regular' and j.numero >= g.arranca_num
                                       and j.numero <= coalesce((select ed.ultima from public.uep_ediciones ed where ed.temporada_id = g.temp_id and ed.numero = g.edicion), 999)
                                     else j.cuenta_para_tabla end), '[]'::jsonb),
    -- Los candados solo viajan a quien administra: a nadie más le sirven.
    'miembros', coalesce((select jsonb_agg(jsonb_build_object('usuario', ge.usuario, 'es_ia', ge.es_ia, 'semilla', ge.semilla, 'es_admin', ge.es_admin, 'soy_yo', ge.id = (select auth.uid()),
                                             'protegido', case when g.soy_admin then coalesce(c.protegido, false) end,
                                             'inactivo', case when g.soy_admin then coalesce(c.inactivo, false) end)
                                           order by ge.es_admin desc, ge.es_ia, ge.unido_en)
                          from public.grupo_gente(g.id) ge
                          left join public.grupo_candados(g.id) c on g.soy_admin and c.usuario_id = ge.id), '[]'::jsonb),
    -- Quién sacó a quién y por qué: a la vista de todos los miembros.
    'movimientos', case when public.es_miembro(g.id) then coalesce((
        select jsonb_agg(jsonb_build_object('usuario', pu.usuario, 'por', pp.usuario, 'motivo', x.motivo, 'fecha', x.creado_en, 'vetado', x.levantado_en is null) order by x.creado_en desc)
        from (select * from public.grupo_expulsiones y where y.grupo_id = g.id order by y.creado_en desc limit 30) x
        join public.perfiles pu on pu.id = x.usuario_id left join public.perfiles pp on pp.id = x.por_id), '[]'::jsonb)
      else '[]'::jsonb end,
    -- Los cambios de reglas (las vidas), también a la vista de todos los miembros.
    'cambios', case when public.es_miembro(g.id) then coalesce((
        select jsonb_agg(jsonb_build_object('cambio', c.cambio, 'por', pp.usuario, 'antes', c.antes, 'despues', c.despues, 'fecha', c.creado_en) order by c.creado_en desc)
        from (select * from public.grupo_cambios y where y.grupo_id = g.id order by y.creado_en desc limit 30) c
        left join public.perfiles pp on pp.id = c.por_id), '[]'::jsonb)
      else '[]'::jsonb end
  ) from g;
$$;

-- ── 2. Crear y editar: los candados de la 036 y la 037 ─────────────────────────

-- Anclas de UNA línea (docs/TRAMPAS.md, la 048), y cada una tiene que aparecer exactamente una vez.
do $$
declare d text; a text; b text;
begin
  d := pg_get_functiondef('public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text, smallint)'::regprocedure);
  if position('uep_cerrado' in d) = 0 then
    a := $x$if p_modalidad = 'ultimo_en_pie' then$x$;
    b := $x$if p_modalidad = 'ultimo_en_pie' and not public.funcion_activa('ultimo_en_pie') then raise exception 'uep_cerrado'; end if;$x$ || E'\n  ' || a;
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'crear_grupo: el ancla de uep_cerrado no aparece exactamente una vez'; end if;
    d := replace(d, a, b);
  end if;
  if position('es_revision' in d) = 0 then
    a := $x$values (trim(p_nombre), v_liga, p_modalidad, p_publico, v_yo,$x$;
    b := $x$values (trim(p_nombre), v_liga, p_modalidad, p_publico and not public.es_revision(v_yo), v_yo,$x$;
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'crear_grupo: el ancla de es_revision no aparece exactamente una vez'; end if;
    d := replace(d, a, b);
  end if;
  execute d;

  d := pg_get_functiondef('public.editar_grupo(uuid, text, boolean, boolean, smallint)'::regprocedure);
  if position('es_revision' in d) = 0 then
    a := $x$publico = coalesce(p_publico, publico),$x$;
    b := $x$publico = coalesce(p_publico, publico) and not public.es_revision(v_g.admin_id),$x$;
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'editar_grupo: el ancla no aparece exactamente una vez'; end if;
    execute replace(d, a, b);
  end if;
end $$;

-- ── 3. Permisos (mis_grupos y grupos_publicos se tiraron y volvieron a crear) ──

revoke all on function public.mis_grupos(), public.grupos_publicos(), public.grupo_por_codigo(text), public.grupo_abierto(uuid),
  public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text, smallint),
  public.editar_grupo(uuid, text, boolean, boolean, smallint)
  from public, anon, authenticated;
grant execute on function public.mis_grupos(), public.grupos_publicos(), public.grupo_por_codigo(text), public.grupo_abierto(uuid),
  public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text, smallint),
  public.editar_grupo(uuid, text, boolean, boolean, smallint)
  to authenticated;

-- ── Verificación: todo en true ──────────────────────────────────────────────
select position('g.portada' in pg_get_functiondef('public.grupos_publicos()'::regprocedure)) > 0
         and position('mi.portada' in pg_get_functiondef('public.mis_grupos()'::regprocedure)) > 0
         and position('g.portada' in pg_get_functiondef('public.grupo_por_codigo(text)'::regprocedure)) > 0
         and position('g.portada' in pg_get_functiondef('public.grupo_abierto(uuid)'::regprocedure)) > 0 as con_imagen,
       position('archivado_en is null' in pg_get_functiondef('public.mis_grupos()'::regprocedure)) > 0
         and position('archivado_en is null' in pg_get_functiondef('public.grupos_publicos()'::regprocedure)) > 0
         and position('archivado_en is null' in pg_get_functiondef('public.grupo_por_codigo(text)'::regprocedure)) > 0 as sin_archivados,
       position('uep_cerrado' in pg_get_functiondef('public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text, smallint)'::regprocedure)) > 0
         and position('es_revision' in pg_get_functiondef('public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text, smallint)'::regprocedure)) > 0
         and position('es_revision' in pg_get_functiondef('public.editar_grupo(uuid, text, boolean, boolean, smallint)'::regprocedure)) > 0 as candados,
       has_function_privilege('authenticated', 'public.mis_grupos()', 'execute')
         and not has_function_privilege('anon', 'public.mis_grupos()', 'execute')
         and has_function_privilege('authenticated', 'public.grupos_publicos()', 'execute') as permisos;
