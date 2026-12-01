-- 029 · Amigos
-- Decidido por Braulio el 1 de diciembre de 2026 (docs/etapa-4/28-amigos.html):
--   · Viven en Yo › Amigos: solicitudes arriba, cada amigo con su cara a cara.
--   · Se agrega por usuario exacto o desde la ficha. La amistad es mutua.
--   · Topes: 200 amigos, 20 solicitudes sin contestar, 10 solicitudes al día.
--   · Una solicitud sin contestar caduca a los 30 días. Rechazar no avisa.
--   · Un amigo ve tus marcadores desde el cierre y tu equipo de Último en pie
--     desde que empieza su partido.
--   · Invitar a un amigo a un grupo: él acepta o rechaza, con las reglas del código.
--   · Sugerencias: hasta cinco, de grupos privados que se comparten.
-- Bloquear rompe la amistad; a quien te bloqueó no lo encuentras.

do $$ begin
  if to_regclass('public.amistades') is null or to_regprocedure('public.bloquear(text)') is null or to_regprocedure('public.jornada_cerrada(integer)') is null then
    raise exception 'Proyecto equivocado: faltan amistades (002), bloquear (028) o jornada_cerrada (020). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create index if not exists amistades_solicitante on public.amistades (solicitante_id, creado_en desc);

-- 'amigos', 'enviada' (yo la pedí), 'recibida' (me la pidieron) o 'ninguna'.
-- Una pendiente de más de 30 días ya no cuenta.
create or replace function public.amistad_estado(p_yo uuid, p_otro uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when a.estatus = 'aceptada' then 'amigos' when a.solicitante_id = p_yo then 'enviada' else 'recibida' end
    from public.amistades a
    where ((a.solicitante_id = p_yo and a.receptor_id = p_otro) or (a.solicitante_id = p_otro and a.receptor_id = p_yo))
      and (a.estatus = 'aceptada' or a.creado_en > now() - interval '30 days')
    order by a.estatus = 'aceptada' desc limit 1), 'ninguna');
$$;

create or replace function public.hay_bloqueo(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bloqueos b where (b.bloqueador_id = p_a and b.bloqueado_id = p_b) or (b.bloqueador_id = p_b and b.bloqueado_id = p_a));
$$;

