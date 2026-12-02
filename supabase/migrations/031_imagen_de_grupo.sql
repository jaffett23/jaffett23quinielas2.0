-- 031 · La imagen del grupo
-- Decidido por Braulio el 2 de diciembre de 2026 (docs/etapa-5/30-imagen-de-grupo.html):
--   · Variante B: portada ancha dentro del grupo y tarjetas con imagen en el catálogo;
--     en las filas, el cuadro sacado del centro de la misma imagen.
--   · Se elige como en C: ocho portadas de la casa al instante, o «Subir mi foto».
--     Sin cámara: solo la galería.
--   · Revisión ANTES de que nadie la vea, con el filtro de moderación de OpenAI.
--   · En los grupos públicos sale si pasa el filtro; el panel la lista después.
--   · Escudos y logotipos se permiten en todos los grupos: la imagen es de quien la
--     sube y el deslinde lo dice.
--   · Tope: 3 fotos a la semana por grupo. Con 3 rechazos en 7 días, esa cuenta no
--     sube imágenes durante 7 días. Las portadas de la casa no gastan tope.
--   · La foto tal cual, sin tinte.
--
-- El camino de una foto:
--   1. `imagen_grupo_preparar` (quien administra) apunta una fila 'subiendo' y da la ruta.
--   2. La app sube el JPEG al almacén PRIVADO `grupos-revision`, solo a esa ruta.
--   3. La función del servidor `revisar-imagen` (Edge Function) la manda al filtro y
--      llama a `imagen_grupo_resultado` con la llave de servicio: aprobada se copia al
--      almacén público `grupos` y se apunta en el grupo; rechazada o fallo, se borra.
-- Lo que el grupo enseña: la foto si `imagen_estado = 'aprobada'`, si no la portada de
-- la casa, si no la sigla. Mientras una foto nueva se revisa, se sigue viendo la anterior.

do $$ begin
  if to_regclass('public.grupos') is null or to_regprocedure('public.reportar_grupo(uuid, text, text)') is null or to_regprocedure('public.admin_ok()') is null then
    raise exception 'Proyecto equivocado: faltan grupos (004), reportar_grupo (028) o admin_ok (024). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── Las columnas ────────────────────────────────────────────────────────────
alter table public.grupos add column if not exists portada text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'grupos_portada_valida') then
    alter table public.grupos add constraint grupos_portada_valida
      check (portada is null or portada in ('cancha', 'confeti', 'rayas', 'veintitres', 'puntos', 'ondas', 'casco', 'yardas'));
  end if;
end $$;
alter table public.perfiles_privado add column if not exists imagenes_vetado_hasta timestamptz;

-- ── La bitácora de imágenes ─────────────────────────────────────────────────
-- Una fila por foto subida. Las rechazadas se borran del almacén al momento: aquí
-- solo queda que existió, quién la subió y qué categorías marcó el filtro.
create table if not exists public.grupo_imagenes (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupos on delete cascade,
  subida_por uuid not null references public.perfiles on delete cascade,
  estado text not null default 'subiendo' check (estado in ('subiendo', 'aprobada', 'rechazada', 'fallo', 'reemplazada', 'quitada')),
  ruta text not null unique,
  url text,
  categorias jsonb,
  creado_en timestamptz not null default now(),
  revisado_en timestamptz,
  quitada_por uuid references public.perfiles on delete set null,
  quitada_motivo text
);
create index if not exists grupo_imagenes_grupo on public.grupo_imagenes (grupo_id, creado_en desc);
create index if not exists grupo_imagenes_cuenta on public.grupo_imagenes (subida_por, creado_en desc) where estado = 'rechazada';
alter table public.grupo_imagenes enable row level security;
-- Sin políticas: se lee y se escribe solo por las funciones de abajo.

