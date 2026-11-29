-- 017 · Grupos
-- Decidido por Braulio el 29 de noviembre de 2026 (docs/etapa-4/09-grupos.html):
--   · Un grupo es de UNA liga y UN juego, y no cambian después de crearlo.
--   · Lo que llenas en tu liga vale para el país y para todos tus grupos; quien
--     entra tarde a un grupo de quiniela llega con su historial.
--   · Un grupo de Último en pie ARRANCA en la jornada que elija quien lo crea.
--     La elección sigue siendo una por jornada; lo que es del grupo son las
--     VIDAS, contadas desde su arranque. Quien entra con el grupo empezado
--     juega como espectador (lista aparte), con vidas desde que entró.
--   · Pronos (la cuenta de IA) está en todos los grupos; quien administra lo
--     puede quitar del suyo.
--   · El pozo, la imagen y sacar a un miembro quedan para después.
-- Las ediciones se hacen por RPC: las dos políticas de UPDATE dejaban cambiar
-- la liga del grupo o la fecha de ingreso de uno mismo escribiendo a la tabla.

do $$ begin
  if to_regprocedure('public.uep_edicion_actual(integer)') is null then
    raise exception 'Proyecto equivocado: falta uep_edicion_actual (015). Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.grupos add column if not exists arranca_jornada_id integer references public.jornadas;
alter table public.grupos add column if not exists con_ia boolean not null default true;
drop policy if exists edita_quien_administra on public.grupos;
drop policy if exists marca_su_favorito on public.grupo_miembros;

-- ── Piezas ──────────────────────────────────────────────────────────────────

-- ¿Puedo ver este grupo? Los públicos, cualquiera con sesión; los privados, sus miembros.
create or replace function public.grupo_visible(p_grupo uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.grupos g where g.id = p_grupo and (g.publico or public.es_miembro(g.id)));
$$;

-- Quién cuenta en la tabla de un grupo: sus miembros y, si no lo quitaron, la cuenta de IA.
create or replace function public.grupo_gente(p_grupo uuid)
returns table (id uuid, usuario text, es_ia boolean, semilla bigint, unido_en timestamptz, es_admin boolean)
language sql stable security definer set search_path = '' as $$
  select pf.id, pf.usuario::text, pf.es_ia, b.semilla, m.unido_en, pf.id = g.admin_id
  from public.grupos g
  join public.perfiles pf on pf.es_ia and g.con_ia
    or exists (select 1 from public.grupo_miembros x where x.grupo_id = g.id and x.usuario_id = pf.id)
  left join public.grupo_miembros m on m.grupo_id = g.id and m.usuario_id = pf.id
  left join public.blobatares b on b.usuario_id = pf.id
  where g.id = p_grupo;
$$;

-- Vidas de Último en pie contadas desde una jornada: 5, menos los fallos y las
-- jornadas cerradas sin elección de ahí en adelante.
create or replace function public.uep_vidas_desde(p_usuario uuid, p_temporada integer, p_desde smallint)
returns table (vidas integer, diferencia integer)
language sql stable security definer set search_path = '' as $$
  select greatest(0, 5 - x.fallos - x.sin)::int, x.dif::int from (
    select
      (select count(*) from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
        where e.usuario_id = p_usuario and e.temporada_id = p_temporada and j.numero >= p_desde and e.resultado = 'fallo' and not e.anulada) as fallos,
      (select count(*) from public.jornadas j
        where j.temporada_id = p_temporada and j.tipo = 'regular' and j.numero >= p_desde
          and exists (select 1 from public.partidos p where p.jornada_id = j.id)
          and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en > now() and p.estatus <> 'cancelado')
          and not exists (select 1 from public.uep_elecciones e where e.usuario_id = p_usuario and e.jornada_id = j.id and not e.anulada)) as sin,
      (select coalesce(sum(case when e.equipo_id = p.local_id then p.goles_local - p.goles_visitante else p.goles_visitante - p.goles_local end), 0)
        from public.uep_elecciones e join public.partidos p on p.id = e.partido_id join public.jornadas j on j.id = e.jornada_id
        where e.usuario_id = p_usuario and e.temporada_id = p_temporada and j.numero >= p_desde and e.resultado is not null and not e.anulada) as dif
  ) x;