create or replace function public.amigos_de(p_usuario uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.amistades a where a.estatus = 'aceptada' and p_usuario in (a.solicitante_id, a.receptor_id);
$$;

-- A quién se le puede pedir amistad. Que no exista, que sea Pronos o que haya un
-- bloqueo de por medio contestan LO MISMO: no se delata quién bloqueó a quién.
create or replace function public.persona_buscable(p_usuario text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v uuid;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select id into v from public.perfiles where lower(usuario) = lower(trim(coalesce(p_usuario, ''))) and not es_ia;
  if v = v_yo then raise exception 'eres_tu'; end if;
  if v is null or public.hay_bloqueo(v_yo, v) then raise exception 'no_encontrado'; end if;
  return v;
end;
$$;

-- El usuario tal como está escrito, o nada.
create or replace function public.buscar_persona(p_usuario text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  return (select usuario::text from public.perfiles where id = public.persona_buscable(p_usuario));
exception when others then
  if sqlerrm = 'eres_tu' then raise exception 'eres_tu'; end if;
  return null;
end;
$$;

-- Pedir. Si esa persona ya me la había pedido, queda aceptada. Devuelve 'enviada' o 'amigos'.
create or replace function public.pedir_amistad(p_usuario text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v uuid := public.persona_buscable(p_usuario); v_estado text;
begin
  -- Uno a la vez por persona: dos toques seguidos no saltan los topes.
  perform pg_advisory_xact_lock(hashtext('amistad:' || v_yo::text));
  v_estado := public.amistad_estado(v_yo, v);
  if v_estado = 'amigos' then raise exception 'ya_son_amigos'; end if;
  if v_estado = 'enviada' then raise exception 'ya_enviada'; end if;
  if public.amigos_de(v_yo) >= 200 then raise exception 'tope_amigos'; end if;
  if v_estado = 'recibida' then
    if public.amigos_de(v) >= 200 then raise exception 'tope_amigos_suyo'; end if;
    update public.amistades set estatus = 'aceptada', creado_en = now() where solicitante_id = v and receptor_id = v_yo;
    return 'amigos';
  end if;
  -- Lo caducado entre los dos se va antes de volver a pedir.
  delete from public.amistades where estatus = 'pendiente' and ((solicitante_id = v_yo and receptor_id = v) or (solicitante_id = v and receptor_id = v_yo));
  if (select count(*) from public.amistades where solicitante_id = v_yo and estatus = 'pendiente' and creado_en > now() - interval '30 days') >= 20 then raise exception 'tope_pendientes'; end if;
  if (select count(*) from public.amistades where solicitante_id = v_yo
      and (creado_en at time zone 'America/Mexico_City')::date = (now() at time zone 'America/Mexico_City')::date) >= 10 then raise exception 'tope_diario'; end if;
  insert into public.amistades (solicitante_id, receptor_id) values (v_yo, v);
  return 'enviada';
end;
$$;

-- Aceptar o rechazar la que me mandaron. Rechazar la borra: no se avisa.
create or replace function public.responder_amistad(p_usuario text, p_aceptar boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v uuid;
begin
  select id into v from public.perfiles where lower(usuario) = lower(trim(coalesce(p_usuario, '')));
  if v is null or public.amistad_estado(v_yo, v) <> 'recibida' then raise exception 'sin_solicitud'; end if;
  if not p_aceptar then delete from public.amistades where solicitante_id = v and receptor_id = v_yo and estatus = 'pendiente'; return; end if;
  if public.amigos_de(v_yo) >= 200 then raise exception 'tope_amigos'; end if;
  if public.amigos_de(v) >= 200 then raise exception 'tope_amigos_suyo'; end if;
  update public.amistades set estatus = 'aceptada', creado_en = now() where solicitante_id = v and receptor_id = v_yo;
end;
$$;

-- Cancelar la que mandé o dejar de ser amigos: en los dos casos la fila se va.
create or replace function public.quitar_amistad(p_usuario text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v uuid;
begin
  select id into v from public.perfiles where lower(usuario) = lower(trim(coalesce(p_usuario, '')));
  delete from public.amistades a
  where (a.solicitante_id = v_yo and a.receptor_id = v) or (a.solicitante_id = v and a.receptor_id = v_yo and a.estatus = 'aceptada');
  delete from public.grupo_invitaciones i where (i.de_id = v_yo and i.para_id = v) or (i.de_id = v and i.para_id = v_yo);
end;
$$;

-- ── Invitar a un amigo a un grupo ───────────────────────────────────────────
create table if not exists public.grupo_invitaciones (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos on delete cascade,
  de_id uuid not null references public.perfiles on delete cascade,
  para_id uuid not null references public.perfiles on delete cascade,
  creado_en timestamptz not null default now(),
  unique (grupo_id, para_id)
);
alter table public.grupo_invitaciones enable row level security;
create index if not exists grupo_invitaciones_para on public.grupo_invitaciones (para_id);

create or replace function public.invitar_a_grupo(p_grupo uuid, p_usuario text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v uuid;
begin
  if not public.es_miembro(p_grupo) or exists (select 1 from public.grupos where id = p_grupo and archivado_en is not null) then raise exception 'grupo_no_encontrado'; end if;
  select id into v from public.perfiles where lower(usuario) = lower(trim(coalesce(p_usuario, '')));
  if v is null or public.amistad_estado(v_yo, v) <> 'amigos' then raise exception 'no_son_amigos'; end if;
  if exists (select 1 from public.grupo_miembros where grupo_id = p_grupo and usuario_id = v) then raise exception 'ya_es_miembro'; end if;
  if public.grupo_vetado(p_grupo, v) then raise exception 'vetado'; end if;
  if (select count(*) from public.grupo_miembros where grupo_id = p_grupo) >= 100 then raise exception 'grupo_lleno'; end if;
  delete from public.grupo_invitaciones where grupo_id = p_grupo and para_id = v and creado_en <= now() - interval '30 days';
  insert into public.grupo_invitaciones (grupo_id, de_id, para_id) values (p_grupo, v_yo, v) on conflict do nothing;
  if not found then raise exception 'ya_invitado'; end if;
end;
$$;

create or replace function public.mis_invitaciones()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'grupo_id', g.id, 'grupo', g.nombre, 'liga', l.nombre, 'modalidad', g.modalidad, 'de', p.usuario, 'fecha', i.creado_en,
      'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id)) order by i.creado_en desc), '[]'::jsonb)
  from public.grupo_invitaciones i join public.grupos g on g.id = i.grupo_id and g.archivado_en is null
  join public.ligas l on l.id = g.liga_id join public.perfiles p on p.id = i.de_id
  where i.para_id = (select auth.uid()) and i.creado_en > now() - interval '30 days'
    and not exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = i.para_id);
$$;

-- Aceptar es entrar con el código: valen el veto, el cupo y lo demás de `unirse_a_grupo`.
create or replace function public.responder_invitacion(p_id bigint, p_aceptar boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_grupo uuid; v_codigo text;
begin
  select g.id, g.codigo into v_grupo, v_codigo from public.grupo_invitaciones i join public.grupos g on g.id = i.grupo_id where i.id = p_id and i.para_id = v_yo;
  if v_grupo is null then raise exception 'sin_invitacion'; end if;
  if p_aceptar then perform public.unirse_a_grupo(v_codigo, null); end if;
  delete from public.grupo_invitaciones where id = p_id;
  return case when p_aceptar then v_grupo end;
end;
$$;

-- Mis amigos frente a un grupo mío: quién ya está, a quién ya invité.
create or replace function public.amigos_para_invitar(p_grupo uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if not public.es_miembro(p_grupo) then raise exception 'grupo_no_encontrado'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'semilla', b.semilla,
      'miembro', exists (select 1 from public.grupo_miembros m where m.grupo_id = p_grupo and m.usuario_id = p.id),
      'invitado', exists (select 1 from public.grupo_invitaciones i where i.grupo_id = p_grupo and i.para_id = p.id and i.creado_en > now() - interval '30 days'),
      'vetado', public.grupo_vetado(p_grupo, p.id)) order by p.usuario)
    from public.amistades a join public.perfiles p on p.id = case when a.solicitante_id = v_yo then a.receptor_id else a.solicitante_id end
    left join public.blobatares b on b.usuario_id = p.id
    where a.estatus = 'aceptada' and v_yo in (a.solicitante_id, a.receptor_id)), '[]'::jsonb);
end;
$$;

-- ── La lista ────────────────────────────────────────────────────────────────

-- El cara a cara de una temporada: jornadas cerradas que jugaron LOS DOS.
create or replace function public.cara_a_cara_de(p_yo uuid, p_otro uuid, p_temporada integer)
returns table (jornada_id integer, numero smallint, nombre text, mios integer, suyos integer)
language sql stable security definer set search_path = '' as $$
  select j.id, j.numero, j.nombre, a.puntos, b.puntos
  from public.jornadas j
  join public.puntajes_jornada a on a.jornada_id = j.id and a.usuario_id = p_yo
  join public.puntajes_jornada b on b.jornada_id = j.id and b.usuario_id = p_otro
  where j.temporada_id = p_temporada and j.cuenta_para_tabla and public.jornada_cerrada(j.id);
$$;

-- Todo lo de Yo › Amigos en una llamada. La liga es la elegida; si no juego esa, la primera mía.
create or replace function public.mis_amigos(p_liga text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  mias as (select l.id, l.clave, l.nombre, l.orden from public.ligas_usuario lu join public.ligas l on l.id = lu.liga_id and l.activa where lu.usuario_id = (select id from yo)),
  liga as (select m.id, m.clave, m.nombre, (select t.id from public.temporadas t where t.liga_id = m.id and t.vigente) as temporada
           from mias m order by (m.clave = p_liga) desc, m.orden limit 1),
  amigos as (
    select case when a.solicitante_id = (select id from yo) then a.receptor_id else a.solicitante_id end as id, a.creado_en as desde
    from public.amistades a where a.estatus = 'aceptada' and (select id from yo) in (a.solicitante_id, a.receptor_id)
  )
  select jsonb_build_object(
    'liga', (select clave from liga), 'liga_nombre', (select nombre from liga),
    'ligas', coalesce((select jsonb_agg(jsonb_build_object('clave', m.clave, 'nombre', m.nombre) order by m.orden) from mias m), '[]'::jsonb),
    'mis_puntos', coalesce((select pt.puntos from public.puntajes_temporada pt where pt.usuario_id = (select id from yo) and pt.temporada_id = (select temporada from liga)), 0),
    'amigos', coalesce((select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'semilla', b.semilla, 'desde', am.desde,
          'juega', exists (select 1 from public.ligas_usuario lu where lu.usuario_id = p.id and lu.liga_id = (select id from liga)),
          'puntos', coalesce(pt.puntos, 0), 'exactos', coalesce(pt.exactos, 0),
          'ganadas', c.g, 'empatadas', c.e, 'perdidas', c.p) order by coalesce(pt.puntos, 0) desc, p.usuario)
        from amigos am join public.perfiles p on p.id = am.id left join public.blobatares b on b.usuario_id = p.id
        left join public.puntajes_temporada pt on pt.usuario_id = p.id and pt.temporada_id = (select temporada from liga)
        cross join lateral (select count(*) filter (where x.mios > x.suyos)::int as g, count(*) filter (where x.mios = x.suyos)::int as e, count(*) filter (where x.mios < x.suyos)::int as p
                            from public.cara_a_cara_de((select id from yo), p.id, (select temporada from liga)) x) c), '[]'::jsonb),
    'recibidas', coalesce((select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'semilla', b.semilla, 'fecha', a.creado_en) order by a.creado_en desc)
        from public.amistades a join public.perfiles p on p.id = a.solicitante_id left join public.blobatares b on b.usuario_id = p.id
        where a.receptor_id = (select id from yo) and a.estatus = 'pendiente' and a.creado_en > now() - interval '30 days'
          and not public.hay_bloqueo(a.receptor_id, a.solicitante_id)), '[]'::jsonb),
    'enviadas', coalesce((select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'semilla', b.semilla, 'fecha', a.creado_en) order by a.creado_en desc)
        from public.amistades a join public.perfiles p on p.id = a.receptor_id left join public.blobatares b on b.usuario_id = p.id
        where a.solicitante_id = (select id from yo) and a.estatus = 'pendiente' and a.creado_en > now() - interval '30 days'), '[]'::jsonb),
    -- Gente de mis grupos privados que no es mi amiga, sin solicitud ni bloqueo de por medio.
    'sugerencias', coalesce((select jsonb_agg(jsonb_build_object('usuario', s.usuario, 'semilla', s.semilla, 'grupo', s.grupo) order by s.n desc, s.usuario)
        from (select p.usuario, b.semilla, count(*) as n, min(g.nombre) as grupo
              from public.grupo_miembros yo_m join public.grupos g on g.id = yo_m.grupo_id and not g.publico and g.archivado_en is null
              join public.grupo_miembros m on m.grupo_id = g.id and m.usuario_id <> yo_m.usuario_id
              join public.perfiles p on p.id = m.usuario_id and not p.es_ia left join public.blobatares b on b.usuario_id = p.id
              where yo_m.usuario_id = (select id from yo) and public.amistad_estado(yo_m.usuario_id, p.id) = 'ninguna' and not public.hay_bloqueo(yo_m.usuario_id, p.id)
              group by p.usuario, b.semilla order by count(*) desc, p.usuario limit 5) s), '[]'::jsonb));
