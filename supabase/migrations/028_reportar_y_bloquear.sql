-- 028 · Reportar y bloquear desde la app
-- Decidido por Braulio el 1 de diciembre de 2026 (docs/etapa-4/27-reportar.html):
--   · La ficha de la persona: tocar a alguien abre su ficha, con Reportar y Bloquear.
--   · Motivos de persona: nombre ofensivo, conducta, cuenta falsa, trampa y otro.
--     De grupo: nombre ofensivo y otro. «Otro» exige detalle.
--   · Un reporte abierto por objetivo y dos reportes al día por cuenta (día de México).
--   · Quien bloqueas no entra a un grupo que administras; si ya estaba, se queda.
--   · Quien reportó ve «En revisión» o «Atendido».
--   · Tres personas distintas contra el mismo objetivo en 7 días: prioridad en el panel.
-- Pronos y uno mismo no se reportan ni se bloquean.

do $$ begin
  if to_regclass('public.bloqueos') is null or to_regprocedure('public.grupo_vetado(uuid,uuid)') is null or to_regprocedure('public.admin_bandeja(boolean)') is null then
    raise exception 'Proyecto equivocado: faltan bloqueos (002), grupo_vetado (018) o admin_bandeja (024). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create index if not exists reportes_de on public.reportes (reportante_id, creado_en desc);
create index if not exists bloqueos_bloqueado on public.bloqueos (bloqueado_id);