$$;

-- Desde qué jornada cuenta alguien en un grupo de Último en pie, y si es oficial.
-- Oficial: ya estaba cuando cerró la jornada de arranque (empezó su último partido).
-- Espectador: cuenta desde la primera jornada que no había cerrado al entrar.
create or replace function public.uep_desde_en_grupo(p_grupo uuid, p_usuario uuid)
returns table (desde smallint, oficial boolean)
language sql stable security definer set search_path = '' as $$
  with g as (
    select g.id, ja.numero as arranca, ja.temporada_id,
           (select max(p.inicia_en) from public.partidos p where p.jornada_id = ja.id) as cierre
    from public.grupos g join public.jornadas ja on ja.id = g.arranca_jornada_id where g.id = p_grupo
  ),
  m as (select x.unido_en from public.grupo_miembros x where x.grupo_id = p_grupo and x.usuario_id = p_usuario)
  select case when (select unido_en from m) is null or (select unido_en from m) <= g.cierre then g.arranca
              else coalesce((select min(j.numero) from public.jornadas j
                             where j.temporada_id = g.temporada_id and j.tipo = 'regular' and j.numero >= g.arranca
                               and (select max(p.inicia_en) from public.partidos p where p.jornada_id = j.id) > (select unido_en from m)), g.arranca) end::smallint,
         (select unido_en from m) is null or (select unido_en from m) <= g.cierre
  from g;
$$;

-- ¿Sigo vivo en algún grupo de Último en pie de esta temporada? Y desde qué jornada cuentan mis equipos usados.
create or replace function public.uep_vivo_en_grupo(p_usuario uuid, p_temporada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.grupo_miembros m
    join public.grupos g on g.id = m.grupo_id and g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is not null
    join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada
    cross join lateral public.uep_desde_en_grupo(g.id, p_usuario) d
    cross join lateral public.uep_vidas_desde(p_usuario, p_temporada, d.desde) v
    where m.usuario_id = p_usuario and v.vidas > 0);
$$;

create or replace function public.uep_desde_grupos(p_usuario uuid, p_temporada integer)
returns smallint language sql stable security definer set search_path = '' as $$
  select min(d.desde) from public.grupo_miembros m
  join public.grupos g on g.id = m.grupo_id and g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is not null
  join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada
  cross join lateral public.uep_desde_en_grupo(g.id, p_usuario) d
  cross join lateral public.uep_vidas_desde(p_usuario, p_temporada, d.desde) v
  where m.usuario_id = p_usuario and v.vidas > 0;
$$;

-- ── Crear, editar, favorito ─────────────────────────────────────────────────

drop function if exists public.crear_grupo(text, smallint, public.modalidad, boolean);
create or replace function public.crear_grupo(p_nombre text, p_liga text, p_modalidad public.modalidad, p_publico boolean, p_arranca integer default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_liga smallint;
  v_id uuid; v_codigo text;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) not between 3 and 40 then raise exception 'nombre_invalido'; end if;
  select id into v_liga from public.ligas where clave = p_liga and activa and p_modalidad = any (modalidades);
  if not found then raise exception 'modalidad_no_disponible'; end if;
  if p_modalidad = 'ultimo_en_pie' then
    -- Arranca en una jornada regular de la temporada vigente que todavía no cierra.
    if not exists (
      select 1 from public.jornadas j join public.temporadas t on t.id = j.temporada_id and t.vigente and t.liga_id = v_liga
      where j.id = p_arranca and j.tipo = 'regular'
        and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus = 'programado' and p.inicia_en > now())
    ) then raise exception 'arranque_invalido'; end if;
  else
    p_arranca := null;
  end if;
  insert into public.grupos (nombre, liga_id, modalidad, publico, admin_id, arranca_jornada_id)
  values (trim(p_nombre), v_liga, p_modalidad, p_publico, v_yo, p_arranca) returning id, codigo into v_id, v_codigo;
  insert into public.grupo_miembros (grupo_id, usuario_id) values (v_id, v_yo);
  insert into public.ligas_usuario (usuario_id, liga_id) values (v_yo, v_liga) on conflict do nothing;
  return jsonb_build_object('id', v_id, 'codigo', v_codigo);
