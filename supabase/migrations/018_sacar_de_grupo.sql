-- 018 · Sacar a un miembro, con candados
-- Decidido por Braulio el 29 de noviembre de 2026. Quien administra puede sacar
-- a alguien, pero no por conveniencia propia. Seis candados, y los seis los
-- pone Postgres, no la pantalla:
--   1. Motivo obligatorio, uno de cuatro: entró sin invitación, cuenta falsa o
--      duplicada, conducta ofensiva, inactivo.
--   2. Queda a la vista de todo el grupo: quién sacó a quién y por qué.
--   3. El podio está protegido: con el grupo ya en juego, nadie de los tres
--      primeros puede salir por decisión de quien administra. Un tramposo en
--      el podio se reporta a la administración de la app.
--   4. «Inactivo» se comprueba solo: dos jornadas completas, las dos empezadas
--      después de que entró, sin llenar nada.
--   5. El expulsado puede reclamar una expulsión injusta. El reclamo llega a
--      `reportes` con el retrato del momento, contra quien lo sacó.
--   6. Queda vetado de ese grupo: ni con el código ni desde el catálogo. Quien
--      administra puede levantar el veto.
-- Salir expulsado no toca los puntos ni la tabla del país: el grupo es una
-- vista de lo que cada quien juega en su liga.

do $$ begin
  if to_regprocedure('public.grupo_gente(uuid)') is null then
    raise exception 'Proyecto equivocado: falta grupo_gente (017). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create table if not exists public.grupo_expulsiones (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos on delete cascade,
  usuario_id uuid not null references public.perfiles on delete cascade,
  por_id uuid references public.perfiles on delete set null,
  motivo text not null check (motivo in ('sin_invitacion', 'cuenta_falsa', 'conducta', 'inactivo')),
  retrato jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now(),
  visto_en timestamptz,
  reclamado_en timestamptz,
  levantado_en timestamptz
);
-- Un veto vigente por persona y grupo; el historial se queda.
create unique index if not exists grupo_expulsiones_veto on public.grupo_expulsiones (grupo_id, usuario_id) where levantado_en is null;
create index if not exists grupo_expulsiones_usuario on public.grupo_expulsiones (usuario_id) where visto_en is null;
-- Sin políticas: se lee y se escribe solo por las funciones de abajo.
alter table public.grupo_expulsiones enable row level security;

-- ── Los candados de cada miembro ────────────────────────────────────────────

create or replace function public.grupo_vetado(p_grupo uuid, p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.grupo_expulsiones x where x.grupo_id = p_grupo and x.usuario_id = p_usuario and x.levantado_en is null);
$$;

-- El puesto es el de la tabla del grupo. En la quiniela protege tener puntos y
-- estar entre los tres primeros; en Último en pie, ser oficial, seguir vivo y
-- estar entre los tres primeros con al menos una jornada del grupo ya cerrada
-- (antes de eso todos van empatados con cinco vidas y no hay podio que cuidar).
-- Una jornada «completa» es la que ya no tiene nada por jugar ni en juego; un
-- pospuesto no la deja abierta para siempre.
create or replace function public.grupo_candados(p_grupo uuid)
returns table (usuario_id uuid, puesto integer, protegido boolean, inactivo boolean)
language sql stable security definer set search_path = '' as $$
  with g as (
    select g.id, g.modalidad, t.id as temporada_id, ja.numero as arranca
    from public.grupos g
    left join public.temporadas t on t.liga_id = g.liga_id and t.vigente
    left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo
  ),
  jor as (
    select j.id, j.numero, (select min(p.inicia_en) from public.partidos p where p.jornada_id = j.id) as empieza
    from g join public.jornadas j on j.temporada_id = g.temporada_id
    where case when g.modalidad = 'ultimo_en_pie' then j.tipo = 'regular' and j.numero >= g.arranca else j.cuenta_para_tabla end
      and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus = 'final')
      and not exists (select 1 from public.partidos p where p.jornada_id = j.id and (p.estatus = 'en_curso' or (p.estatus = 'programado' and p.inicia_en > now())))
  ),
  ultimas as (select * from jor order by numero desc limit 2),
  gente as (
    select ge.id, ge.es_ia, ge.unido_en, coalesce(pt.puntos, 0) as puntos, d.desde, coalesce(d.oficial, true) as oficial, v.vidas, v.diferencia
    from g cross join lateral public.grupo_gente(g.id) ge
    left join public.puntajes_temporada pt on g.modalidad = 'quiniela' and pt.usuario_id = ge.id and pt.temporada_id = g.temporada_id
    left join lateral public.uep_desde_en_grupo(g.id, ge.id) d on g.modalidad = 'ultimo_en_pie'
    left join lateral public.uep_vidas_desde(ge.id, g.temporada_id, d.desde) v on g.modalidad = 'ultimo_en_pie'
  ),
  orden as (
    select x.*, rank() over (partition by x.oficial order by coalesce(x.vidas, 0) desc, coalesce(x.diferencia, 0) desc, x.puntos desc)::int as puesto
    from gente x
  )
  select o.id, o.puesto,
    o.puesto <= 3 and case when g.modalidad = 'ultimo_en_pie' then o.oficial and o.vidas > 0 and exists (select 1 from jor) else o.puntos > 0 end,
    (select count(*) from ultimas) = 2
      and not exists (select 1 from ultimas u where u.empieza < o.unido_en)
      and case when g.modalidad = 'ultimo_en_pie' then
            not exists (select 1 from public.uep_elecciones e join ultimas u on u.id = e.jornada_id where e.usuario_id = o.id and not e.anulada)
            -- Quien se quedó sin vidas no elige porque no puede, no porque no quiera; salvo que nunca haya elegido.
            and (o.vidas > 0 or not exists (select 1 from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
                                            where e.usuario_id = o.id and e.temporada_id = g.temporada_id and j.numero >= o.desde and not e.anulada))
          else
            not exists (select 1 from public.predicciones pr join public.partidos p on p.id = pr.partido_id join ultimas u on u.id = p.jornada_id where pr.usuario_id = o.id)
          end
  from orden o cross join g
  where not o.es_ia;