-- Una persona por su usuario, para quien mira. Pronos y uno mismo se rechazan aquí.
create or replace function public.persona_reportable(p_usuario text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid; v_ia boolean;
begin
  select id, es_ia into v, v_ia from public.perfiles where lower(usuario) = lower(trim(coalesce(p_usuario, '')));
  if v is null then raise exception 'cuenta_no_encontrada'; end if;
  if v_ia then raise exception 'es_ia'; end if;
  if v = (select auth.uid()) then raise exception 'eres_tu'; end if;
  return v;
end;
$$;

-- ── Reportar ────────────────────────────────────────────────────────────────

-- El tope y el detalle, iguales para persona y grupo.
create or replace function public.reporte_permitido(p_motivo text, p_detalle text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_detalle text := nullif(left(trim(coalesce(p_detalle, '')), 500), '');
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_motivo = 'otro' and char_length(coalesce(v_detalle, '')) < 5 then raise exception 'falta_detalle'; end if;
  if (select count(*) from public.reportes r where r.reportante_id = v_yo and r.motivo <> 'expulsion_injusta'
      and (r.creado_en at time zone 'America/Mexico_City')::date = (now() at time zone 'America/Mexico_City')::date) >= 2 then
    raise exception 'tope_diario';
  end if;
  return v_detalle;
end;
$$;

-- p_grupo es dónde se le vio (opcional): va al retrato para quien atiende.
create or replace function public.reportar_persona(p_usuario text, p_motivo text, p_detalle text default null, p_grupo uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v uuid := public.persona_reportable(p_usuario); v_detalle text;
begin
  if p_motivo not in ('nombre_ofensivo', 'conducta', 'cuenta_falsa', 'trampa', 'otro') then raise exception 'motivo_invalido'; end if;
  if exists (select 1 from public.reportes where reportante_id = v_yo and usuario_id = v and atendido_en is null and motivo <> 'expulsion_injusta') then raise exception 'ya_reportado'; end if;
  v_detalle := public.reporte_permitido(p_motivo, p_detalle);
  insert into public.reportes (reportante_id, usuario_id, grupo_id, motivo, detalle, retrato)
  select v_yo, v, case when p_grupo is not null and public.es_miembro(p_grupo) then p_grupo end, p_motivo, v_detalle,
    jsonb_build_object('usuario', p.usuario, 'alta', p.creado_en, 'puestos', coalesce(b.equipados->'puestos', '[]'::jsonb),
      'grupo', (select g.nombre from public.grupos g where g.id = p_grupo and public.es_miembro(p_grupo)),
      'otros_7d', (select count(distinct r.reportante_id) from public.reportes r where r.usuario_id = v and r.motivo <> 'expulsion_injusta' and r.creado_en > now() - interval '7 days'))
  from public.perfiles p left join public.blobatares b on b.usuario_id = p.id where p.id = v;
end;
$$;

-- Un grupo se reporta si se puede ver: se es miembro, es público o se llegó por su código.
create or replace function public.reportar_grupo(p_grupo uuid, p_motivo text, p_detalle text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_detalle text; g public.grupos%rowtype;
begin
  if p_motivo not in ('nombre_ofensivo', 'otro') then raise exception 'motivo_invalido'; end if;
  select * into g from public.grupos where id = p_grupo and archivado_en is null;
  if not found then raise exception 'grupo_no_encontrado'; end if;
  if exists (select 1 from public.reportes where reportante_id = v_yo and grupo_id = p_grupo and usuario_id is null and atendido_en is null) then raise exception 'ya_reportado'; end if;
  v_detalle := public.reporte_permitido(p_motivo, p_detalle);
  insert into public.reportes (reportante_id, usuario_id, grupo_id, motivo, detalle, retrato)
  values (v_yo, null, p_grupo, p_motivo, v_detalle, jsonb_build_object('nombre', g.nombre, 'publico', g.publico, 'soy_miembro', public.es_miembro(g.id),
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'administra', (select usuario from public.perfiles where id = g.admin_id),
    'otros_7d', (select count(distinct r.reportante_id) from public.reportes r where r.grupo_id = g.id and r.usuario_id is null and r.creado_en > now() - interval '7 days')));
end;
$$;

-- Lo que reporté, con su estado. No dice qué se hizo.
create or replace function public.mis_reportes()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'tipo', case when r.usuario_id is null then 'grupo' else 'persona' end,
      'objetivo', coalesce(p.usuario, g.nombre, r.retrato->>'usuario', r.retrato->>'nombre'), 'motivo', r.motivo, 'fecha', r.creado_en,
      'atendido', r.atendido_en is not null) order by r.creado_en desc), '[]'::jsonb)
  from public.reportes r left join public.perfiles p on p.id = r.usuario_id left join public.grupos g on g.id = r.grupo_id
  where r.reportante_id = (select auth.uid()) and r.motivo <> 'expulsion_injusta';
$$;

-- ── Bloquear ────────────────────────────────────────────────────────────────

create or replace function public.bloquear(p_usuario text)
returns void language plpgsql security definer set search_path = '' as $$
declare v uuid := public.persona_reportable(p_usuario);
begin
  insert into public.bloqueos (bloqueador_id, bloqueado_id) values ((select auth.uid()), v) on conflict do nothing;
end;
$$;

create or replace function public.desbloquear(p_usuario text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.bloqueos b using public.perfiles p
  where b.bloqueador_id = (select auth.uid()) and b.bloqueado_id = p.id and lower(p.usuario) = lower(trim(coalesce(p_usuario, '')));
end;
$$;

create or replace function public.mis_bloqueados()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('usuario', p.usuario, 'desde', b.creado_en) order by b.creado_en desc), '[]'::jsonb)
  from public.bloqueos b join public.perfiles p on p.id = b.bloqueado_id where b.bloqueador_id = (select auth.uid());
$$;

-- Quien administra un grupo y te bloqueó te cierra las tres puertas de entrada
-- (código, catálogo y unirse): las tres ya preguntan esto. Se ve igual que un veto.
create or replace function public.grupo_vetado(p_grupo uuid, p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.grupo_expulsiones x where x.grupo_id = p_grupo and x.usuario_id = p_usuario and x.levantado_en is null)
      or exists (select 1 from public.grupos g join public.bloqueos b on b.bloqueador_id = g.admin_id and b.bloqueado_id = p_usuario
                 where g.id = p_grupo and not exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = p_usuario));
$$;