end;
$$;

-- Las jornadas en las que puede arrancar un grupo de Último en pie: las cuatro
-- próximas jornadas regulares que todavía no empiezan.
create or replace function public.jornadas_para_arrancar(p_liga text)
returns table (id integer, numero smallint, nombre text, empieza timestamptz)
language sql stable security definer set search_path = '' as $$
  select j.id, j.numero, j.nombre, x.empieza
  from public.jornadas j
  join public.temporadas t on t.id = j.temporada_id and t.vigente
  join public.ligas l on l.id = t.liga_id and l.clave = p_liga and 'ultimo_en_pie' = any (l.modalidades)
  cross join lateral (select min(p.inicia_en) as empieza from public.partidos p where p.jornada_id = j.id) x
  where j.tipo = 'regular' and x.empieza > now()
  order by j.numero limit 4;
$$;
revoke execute on function public.jornadas_para_arrancar from public, anon, authenticated;
grant execute on function public.jornadas_para_arrancar to authenticated;

-- Lo que quien administra puede cambiar: el nombre, quién entra y si Pronos está. La liga y el juego, no.
create or replace function public.editar_grupo(p_grupo uuid, p_nombre text default null, p_publico boolean default null, p_con_ia boolean default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_nombre is not null and char_length(trim(p_nombre)) not between 3 and 40 then raise exception 'nombre_invalido'; end if;
  update public.grupos set nombre = coalesce(trim(p_nombre), nombre), publico = coalesce(p_publico, publico), con_ia = coalesce(p_con_ia, con_ia)
  where id = p_grupo and admin_id = (select auth.uid());
  if not found then raise exception 'no_administras'; end if;
end;
$$;

create or replace function public.marcar_favorito(p_grupo uuid, p_favorito boolean)
returns void language sql security definer set search_path = '' as $$
  update public.grupo_miembros set favorito = p_favorito where grupo_id = p_grupo and usuario_id = (select auth.uid());
$$;

-- Lo que se ve de un grupo antes de entrar con su código.
create or replace function public.grupo_por_codigo(p_codigo text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'liga_clave', l.clave, 'modalidad', g.modalidad,
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'admin', (select pf.usuario from public.perfiles pf where pf.id = g.admin_id),
    'ya_soy', public.es_miembro(g.id),
    'juego_la_liga', exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())))
  from public.grupos g join public.ligas l on l.id = g.liga_id
  where g.codigo = upper(trim(p_codigo));
$$;

-- ── La pestaña: mis grupos y los públicos de mis ligas ──────────────────────

create or replace function public.mis_grupos()
returns table (id uuid, nombre text, liga_clave text, liga text, deporte text, modalidad public.modalidad, publico boolean, favorito boolean, soy_admin boolean,
               miembros integer, puesto integer, puntos integer, vidas integer, oficial boolean, lider text, pendientes integer)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  mios as (
    select g.*, m.favorito, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte, t.id as temporada_id
    from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id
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
         end
  from mios mi left join orden o on o.grupo_id = mi.id and o.usuario_id = (select id from yo)
  order by mi.favorito desc, mi.creado_en;
$$;

create or replace function public.grupos_publicos()
returns table (id uuid, nombre text, liga text, liga_clave text, modalidad public.modalidad, miembros integer)
language sql stable security definer set search_path = '' as $$
  select g.id, g.nombre, l.nombre, l.clave, g.modalidad, x.n
  from public.grupos g join public.ligas l on l.id = g.liga_id and l.activa
  cross join lateral (select count(*)::int as n from public.grupo_miembros m where m.grupo_id = g.id) x
  where g.publico and x.n < 100 and not public.es_miembro(g.id)
    -- Un Último en pie público solo se ofrece mientras no cierra su jornada de arranque.
    and (g.modalidad <> 'ultimo_en_pie' or exists (select 1 from public.partidos p where p.jornada_id = g.arranca_jornada_id and p.estatus = 'programado' and p.inicia_en > now()))
  order by exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())) desc, x.n desc, g.creado_en
  limit 50;