$$;

-- ── Sacar, readmitir, reclamar ──────────────────────────────────────────────

create or replace function public.sacar_de_grupo(p_grupo uuid, p_usuario text, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_grupo public.grupos%rowtype;
  v_el uuid;
  v_c record;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select * into v_grupo from public.grupos where id = p_grupo for update;
  if not found or v_grupo.admin_id <> v_yo then raise exception 'no_admin'; end if;
  if p_motivo is null or p_motivo not in ('sin_invitacion', 'cuenta_falsa', 'conducta', 'inactivo') then raise exception 'motivo_invalido'; end if;

  select pf.id into v_el from public.perfiles pf join public.grupo_miembros m on m.usuario_id = pf.id and m.grupo_id = p_grupo
   where pf.usuario = p_usuario;
  if v_el is null then raise exception 'no_es_miembro'; end if;
  if v_el = v_yo then raise exception 'a_ti_no'; end if;

  select * into v_c from public.grupo_candados(p_grupo) c where c.usuario_id = v_el;
  if v_c.protegido then raise exception 'en_podio'; end if;
  if p_motivo = 'inactivo' and not v_c.inactivo then raise exception 'no_inactivo'; end if;

  insert into public.grupo_expulsiones (grupo_id, usuario_id, por_id, motivo, retrato)
  values (p_grupo, v_el, v_yo, p_motivo, jsonb_build_object(
    'puesto', v_c.puesto, 'inactivo', v_c.inactivo, 'modalidad', v_grupo.modalidad, 'publico', v_grupo.publico,
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = p_grupo),
    'unido_en', (select m.unido_en from public.grupo_miembros m where m.grupo_id = p_grupo and m.usuario_id = v_el)));
  delete from public.grupo_miembros where grupo_id = p_grupo and usuario_id = v_el;
end;
$$;

-- Levantar el veto no regresa a nadie al grupo: le deja volver a entrar.
create or replace function public.readmitir_en_grupo(p_grupo uuid, p_usuario text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.grupos g where g.id = p_grupo and g.admin_id = (select auth.uid())) then raise exception 'no_admin'; end if;
  update public.grupo_expulsiones x set levantado_en = now()
   where x.grupo_id = p_grupo and x.levantado_en is null
     and x.usuario_id = (select pf.id from public.perfiles pf where pf.usuario = p_usuario);
end;
$$;

-- Lo que me toca saber: de dónde me sacaron y por qué, hasta que lo doy por visto.
create or replace function public.mis_expulsiones()
returns table (id bigint, grupo text, por text, motivo text, creado_en timestamptz, reclamado boolean, levantado boolean)
language sql stable security definer set search_path = '' as $$
  select x.id, g.nombre, pf.usuario::text, x.motivo, x.creado_en, x.reclamado_en is not null, x.levantado_en is not null
  from public.grupo_expulsiones x join public.grupos g on g.id = x.grupo_id
  left join public.perfiles pf on pf.id = x.por_id
  where x.usuario_id = (select auth.uid()) and x.visto_en is null
  order by x.creado_en desc;
$$;

create or replace function public.descartar_expulsion(p_id bigint)
returns void language sql security definer set search_path = '' as $$
  update public.grupo_expulsiones set visto_en = now() where id = p_id and usuario_id = (select auth.uid()) and visto_en is null;
$$;