-- ── Los dos almacenes ───────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('grupos-revision', 'grupos-revision', false, 1048576, array['image/jpeg']),
       ('grupos', 'grupos', true, 1048576, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Quien administra solo puede escribir en la ruta exacta que le dio `imagen_grupo_preparar`,
-- mientras esa fila sigue 'subiendo'. Nadie lee el almacén de revisión; el público se lee
-- por su URL y nadie escribe en él más que la llave de servicio.
-- La bitácora no tiene políticas de lectura: la pregunta la contesta una función.
create or replace function public.puedo_subir_imagen(p_ruta text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.grupo_imagenes i where i.ruta = p_ruta and i.subida_por = (select auth.uid()) and i.estado = 'subiendo');
$$;
revoke execute on function public.puedo_subir_imagen from public, anon;
grant execute on function public.puedo_subir_imagen to authenticated;

drop policy if exists "subir a revision" on storage.objects;
create policy "subir a revision" on storage.objects for insert to authenticated
  with check (bucket_id = 'grupos-revision' and public.puedo_subir_imagen(name));

-- ── Funciones de quien administra ───────────────────────────────────────────
-- Hasta cuándo no puede subir esta cuenta: lo que dijo el panel, o 7 días después del
-- tercer rechazo en una ventana de 7 días.
create or replace function public.imagen_vetada_hasta(p_usuario uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  with r as (select i.creado_en, lag(i.creado_en, 2) over (order by i.creado_en) as dos_antes
             from public.grupo_imagenes i where i.subida_por = p_usuario and i.estado = 'rechazada' and i.creado_en > now() - interval '14 days'),
  auto as (select max(r.creado_en) + interval '7 days' as hasta from r where r.dos_antes > r.creado_en - interval '7 days')
  select nullif(greatest(coalesce((select hasta from auto), '-infinity'), coalesce((select pp.imagenes_vetado_hasta from public.perfiles_privado pp where pp.id = p_usuario), '-infinity')), '-infinity')
  where greatest(coalesce((select hasta from auto), '-infinity'), coalesce((select pp.imagenes_vetado_hasta from public.perfiles_privado pp where pp.id = p_usuario), '-infinity')) > now();
$$;

create or replace function public.imagen_grupo_preparar(p_grupo uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_id uuid := gen_random_uuid(); v_ruta text; v_hasta timestamptz;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from public.grupos g where g.id = p_grupo and g.admin_id = v_yo and g.archivado_en is null) then raise exception 'no_administras'; end if;
  v_hasta := public.imagen_vetada_hasta(v_yo);
  if v_hasta is not null then raise exception 'imagen_vetada:%', to_char(v_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'); end if;
  -- Una subida que se quedó a medias más de 10 minutos ya no cuenta para nada.
  update public.grupo_imagenes set estado = 'fallo', revisado_en = now() where grupo_id = p_grupo and estado = 'subiendo' and creado_en < now() - interval '10 minutes';
  if exists (select 1 from public.grupo_imagenes where grupo_id = p_grupo and estado = 'subiendo') then raise exception 'ya_revisando'; end if;
  if (select count(*) from public.grupo_imagenes where grupo_id = p_grupo and estado <> 'fallo' and creado_en > now() - interval '7 days') >= 3 then
    raise exception 'tope_semanal:%', to_char((select min(creado_en) from (select creado_en from public.grupo_imagenes where grupo_id = p_grupo and estado <> 'fallo' and creado_en > now() - interval '7 days' order by creado_en desc limit 3) x) + interval '7 days', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  end if;
  v_ruta := p_grupo || '/' || v_id || '.jpg';
  insert into public.grupo_imagenes (id, grupo_id, subida_por, ruta) values (v_id, p_grupo, v_yo, v_ruta);
  return jsonb_build_object('id', v_id, 'ruta', v_ruta);
end;
$$;

-- Una portada de la casa, o nada (null): al instante, sin revisión y sin gastar tope.
-- La foto anterior deja de enseñarse; su archivo queda apuntado como 'reemplazada'.
create or replace function public.portada_grupo(p_grupo uuid, p_portada text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if not exists (select 1 from public.grupos g where g.id = p_grupo and g.admin_id = v_yo and g.archivado_en is null) then raise exception 'no_administras'; end if;
  if p_portada is not null and p_portada not in ('cancha', 'confeti', 'rayas', 'veintitres', 'puntos', 'ondas', 'casco', 'yardas') then raise exception 'portada_invalida'; end if;
  update public.grupo_imagenes set estado = 'reemplazada' where grupo_id = p_grupo and estado = 'aprobada';
  update public.grupos set portada = p_portada, imagen_url = null, imagen_estado = 'sin_imagen' where id = p_grupo;
end;
$$;

-- Lo que cuenta la app antes de abrir la galería: cuántas fotos le quedan esta semana.
create or replace function public.imagen_grupo_cupo(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'quedan', greatest(0, 3 - (select count(*) from public.grupo_imagenes i where i.grupo_id = p_grupo and i.estado <> 'fallo' and i.creado_en > now() - interval '7 days'))::int,
    'vetada_hasta', public.imagen_vetada_hasta((select auth.uid())))
  where exists (select 1 from public.grupos g where g.id = p_grupo and g.admin_id = (select auth.uid()));
$$;

-- ── La llave de servicio: el veredicto del filtro ───────────────────────────
-- p_veredicto: 'aprobada' (con la URL pública), 'rechazada' o 'fallo' (el filtro no
-- contestó: no cuenta como rechazo). Devuelve la ruta de la foto anterior, para borrarla.
create or replace function public.imagen_grupo_resultado(p_id uuid, p_veredicto text, p_url text default null, p_categorias jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare f public.grupo_imagenes%rowtype; v_anterior text;
begin
  if p_veredicto not in ('aprobada', 'rechazada', 'fallo') then raise exception 'veredicto_invalido'; end if;
  select * into f from public.grupo_imagenes where id = p_id for update;
  if not found or f.estado <> 'subiendo' then raise exception 'no_esta_subiendo'; end if;
  if p_veredicto = 'aprobada' then
    if p_url is null then raise exception 'falta_url'; end if;
    select ruta into v_anterior from public.grupo_imagenes where grupo_id = f.grupo_id and estado = 'aprobada' order by revisado_en desc limit 1;
    update public.grupo_imagenes set estado = 'reemplazada' where grupo_id = f.grupo_id and estado = 'aprobada';
    update public.grupos set imagen_url = p_url, imagen_estado = 'aprobada', portada = null where id = f.grupo_id;
  end if;
  update public.grupo_imagenes set estado = p_veredicto, url = case when p_veredicto = 'aprobada' then p_url end, categorias = p_categorias, revisado_en = now() where id = p_id;
  return jsonb_build_object('grupo', f.grupo_id, 'anterior', v_anterior,
    'vetada_hasta', case when p_veredicto = 'rechazada' then public.imagen_vetada_hasta(f.subida_por) end);
end;
$$;

-- ── El panel ────────────────────────────────────────────────────────────────
-- p_filtro: 'publicos' (las aprobadas de grupos públicos, lo que se revisa después),
-- 'rechazadas' (lo que frenó el filtro, sin imagen: ya no existe) o 'reportadas'
-- (grupos con un reporte abierto por su imagen).
create or replace function public.admin_imagenes(p_filtro text default 'publicos')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  if p_filtro = 'reportadas' then
    return coalesce((select jsonb_agg(jsonb_build_object('grupo_id', g.id, 'grupo', g.nombre, 'publico', g.publico, 'url', case when g.imagen_estado = 'aprobada' then g.imagen_url end,
        'portada', g.portada, 'reportes', x.n, 'ultimo', x.ultimo, 'administra', pa.usuario) order by x.n desc, x.ultimo desc)
      from (select r.grupo_id, count(distinct r.reportante_id) as n, max(r.creado_en) as ultimo from public.reportes r
            where r.motivo = 'imagen' and r.atendido_en is null and r.usuario_id is null group by r.grupo_id) x
      join public.grupos g on g.id = x.grupo_id left join public.perfiles pa on pa.id = g.admin_id), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'grupo_id', g.id, 'grupo', g.nombre, 'publico', g.publico, 'estado', i.estado,
      'url', case when i.estado = 'aprobada' then i.url end, 'por', p.usuario, 'categorias', i.categorias, 'creado_en', i.creado_en,
      'rechazos_7d', (select count(*) from public.grupo_imagenes z where z.subida_por = i.subida_por and z.estado = 'rechazada' and z.creado_en > now() - interval '7 days'),
      'vetada_hasta', public.imagen_vetada_hasta(i.subida_por)) order by i.creado_en desc)
    from (select * from public.grupo_imagenes y
          where case when p_filtro = 'rechazadas' then y.estado = 'rechazada'
                     else y.estado = 'aprobada' and exists (select 1 from public.grupos gg where gg.id = y.grupo_id and gg.publico and gg.archivado_en is null) end
          order by y.creado_en desc limit 100) i
    join public.grupos g on g.id = i.grupo_id left join public.perfiles p on p.id = i.subida_por), '[]'::jsonb);
end;
$$;

-- Quitar la imagen de un grupo (vuelve a su sigla) y, si se pide, vetar a quien la
-- subió unos días. Con motivo y en la auditoría.
create or replace function public.admin_quitar_imagen(p_grupo uuid, p_motivo text, p_vetar_dias int default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); f public.grupo_imagenes%rowtype; g public.grupos%rowtype;
begin
  select * into g from public.grupos where id = p_grupo for update;
  if not found then raise exception 'grupo_no_encontrado'; end if;
  if p_vetar_dias is not null and p_vetar_dias not between 1 and 90 then raise exception 'dias_invalidos'; end if;
  select * into f from public.grupo_imagenes where grupo_id = p_grupo and estado = 'aprobada' order by revisado_en desc limit 1;
  update public.grupo_imagenes set estado = 'quitada', quitada_por = v_yo, quitada_motivo = v_motivo where grupo_id = p_grupo and estado = 'aprobada';
  update public.grupos set imagen_url = null, imagen_estado = 'sin_imagen', portada = null where id = p_grupo;
  if p_vetar_dias is not null and f.subida_por is not null then
    update public.perfiles_privado set imagenes_vetado_hasta = greatest(coalesce(imagenes_vetado_hasta, now()), now() + make_interval(days => p_vetar_dias)) where id = f.subida_por;
  end if;
  perform public.admin_anotar(v_yo, 'grupo_imagen_quitada', v_motivo,
    jsonb_build_object('grupo', p_grupo, 'nombre', g.nombre, 'url', g.imagen_url, 'portada', g.portada, 'subida_por', f.subida_por, 'vetar_dias', p_vetar_dias));
end;
$$;

-- ── Lo que ya existía, ahora con la imagen ──────────────────────────────────
-- mis_grupos y grupos_publicos cambian de forma: se tiran y se vuelven a crear.
drop function if exists public.mis_grupos();
drop function if exists public.grupos_publicos();

CREATE OR REPLACE FUNCTION public.mis_grupos()
 RETURNS TABLE(id uuid, nombre text, liga_clave text, liga text, deporte text, modalidad public.modalidad, publico boolean, favorito boolean, soy_admin boolean, miembros integer, puesto integer, puntos integer, vidas integer, oficial boolean, lider text, pendientes integer, imagen text, portada text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with yo as (select (select auth.uid()) as id),
  mios as (
    select g.*, m.favorito, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte, t.id as temporada_id
    from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id and g.archivado_en is null
    join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    where m.usuario_id = (select id from yo)
  ),
  filas as (
    select mi.id as grupo_id, ge.id as usuario_id, ge.usuario,
           coalesce(pt.puntos, 0) as puntos, coalesce(pt.exactos, 0) as exactos, v.vidas, v.diferencia, dd.oficial
    from mios mi cross join lateral public.grupo_gente(mi.id) ge
    left join public.puntajes_temporada pt on mi.modalidad = 'quiniela' and pt.usuario_id = ge.id and pt.temporada_id = mi.temporada_id
    left join lateral public.uep_desde_en_grupo(mi.id, ge.id) dd on mi.modalidad = 'ultimo_en_pie'
    left join lateral public.uep_vidas_desde(ge.id, mi.temporada_id, dd.desde) v on mi.modalidad = 'ultimo_en_pie'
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
             where p.jornada_id = public.jornada_en_curso(mi.temporada_id) and p.estatus = 'programado' and p.inicia_en > now()
               and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = (select id from yo)))
         else
           (case when coalesce(o.vidas, 5) > 0 and exists (select 1 from public.partidos p where p.jornada_id = public.uep_jornada(mi.temporada_id) and p.estatus = 'programado' and p.inicia_en > now())
                  and not exists (select 1 from public.uep_elecciones e where e.usuario_id = (select id from yo) and e.jornada_id = public.uep_jornada(mi.temporada_id) and not e.anulada)
                 then 1 else 0 end)
         end,
         case when mi.imagen_estado = 'aprobada' then mi.imagen_url end, mi.portada
  from mios mi left join orden o on o.grupo_id = mi.id and o.usuario_id = (select id from yo)
  order by mi.favorito desc, mi.creado_en;
$function$;

CREATE OR REPLACE FUNCTION public.grupos_publicos()
 RETURNS TABLE(id uuid, nombre text, liga text, liga_clave text, modalidad public.modalidad, miembros integer, imagen text, portada text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select g.id, g.nombre, l.nombre, l.clave, g.modalidad, x.n, case when g.imagen_estado = 'aprobada' then g.imagen_url end, g.portada
  from public.grupos g join public.ligas l on l.id = g.liga_id and l.activa
  cross join lateral (select count(*)::int as n from public.grupo_miembros m where m.grupo_id = g.id) x
  where g.archivado_en is null and g.publico and x.n < 100 and not public.es_miembro(g.id)
    and not public.grupo_vetado(g.id, (select auth.uid()))
    -- Un Último en pie público solo se ofrece mientras no cierra su jornada de arranque.
    and (g.modalidad <> 'ultimo_en_pie' or exists (select 1 from public.partidos p where p.jornada_id = g.arranca_jornada_id and p.estatus = 'programado' and p.inicia_en > now()))
  order by exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())) desc, x.n desc, g.creado_en
  limit 50;
$function$;

CREATE OR REPLACE FUNCTION public.grupo_abierto(p_grupo uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with g as (
    select g.*, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte, t.id as temporada_id,
           g.admin_id = (select auth.uid()) as soy_admin
    from public.grupos g join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    where g.id = p_grupo and public.grupo_visible(g.id)
  )
  select jsonb_build_object(
    'id', g.id, 'nombre', g.nombre, 'liga', g.liga_nombre, 'liga_clave', g.liga_clave, 'deporte', g.deporte, 'modalidad', g.modalidad,
    'publico', g.publico, 'con_ia', g.con_ia,
    'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end, 'portada', g.portada,
    'soy_miembro', public.es_miembro(g.id), 'soy_admin', g.soy_admin,
    'favorito', coalesce((select m.favorito from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = (select auth.uid())), false),
    -- El código es la llave: solo lo ven los miembros.
    'codigo', case when public.es_miembro(g.id) then g.codigo end,
    'arranca', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre) from public.jornadas j where j.id = g.arranca_jornada_id),
    'en_curso', case when g.modalidad = 'ultimo_en_pie' then coalesce((select j.id from public.jornadas j where j.id = public.uep_jornada(g.temporada_id) and j.numero >= (select ja.numero from public.jornadas ja where ja.id = g.arranca_jornada_id)), g.arranca_jornada_id) else public.jornada_en_curso(g.temporada_id) end,
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) order by j.numero)
                          from public.jornadas j
                          where j.temporada_id = g.temporada_id
                            and case when g.modalidad = 'ultimo_en_pie' then j.tipo = 'regular' and j.numero >= (select ja.numero from public.jornadas ja where ja.id = g.arranca_jornada_id)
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
      else '[]'::jsonb end
  ) from g;