$$;

-- ── Dentro de un grupo ──────────────────────────────────────────────────────

create or replace function public.grupo_abierto(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.*, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte, t.id as temporada_id
    from public.grupos g join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    where g.id = p_grupo and public.grupo_visible(g.id)
  )
  select jsonb_build_object(
    'id', g.id, 'nombre', g.nombre, 'liga', g.liga_nombre, 'liga_clave', g.liga_clave, 'deporte', g.deporte, 'modalidad', g.modalidad,
    'publico', g.publico, 'con_ia', g.con_ia,
    'soy_miembro', public.es_miembro(g.id), 'soy_admin', g.admin_id = (select auth.uid()),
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
    'miembros', coalesce((select jsonb_agg(jsonb_build_object('usuario', ge.usuario, 'es_ia', ge.es_ia, 'semilla', ge.semilla, 'es_admin', ge.es_admin, 'soy_yo', ge.id = (select auth.uid()))
                                           order by ge.es_admin desc, ge.es_ia, ge.unido_en) from public.grupo_gente(g.id) ge), '[]'::jsonb)
  ) from g;
$$;

-- La tabla de la quiniela del grupo: una columna por jornada ya empezada y el total.
create or replace function public.grupo_tabla(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.id, t.id as temporada_id from public.grupos g left join public.temporadas t on t.liga_id = g.liga_id and t.vigente
    where g.id = p_grupo and public.grupo_visible(g.id)
  ),
  jor as (
    select j.id, j.numero, j.nombre,
           not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus in ('programado', 'en_curso', 'pospuesto')) as terminada
    from public.jornadas j
    where j.temporada_id = (select temporada_id from g) and j.cuenta_para_tabla
      and exists (select 1 from public.partidos p where p.jornada_id = j.id and (p.estatus <> 'programado' or p.inicia_en <= now()))
  ),
  filas as (
    select ge.id, ge.usuario, ge.es_ia, ge.semilla, coalesce(pt.puntos, 0) as total, coalesce(pt.exactos, 0) as exactos,
           coalesce((select jsonb_object_agg(pj.jornada_id::text, jsonb_build_array(pj.puntos, pj.exactos))
                     from public.puntajes_jornada pj where pj.usuario_id = ge.id and pj.jornada_id in (select id from jor)), '{}'::jsonb) as por_jornada
    from g cross join lateral public.grupo_gente(g.id) ge
    left join public.puntajes_temporada pt on pt.usuario_id = ge.id and pt.temporada_id = g.temporada_id
  )
  select case when exists (select 1 from g) then jsonb_build_object(
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'numero', numero, 'nombre', nombre, 'terminada', terminada) order by numero) from jor), '[]'::jsonb),
    'filas', coalesce((select jsonb_agg(jsonb_build_object('usuario', f.usuario, 'es_ia', f.es_ia, 'semilla', f.semilla, 'soy_yo', f.id = (select auth.uid()),
                                        'total', f.total, 'exactos', f.exactos, 'por_jornada', f.por_jornada)
                                        order by f.total desc, f.exactos desc, f.usuario) from filas f), '[]'::jsonb)
  ) end;
$$;