-- ── La ficha ────────────────────────────────────────────────────────────────
-- Su Blobatar vestido y, si se pide una liga, cómo va en la tabla de su país esta temporada.
create or replace function public.ficha_persona(p_usuario text, p_liga text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  quien as (select p.* from public.perfiles p where lower(p.usuario) = lower(trim(coalesce(p_usuario, '')))),
  temporada as (select t.id, l.nombre from public.temporadas t join public.ligas l on l.id = t.liga_id where l.clave = p_liga and t.vigente),
  tabla as (
    select pt.usuario_id, pt.puntos, pt.exactos, rank() over (order by pt.puntos desc, pt.exactos desc, pt.resultados desc)::int as puesto, count(*) over ()::int as jugadores
    from public.puntajes_temporada pt join public.perfiles pp on pp.id = pt.usuario_id and pp.pais_codigo = (select pais_codigo from quien)
    where pt.temporada_id = (select id from temporada)
  )
  select jsonb_build_object('usuario', q.usuario, 'es_ia', q.es_ia, 'soy_yo', q.id = (select id from yo),
    'semilla', b.semilla, 'puestos', coalesce(b.equipados->'puestos', '[]'::jsonb),
    'bloqueado', exists (select 1 from public.bloqueos x where x.bloqueador_id = (select id from yo) and x.bloqueado_id = q.id),
    'reportado', exists (select 1 from public.reportes r where r.reportante_id = (select id from yo) and r.usuario_id = q.id and r.atendido_en is null and r.motivo <> 'expulsion_injusta'),
    'liga', (select nombre from temporada),
    'puesto', t.puesto, 'jugadores', t.jugadores, 'puntos', coalesce(t.puntos, 0), 'exactos', coalesce(t.exactos, 0))
  from quien q left join public.blobatares b on b.usuario_id = q.id left join tabla t on t.usuario_id = q.id;
$$;

-- ── El panel ────────────────────────────────────────────────────────────────
-- La bandeja de la 024 con la prioridad: tres personas distintas contra el mismo
-- objetivo en 7 días. Lo prioritario va primero.
create or replace function public.admin_bandeja(p_atendidos boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'tipo', case when r.motivo = 'expulsion_injusta' then 'reclamo' else 'reporte' end, 'motivo', r.motivo,
      'creado_en', r.creado_en, 'atendido_en', r.atendido_en,
      'de', de.usuario, 'contra', con.usuario, 'grupo', g.nombre,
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
$$;

-- La ficha de una cuenta en el panel y la descarga de datos dicen también los bloqueos.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.admin_cuenta(uuid)'::regprocedure);
  if position('bloqueada_por' in d) = 0 then
    d := replace(d, $r$'expulsiones_sufridas', (select count(*) from public.grupo_expulsiones x where x.usuario_id = p.id))$r$,
      $r$'expulsiones_sufridas', (select count(*) from public.grupo_expulsiones x where x.usuario_id = p.id),
      'bloqueada_por', (select count(*) from public.bloqueos b where b.bloqueado_id = p.id),
      'bloquea_a', (select count(*) from public.bloqueos b where b.bloqueador_id = p.id))$r$);
    if position('bloqueada_por' in d) = 0 then raise exception 'No se pudo parchar admin_cuenta'; end if;
    execute d;
  end if;
  d := pg_get_functiondef('public.mis_datos()'::regprocedure);
  if position('''bloqueos''' in d) = 0 then
    d := replace(d, $r$'reportes_que_hice', (select$r$,
      $r$'bloqueos', (select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'desde', b.creado_en)) from public.bloqueos b join public.perfiles p on p.id = b.bloqueado_id where b.bloqueador_id = (select id from yo)),
    'reportes_que_hice', (select$r$);
    if position('''bloqueos''' in d) = 0 then raise exception 'No se pudo parchar mis_datos'; end if;
    execute d;
  end if;
end $$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke execute on function public.persona_reportable, public.reporte_permitido, public.reportar_persona, public.reportar_grupo, public.mis_reportes,
  public.bloquear, public.desbloquear, public.mis_bloqueados, public.grupo_vetado, public.ficha_persona, public.admin_bandeja from public, anon, authenticated;
grant execute on function public.reportar_persona, public.reportar_grupo, public.mis_reportes, public.bloquear, public.desbloquear, public.mis_bloqueados,
  public.ficha_persona, public.admin_bandeja to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo,
  position('bloqueada_por' in pg_get_functiondef('public.admin_cuenta(uuid)'::regprocedure)) > 0 as panel_cuenta,
  position('''bloqueos''' in pg_get_functiondef('public.mis_datos()'::regprocedure)) > 0 as mis_datos
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('persona_reportable', 'reporte_permitido', 'reportar_persona', 'reportar_grupo', 'mis_reportes', 'bloquear', 'desbloquear', 'mis_bloqueados', 'grupo_vetado', 'ficha_persona', 'admin_bandeja')
order by 1;