$function$;

CREATE OR REPLACE FUNCTION public.grupo_por_codigo(p_codigo text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'liga_clave', l.clave, 'modalidad', g.modalidad, 'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end, 'portada', g.portada,
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'admin', (select pf.usuario from public.perfiles pf where pf.id = g.admin_id),
    'ya_soy', public.es_miembro(g.id),
    'vetado', public.grupo_vetado(g.id, (select auth.uid())),
    'juego_la_liga', exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())))
  from public.grupos g join public.ligas l on l.id = g.liga_id
  where g.codigo = upper(trim(p_codigo)) and g.archivado_en is null;
$function$;

CREATE OR REPLACE FUNCTION public.mis_invitaciones()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'grupo_id', g.id, 'grupo', g.nombre, 'liga', l.nombre, 'modalidad', g.modalidad, 'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end, 'portada', g.portada, 'de', p.usuario, 'fecha', i.creado_en,
      'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id)) order by i.creado_en desc), '[]'::jsonb)
  from public.grupo_invitaciones i join public.grupos g on g.id = i.grupo_id and g.archivado_en is null
  join public.ligas l on l.id = g.liga_id join public.perfiles p on p.id = i.de_id
  where i.para_id = (select auth.uid()) and i.creado_en > now() - interval '30 days'
    and not exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = i.para_id);