-- La jornada de un grupo de quiniela: los partidos y, de los que ya empezaron, lo que puso cada quien.
create or replace function public.grupo_jornada(p_grupo uuid, p_jornada integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.id from public.grupos g join public.temporadas t on t.liga_id = g.liga_id
    join public.jornadas j on j.temporada_id = t.id and j.id = p_jornada
    where g.id = p_grupo and public.grupo_visible(g.id)
  ),
  gente as (select ge.* from g cross join lateral public.grupo_gente(g.id) ge),
  par as (
    select p.*, el.abreviatura la, el.color_primario l1, el.color_secundario l2, el.patron lp, ev.abreviatura va, ev.color_primario v1, ev.color_secundario v2, ev.patron vp,
           (p.estatus <> 'programado' or p.inicia_en <= now()) as empezo
    from public.partidos p join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    where p.jornada_id = p_jornada and exists (select 1 from g)
  )
  select case when exists (select 1 from g) then jsonb_build_object(
    'miembros', (select count(*) from gente),
    'partidos', coalesce((select jsonb_agg(jsonb_build_object(
        'partido_id', par.id, 'inicia_en', par.inicia_en, 'estatus', par.estatus, 'goles_local', par.goles_local, 'goles_visitante', par.goles_visitante, 'minuto', par.minuto,
        'penales', case when par.ganador_penales_id = par.local_id then 'local' when par.ganador_penales_id = par.visitante_id then 'visitante' end,
        'local', par.la, 'local_color1', par.l1, 'local_color2', par.l2, 'local_patron', par.lp,
        'visitante', par.va, 'visitante_color1', par.v1, 'visitante_color2', par.v2, 'visitante_patron', par.vp,
        'empezo', par.empezo,
        'llenaron', (select count(*) from public.predicciones pr join gente ge on ge.id = pr.usuario_id where pr.partido_id = par.id),
        -- Lo ajeno, solo desde que empieza el partido.
        'marcadores', case when par.empezo then coalesce((select jsonb_agg(jsonb_build_object('usuario', ge.usuario, 'es_ia', ge.es_ia, 'semilla', ge.semilla, 'soy_yo', ge.id = (select auth.uid()),
                             'local', pr.local, 'visitante', pr.visitante, 'puntos', pp.total) order by pp.total desc nulls last, ge.usuario)
                           from gente ge join public.predicciones pr on pr.usuario_id = ge.id and pr.partido_id = par.id
                           left join public.puntajes_partido pp on pp.usuario_id = ge.id and pp.partido_id = par.id), '[]'::jsonb) end
      ) order by par.inicia_en, par.id) from par), '[]'::jsonb)
  ) end;
$$;