$$;

-- Tú contra un amigo en una liga: la cuenta, las últimas jornadas y su Último en pie.
create or replace function public.cara_a_cara(p_usuario text, p_liga text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v uuid; v_temporada integer; v_liga text;
begin
  select id into v from public.perfiles where lower(usuario) = lower(trim(coalesce(p_usuario, '')));
  if v is null or public.amistad_estado(v_yo, v) <> 'amigos' then raise exception 'no_son_amigos'; end if;
  select t.id, l.nombre into v_temporada, v_liga from public.temporadas t join public.ligas l on l.id = t.liga_id where l.clave = p_liga and t.vigente;
  return jsonb_build_object('usuario', (select usuario from public.perfiles where id = v), 'liga', v_liga,
    'ganadas', (select count(*) from public.cara_a_cara_de(v_yo, v, v_temporada) x where x.mios > x.suyos),
    'empatadas', (select count(*) from public.cara_a_cara_de(v_yo, v, v_temporada) x where x.mios = x.suyos),
    'perdidas', (select count(*) from public.cara_a_cara_de(v_yo, v, v_temporada) x where x.mios < x.suyos),
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('nombre', y.nombre, 'mios', y.mios, 'suyos', y.suyos) order by y.numero desc)
      from (select * from public.cara_a_cara_de(v_yo, v, v_temporada) x order by x.numero desc limit 8) y), '[]'::jsonb),
    -- Su equipo de Último en pie, desde que empieza su partido.
    'uep', (select jsonb_build_object('equipo', eq.nombre_corto, 'jornada', j.nombre, 'resultado', e.resultado)
      from public.uep_elecciones e join public.partidos pa on pa.id = e.partido_id join public.equipos eq on eq.id = e.equipo_id join public.jornadas j on j.id = e.jornada_id
      where e.usuario_id = v and e.temporada_id = v_temporada and not e.anulada and pa.inicia_en <= now()
      order by pa.inicia_en desc limit 1));