$function$;

CREATE OR REPLACE FUNCTION public.admin_grupos(p_buscar text DEFAULT NULL::text, p_filtro text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public.admin_ok();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'modalidad', g.modalidad, 'publico', g.publico,
      'archivado', g.archivado_en is not null, 'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end, 'portada', g.portada, 'creado_en', g.creado_en, 'administra', pa.usuario,
      'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
      'expulsiones', (select count(*) from public.grupo_expulsiones x where x.grupo_id = g.id)) order by g.creado_en desc)
    from (select * from public.grupos y
          where (p_buscar is null or trim(p_buscar) = '' or y.nombre ilike '%' || trim(p_buscar) || '%' or y.codigo = upper(trim(p_buscar)))
            and (p_filtro is distinct from 'publicos_nuevos' or (y.publico and y.archivado_en is null and y.creado_en > now() - interval '7 days'))
          order by y.creado_en desc limit 100) g
    join public.ligas l on l.id = g.liga_id left join public.perfiles pa on pa.id = g.admin_id), '[]'::jsonb);
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_grupo(p_grupo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public.admin_ok();
  return (
    select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'modalidad', g.modalidad, 'publico', g.publico, 'codigo', g.codigo,
      'archivado_en', g.archivado_en, 'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end, 'portada', g.portada,
      'imagenes', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'estado', i.estado, 'url', case when i.estado = 'aprobada' then i.url end, 'por', pi.usuario,
                              'categorias', i.categorias, 'creado_en', i.creado_en) order by i.creado_en desc)
                            from (select * from public.grupo_imagenes z where z.grupo_id = g.id order by z.creado_en desc limit 20) i left join public.perfiles pi on pi.id = i.subida_por), '[]'::jsonb), 'creado_en', g.creado_en, 'administra', pa.usuario,
      'miembros', coalesce((select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'unido_en', m.unido_en, 'administra', p.id = g.admin_id) order by m.unido_en)
                            from public.grupo_miembros m join public.perfiles p on p.id = m.usuario_id where m.grupo_id = g.id), '[]'::jsonb),
      'movimientos', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'usuario', pu.usuario, 'por', pp.usuario, 'motivo', x.motivo, 'fecha', x.creado_en,
                                 'vetado', x.levantado_en is null, 'reclamo', x.reclamado_en is not null) order by x.creado_en desc)
                               from public.grupo_expulsiones x join public.perfiles pu on pu.id = x.usuario_id left join public.perfiles pp on pp.id = x.por_id
                               where x.grupo_id = g.id), '[]'::jsonb))
    from public.grupos g join public.ligas l on l.id = g.liga_id left join public.perfiles pa on pa.id = g.admin_id where g.id = p_grupo);