-- Último en pie de grupo: vidas desde el arranque y la elección de una jornada.
create or replace function public.grupo_uep(p_grupo uuid, p_jornada integer default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.id, ja.temporada_id, -- Antes de que arranque el grupo, su jornada es la de arranque, no la que se juega hoy.
           coalesce(p_jornada, (select j.id from public.jornadas j where j.id = public.uep_jornada(ja.temporada_id) and j.numero >= ja.numero), g.arranca_jornada_id) as jornada_id
    from public.grupos g join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo and g.modalidad = 'ultimo_en_pie' and public.grupo_visible(g.id)
  ),
  filas as (
    select ge.id, ge.usuario, ge.es_ia, ge.semilla, d.oficial, d.desde, v.vidas, v.diferencia,
           el.id as eleccion_id, p.inicia_en, p.estatus, el.anulada,
           (ge.id = (select auth.uid()) or p.inicia_en <= now()) as vis,
           eq.abreviatura, eq.color_primario, eq.color_secundario, eq.patron,
           case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end as mios,
           case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end as suyos, p.minuto
    from g cross join lateral public.grupo_gente(g.id) ge
    cross join lateral public.uep_desde_en_grupo(g.id, ge.id) d
    cross join lateral public.uep_vidas_desde(ge.id, g.temporada_id, d.desde) v
    left join public.uep_elecciones el on el.usuario_id = ge.id and el.jornada_id = g.jornada_id and not el.anulada
    left join public.partidos p on p.id = el.partido_id
    left join public.equipos eq on eq.id = el.equipo_id
  ),
  orden as (select f.*, rank() over (partition by f.oficial order by f.vidas desc, f.diferencia desc)::int as puesto from filas f)
  select case when exists (select 1 from g) then jsonb_build_object(
    'jornada_id', (select jornada_id from g),
    'filas', coalesce((select jsonb_agg(jsonb_build_object(
        'puesto', o.puesto, 'usuario', o.usuario, 'es_ia', o.es_ia, 'semilla', o.semilla, 'soy_yo', o.id = (select auth.uid()), 'oficial', o.oficial,
        'vidas', o.vidas, 'compradas', 0, 'eligio', o.eleccion_id is not null, 'juega_en', o.inicia_en,
        'equipo', case when o.vis then o.abreviatura end, 'equipo_c1', case when o.vis then o.color_primario end,
        'equipo_c2', case when o.vis then o.color_secundario end, 'equipo_patron', case when o.vis then o.patron end,
        'estatus', case when o.vis then o.estatus end, 'mios', case when o.vis then o.mios end, 'suyos', case when o.vis then o.suyos end,
        'minuto', case when o.vis then o.minuto end) order by o.oficial desc, o.puesto, o.usuario) from orden o), '[]'::jsonb)
  ) end;
$$;

-- ── Elegir y «lo mío»: seguir vivo en un grupo cuenta ───────────────────────
-- Quien cayó en el país pero sigue vivo en un grupo todavía elige; y un equipo
-- usado desde que arrancó cualquiera de sus grupos vivos no se repite.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.elegir_ultimo_en_pie(bigint,integer)'::regprocedure);
  if position('uep_vivo_en_grupo' in d) = 0 then
    d := replace(d, 'if v_estado.vidas = 0 then raise exception ''eliminado''; end if;',
      'if v_estado.vidas = 0 and not public.uep_vivo_en_grupo(v_yo, v_temporada) then raise exception ''eliminado''; end if;');
    d := replace(d, '  ) then raise exception ''equipo_repetido''; end if;',
      '  ) or exists (
    select 1 from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
    where e.usuario_id = v_yo and e.temporada_id = v_temporada and e.equipo_id = p_equipo and not e.anulada
      and e.jornada_id <> v_partido.jornada_id and j.numero >= public.uep_desde_grupos(v_yo, v_temporada)
  ) then raise exception ''equipo_repetido''; end if;');
    execute d;
  end if;
  d := pg_get_functiondef('public.uep_liga(text)'::regprocedure);
  if position('fuera_pais' in d) = 0 then
    d := replace(d, '''fuera'', v_hay_estado and v_estado.vidas = 0,',
      '''fuera'', v_hay_estado and v_estado.vidas = 0 and not public.uep_vivo_en_grupo(v_yo, v_temporada), ''fuera_pais'', v_hay_estado and v_estado.vidas = 0,');
    execute d;
  end if;
end $$;

revoke execute on function public.grupo_visible, public.grupo_gente, public.uep_vidas_desde, public.uep_desde_en_grupo, public.uep_vivo_en_grupo, public.uep_desde_grupos,
  public.crear_grupo, public.editar_grupo, public.marcar_favorito, public.grupo_por_codigo, public.mis_grupos, public.grupos_publicos,
  public.grupo_abierto, public.grupo_tabla, public.grupo_jornada, public.grupo_uep from public, anon, authenticated;
grant execute on function public.crear_grupo, public.editar_grupo, public.marcar_favorito, public.grupo_por_codigo, public.mis_grupos, public.grupos_publicos,
  public.grupo_abierto, public.grupo_tabla, public.grupo_jornada, public.grupo_uep to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'grupo%' or p.proname in ('mis_grupos', 'crear_grupo', 'editar_grupo', 'marcar_favorito') order by 1;