-- Un reclamo por expulsión. Va a `reportes` contra quien sacó, con el retrato de aquel momento.
create or replace function public.reclamar_expulsion(p_id bigint, p_detalle text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_x public.grupo_expulsiones%rowtype;
begin
  select * into v_x from public.grupo_expulsiones where id = p_id and usuario_id = (select auth.uid()) for update;
  if not found then raise exception 'no_encontrada'; end if;
  if v_x.reclamado_en is not null then raise exception 'ya_reclamada'; end if;
  update public.grupo_expulsiones set reclamado_en = now() where id = p_id;
  insert into public.reportes (reportante_id, usuario_id, grupo_id, motivo, detalle, retrato)
  values (v_x.usuario_id, v_x.por_id, v_x.grupo_id, 'expulsion_injusta', nullif(left(trim(coalesce(p_detalle, '')), 500), ''),
          v_x.retrato || jsonb_build_object('expulsion_id', v_x.id, 'motivo', v_x.motivo, 'expulsado_en', v_x.creado_en,
            'reclamos_previos_al_admin', (select count(*) from public.grupo_expulsiones y where y.por_id = v_x.por_id and y.reclamado_en is not null)));
end;
$$;

-- ── El veto en las tres puertas ─────────────────────────────────────────────

create or replace function public.unirse_a_grupo(p_codigo text default null, p_grupo uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_grupo public.grupos%rowtype;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_codigo is not null then
    select * into v_grupo from public.grupos where codigo = upper(trim(p_codigo)) for update;
  else
    select * into v_grupo from public.grupos where id = p_grupo and publico for update;
  end if;
  if not found then raise exception 'grupo_no_encontrado'; end if;
  if public.grupo_vetado(v_grupo.id, v_yo) then raise exception 'vetado'; end if;
  if (select count(*) from public.grupo_miembros where grupo_id = v_grupo.id) >= 100 then raise exception 'grupo_lleno'; end if;

  insert into public.grupo_miembros (grupo_id, usuario_id) values (v_grupo.id, v_yo) on conflict do nothing;
  insert into public.ligas_usuario (usuario_id, liga_id) values (v_yo, v_grupo.liga_id) on conflict do nothing;
  return v_grupo.id;
end;
$$;

create or replace function public.grupo_por_codigo(p_codigo text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'liga_clave', l.clave, 'modalidad', g.modalidad,
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'admin', (select pf.usuario from public.perfiles pf where pf.id = g.admin_id),
    'ya_soy', public.es_miembro(g.id),
    'vetado', public.grupo_vetado(g.id, (select auth.uid())),
    'juego_la_liga', exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())))
  from public.grupos g join public.ligas l on l.id = g.liga_id
  where g.codigo = upper(trim(p_codigo));
$$;

create or replace function public.grupos_publicos()
returns table (id uuid, nombre text, liga text, liga_clave text, modalidad public.modalidad, miembros integer)
language sql stable security definer set search_path = '' as $$
  select g.id, g.nombre, l.nombre, l.clave, g.modalidad, x.n
  from public.grupos g join public.ligas l on l.id = g.liga_id and l.activa
  cross join lateral (select count(*)::int as n from public.grupo_miembros m where m.grupo_id = g.id) x
  where g.publico and x.n < 100 and not public.es_miembro(g.id)
    and not public.grupo_vetado(g.id, (select auth.uid()))
    -- Un Último en pie público solo se ofrece mientras no cierra su jornada de arranque.
    and (g.modalidad <> 'ultimo_en_pie' or exists (select 1 from public.partidos p where p.jornada_id = g.arranca_jornada_id and p.estatus = 'programado' and p.inicia_en > now()))
  order by exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())) desc, x.n desc, g.creado_en
  limit 50;
$$;

-- ── Dentro del grupo: los candados para quien administra y los movimientos para todos ──

create or replace function public.grupo_abierto(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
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
$$;

revoke execute on function public.grupo_vetado, public.grupo_candados, public.sacar_de_grupo, public.readmitir_en_grupo, public.mis_expulsiones,
  public.descartar_expulsion, public.reclamar_expulsion, public.unirse_a_grupo, public.grupo_por_codigo, public.grupos_publicos, public.grupo_abierto
  from public, anon, authenticated;
grant execute on function public.sacar_de_grupo, public.readmitir_en_grupo, public.mis_expulsiones, public.descartar_expulsion, public.reclamar_expulsion,
  public.unirse_a_grupo, public.grupo_por_codigo, public.grupos_publicos, public.grupo_abierto to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('grupo_vetado', 'grupo_candados', 'sacar_de_grupo', 'readmitir_en_grupo', 'mis_expulsiones', 'descartar_expulsion', 'reclamar_expulsion', 'unirse_a_grupo', 'grupo_abierto')
order by 1;