end;
$function$;

CREATE OR REPLACE FUNCTION public.reportar_grupo(p_grupo uuid, p_motivo text, p_detalle text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_yo uuid := (select auth.uid()); v_detalle text; g public.grupos%rowtype;
begin
  if p_motivo not in ('nombre_ofensivo', 'imagen', 'otro') then raise exception 'motivo_invalido'; end if;
  select * into g from public.grupos where id = p_grupo and archivado_en is null;
  if not found then raise exception 'grupo_no_encontrado'; end if;
  if exists (select 1 from public.reportes where reportante_id = v_yo and grupo_id = p_grupo and usuario_id is null and atendido_en is null) then raise exception 'ya_reportado'; end if;
  v_detalle := public.reporte_permitido(p_motivo, p_detalle);
  insert into public.reportes (reportante_id, usuario_id, grupo_id, motivo, detalle, retrato)
  values (v_yo, null, p_grupo, p_motivo, v_detalle, jsonb_build_object('nombre', g.nombre, 'publico', g.publico, 'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end, 'portada', g.portada, 'soy_miembro', public.es_miembro(g.id),
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'administra', (select usuario from public.perfiles where id = g.admin_id),
    'otros_7d', (select count(distinct r.reportante_id) from public.reportes r where r.grupo_id = g.id and r.usuario_id is null and r.creado_en > now() - interval '7 days')));
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_bandeja(p_atendidos boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public.admin_ok();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'tipo', case when r.motivo = 'expulsion_injusta' then 'reclamo' else 'reporte' end, 'motivo', r.motivo,
      'creado_en', r.creado_en, 'atendido_en', r.atendido_en,
      'de', de.usuario, 'contra', con.usuario, 'grupo', g.nombre, 'grupo_id', g.id,
      'imagen', case when r.motivo = 'imagen' and g.imagen_estado = 'aprobada' then g.imagen_url end,
      'reclamos_30', (select count(*) from public.reportes x where x.usuario_id = r.usuario_id and x.motivo = 'expulsion_injusta' and x.creado_en > now() - interval '30 days'),
      'reportantes_7d', r.reportantes_7d, 'prioridad', r.reportantes_7d >= 3
    ) order by case when not p_atendidos then r.reportantes_7d >= 3 end desc, case when p_atendidos then r.atendido_en end desc, r.creado_en)
    from (select y.*, case when y.motivo = 'expulsion_injusta' then 0 else
            (select count(distinct x.reportante_id) from public.reportes x where x.motivo <> 'expulsion_injusta' and x.creado_en > now() - interval '7 days'
               and (case when y.usuario_id is not null then x.usuario_id = y.usuario_id else x.usuario_id is null and x.grupo_id = y.grupo_id end)) end::int as reportantes_7d
          from public.reportes y where (y.atendido_en is not null) = p_atendidos order by y.creado_en desc limit 200) r
    left join public.perfiles de on de.id = r.reportante_id
    left join public.perfiles con on con.id = r.usuario_id
    left join public.grupos g on g.id = r.grupo_id), '[]'::jsonb);