end;
$$;

-- Lo que el punto de la pestaña necesita: solicitudes e invitaciones sin contestar.
create or replace function public.pendientes_sociales()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'solicitudes', (select count(*) from public.amistades a where a.receptor_id = (select auth.uid()) and a.estatus = 'pendiente' and a.creado_en > now() - interval '30 days'
                    and not public.hay_bloqueo(a.receptor_id, a.solicitante_id)),
    'invitaciones', jsonb_array_length(public.mis_invitaciones()));
$$;

-- ── Bloquear rompe la amistad ───────────────────────────────────────────────
create or replace function public.bloquear(p_usuario text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v uuid := public.persona_reportable(p_usuario);
begin
  insert into public.bloqueos (bloqueador_id, bloqueado_id) values (v_yo, v) on conflict do nothing;
  delete from public.amistades a where (a.solicitante_id = v_yo and a.receptor_id = v) or (a.solicitante_id = v and a.receptor_id = v_yo);
  delete from public.grupo_invitaciones i where (i.de_id = v_yo and i.para_id = v) or (i.de_id = v and i.para_id = v_yo);
end;
$$;

-- La ficha dice también en qué va la amistad; y la descarga de datos, mis amigos.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.ficha_persona(text,text)'::regprocedure);
  if position('''amistad''' in d) = 0 then
    d := replace(d, $r$'liga', (select nombre from temporada),$r$, $r$'amistad', case when q.es_ia or q.id = (select id from yo) then 'ninguna' else public.amistad_estado((select id from yo), q.id) end,
    'liga', (select nombre from temporada),$r$);
    if position('''amistad''' in d) = 0 then raise exception 'No se pudo parchar ficha_persona'; end if;
    execute d;
  end if;
  d := pg_get_functiondef('public.mis_datos()'::regprocedure);
  if position('''amigos''' in d) = 0 then
    d := replace(d, $r$'bloqueos', (select$r$, $r$'amigos', (select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'estatus', a.estatus, 'la_pedi_yo', a.solicitante_id = (select id from yo), 'fecha', a.creado_en))
      from public.amistades a join public.perfiles p on p.id = case when a.solicitante_id = (select id from yo) then a.receptor_id else a.solicitante_id end
      where (select id from yo) in (a.solicitante_id, a.receptor_id)),
    'bloqueos', (select$r$);
    if position('''amigos''' in d) = 0 then raise exception 'No se pudo parchar mis_datos'; end if;
    execute d;
  end if;
end $$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke execute on function public.amistad_estado, public.hay_bloqueo, public.amigos_de, public.persona_buscable, public.buscar_persona, public.pedir_amistad,
  public.responder_amistad, public.quitar_amistad, public.invitar_a_grupo, public.mis_invitaciones, public.responder_invitacion, public.amigos_para_invitar,
  public.cara_a_cara_de, public.mis_amigos, public.cara_a_cara, public.pendientes_sociales, public.bloquear from public, anon, authenticated;
grant execute on function public.buscar_persona, public.pedir_amistad, public.responder_amistad, public.quitar_amistad, public.invitar_a_grupo, public.mis_invitaciones,
  public.responder_invitacion, public.amigos_para_invitar, public.mis_amigos, public.cara_a_cara, public.pendientes_sociales, public.bloquear to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo,
  position('''amistad''' in pg_get_functiondef('public.ficha_persona(text,text)'::regprocedure)) > 0 as ficha,
  position('''amigos''' in pg_get_functiondef('public.mis_datos()'::regprocedure)) > 0 as mis_datos
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('amistad_estado', 'hay_bloqueo', 'amigos_de', 'persona_buscable', 'buscar_persona', 'pedir_amistad', 'responder_amistad', 'quitar_amistad', 'invitar_a_grupo',
                    'mis_invitaciones', 'responder_invitacion', 'amigos_para_invitar', 'cara_a_cara_de', 'mis_amigos', 'cara_a_cara', 'pendientes_sociales', 'bloquear')
order by 1;