end;
$function$;

CREATE OR REPLACE FUNCTION public.incidencias()
 RETURNS TABLE(clave text, tipo text, titulo text, detalle text, liga text, partido_id bigint, desde timestamp with time zone, correo boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with ligas as (select l.id, l.clave, l.nombre from public.ligas l where l.activa),
  -- Una liga con partidos en juego y sin corrida buena en 30 minutos.
  sin_ingesta as (
    select 'sin_ingesta:' || l.clave as clave, 'sin_ingesta' as tipo, l.nombre || ' sin ingesta buena en 30 min' as titulo,
           coalesce('Última corrida buena: ' || to_char((select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null) at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), 'Nunca ha corrido bien') as detalle,
           l.clave as liga, null::bigint as partido_id,
           coalesce((select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null), now()) as desde, true as correo
    from ligas l
    where exists (select 1 from public.partidos p where p.liga_id = l.id and (p.estatus = 'en_curso' or (p.estatus = 'programado' and p.inicia_en between now() - interval '3 hours' and now())))
      and not exists (select 1 from public.ingesta_corridas c where c.liga_id = l.id and c.error is null and c.empezo_en > now() - interval '30 minutes')
  ),
  -- Las tres últimas corridas de una liga fallaron.
  error_repetido as (
    select 'error:' || l.clave, 'error_repetido', l.nombre || ': las últimas 3 corridas fallaron', left(u.error, 300), l.clave, null::bigint, u.primera, false
    from ligas l
    join lateral (select min(x.empezo_en) as primera, (array_agg(x.error order by x.empezo_en desc))[1] as error, bool_and(x.error is not null) as todas, count(*) as n
                  from (select * from public.ingesta_corridas c where c.liga_id = l.id order by c.empezo_en desc limit 3) x) u on u.n = 3 and u.todas
  ),
  -- El cupo de hoy arriba del 85 %.
  cupo as (
    select 'cupo:' || c.api, 'cupo', 'Cupo de ' || case c.api when 'futbol' then 'futbol' else 'NFL' end || ' al ' || round(100.0 * c.usadas / nullif(c.limite, 0)) || ' %',
           c.usadas || ' de ' || c.limite || ' consultas hoy', null::text, null::bigint, c.actualizado_en, true
    from public.consumo_api c where c.dia = (now() at time zone 'utc')::date and c.limite > 0 and c.usadas >= 0.85 * c.limite
  ),
  -- Un partido que empezó hace más de 4 horas y sigue en juego.
  atorado as (
    select 'atorado:' || p.id, 'atorado', el.nombre_corto || ' – ' || ev.nombre_corto || ' sigue en juego', 'Empezó hace ' || floor(extract(epoch from now() - p.inicia_en) / 3600) || ' h', l.clave, p.id, p.inicia_en, false
    from public.partidos p join ligas l on l.id = p.liga_id
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    where p.estatus = 'en_curso' and p.inicia_en < now() - interval '4 hours'
  ),
  -- Un partido a más de 10 días del resto de su jornada: un aplazado sin fijar.
  lejano as (
    select 'lejano:' || p.id, 'lejano', el.nombre_corto || ' – ' || ev.nombre_corto || ' lejos de su jornada', j.nombre || ': ' || abs(extract(day from p.inicia_en - m.mediana))::int || ' días del resto', l.clave, p.id, p.inicia_en, false
    from public.partidos p join ligas l on l.id = p.liga_id join public.jornadas j on j.id = p.jornada_id
    join public.temporadas t on t.id = j.temporada_id and t.vigente
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    join lateral (select percentile_disc(0.5) within group (order by x.inicia_en) as mediana from public.partidos x where x.jornada_id = p.jornada_id and x.estatus <> 'cancelado') m on true
    where not p.jornada_fijada and p.estatus <> 'cancelado' and abs(extract(epoch from p.inicia_en - m.mediana)) > 10 * 86400
      and p.inicia_en > now() - interval '30 days'
  ),
  -- Pronos sin línea en un partido que empieza en 6 horas.
  sin_linea as (
    select 'sin_linea:' || x.partido_id, 'sin_linea', 'Pronos sin línea: ' || x.local || ' – ' || x.visitante, 'Empieza ' || to_char(x.inicia_en at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), null::text, x.partido_id, x.inicia_en, false
    from public.pronos_pendientes(6) x where x.mercado is null
  ),
  -- Una cuenta que en 7 días ganó más de 3 veces la mediana (027). Solo señala.
  abuso as (
    select 'abuso:' || s.usuario_id, 'abuso', s.usuario || ' ganó ' || s.ganado || ' Chispas en 7 días',
           s.veces || ' veces la mediana (' || s.mediana || ')', null::text, null::bigint, s.desde, false
    from public.senales_chispas() s
  ),
  -- Una cuenta con 3 imágenes rechazadas en 7 días (031): ya no puede subir. Solo señala.
  imagenes as (
    select 'imagenes:' || i.subida_por, 'imagenes', p.usuario || ': ' || count(*) || ' imágenes rechazadas en 7 días',
           'El filtro la frenó; no puede subir otra en 7 días', null::text, null::bigint, min(i.creado_en), false
    from public.grupo_imagenes i join public.perfiles p on p.id = i.subida_por
    where i.estado = 'rechazada' and i.creado_en > now() - interval '7 days'
    group by i.subida_por, p.usuario having count(*) >= 3
  )
  select * from sin_ingesta union all select * from error_repetido union all select * from cupo
  union all select * from atorado union all select * from lejano union all select * from sin_linea union all select * from abuso union all select * from imagenes;
$function$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke execute on function public.imagen_vetada_hasta, public.imagen_grupo_preparar, public.portada_grupo, public.imagen_grupo_cupo,
  public.imagen_grupo_resultado, public.admin_imagenes, public.admin_quitar_imagen, public.mis_grupos, public.grupos_publicos from public, anon, authenticated;
grant execute on function public.imagen_grupo_preparar, public.portada_grupo, public.imagen_grupo_cupo, public.admin_imagenes, public.admin_quitar_imagen,
  public.mis_grupos, public.grupos_publicos to authenticated;
grant execute on function public.imagen_grupo_resultado to service_role;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo,
  (select count(*) from storage.buckets b where b.id in ('grupos', 'grupos-revision')) as almacenes
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('imagen_vetada_hasta', 'imagen_grupo_preparar', 'portada_grupo', 'imagen_grupo_cupo', 'imagen_grupo_resultado', 'admin_imagenes', 'admin_quitar_imagen',
                    'mis_grupos', 'grupos_publicos', 'grupo_abierto', 'reportar_grupo', 'incidencias')
order by 1;
