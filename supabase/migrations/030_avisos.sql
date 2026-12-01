-- 030 · Notificaciones
-- Decidido por Braulio el 1 de diciembre de 2026 (docs/etapa-4/29-notificaciones.html):
--   · Variante B: notificación del sistema y una bandeja de 30 días dentro de la app.
--   · El permiso se pide al guardar la primera quiniela; «Ahora no» vuelve tras
--     dos jornadas más con marcadores.
--   · Cierre: 24 h y 1 h antes del primer partido del día con algo sin llenar.
--   · Tope de 3 al día; la última llamada y elegir en Último en pie lo rompen.
--     Lo social de una misma hora cuenta como uno.
--   · Horario de 8:00 a 22:00 en la zona de cada quien. Lo urgente se adelanta a
--     las 21:55; lo demás espera a las 8:00; el exacto se calla.
--   · Seis interruptores; solo cifras; el idioma del ajuste de Yo.
-- Todo se deduce de la base en cada pasada de la ingesta: `avisos_generar()`
-- escribe en la bandeja (la `avisos_log` de la 005, ampliada) y `avisos_por_enviar()`
-- dice qué sale por Expo. La clave única impide repetir.

do $$ begin
  if to_regclass('public.avisos_log') is null or to_regclass('public.aparatos') is null or to_regprocedure('public.mis_invitaciones()') is null then
    raise exception 'Proyecto equivocado: faltan avisos_log (005), aparatos (002) o mis_invitaciones (029). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── La bandeja ──────────────────────────────────────────────────────────────
-- Una fila por aviso y persona. `enviado_en` (de la 005) es cuándo se creó.
alter table public.avisos_log add column if not exists titulo text;
alter table public.avisos_log add column if not exists cuerpo text;
alter table public.avisos_log add column if not exists destino text;
alter table public.avisos_log add column if not exists urgente boolean not null default false;
alter table public.avisos_log add column if not exists programado_para timestamptz not null default now();
alter table public.avisos_log add column if not exists estado text not null default 'pendiente';
alter table public.avisos_log add column if not exists sono_en timestamptz;
alter table public.avisos_log add column if not exists lote bigint;
alter table public.avisos_log add column if not exists leido_en timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'avisos_log_estado') then
    alter table public.avisos_log add constraint avisos_log_estado
      check (estado in ('pendiente', 'enviado', 'tope', 'apagado', 'sin_aparato', 'callado', 'caducado', 'error'));
  end if;
end $$;
create index if not exists avisos_log_pendientes on public.avisos_log (programado_para) where estado = 'pendiente';
create index if not exists avisos_log_persona on public.avisos_log (usuario_id, enviado_en desc);

-- El sexto interruptor.
alter table public.preferencias_avisos add column if not exists uep boolean not null default true;
-- Cuándo dijo «Ahora no» a la hoja del permiso.
alter table public.perfiles_privado add column if not exists push_pospuesto_en timestamptz;
alter table public.aparatos add column if not exists errores smallint not null default 0;

-- El horario: de 8:00 a 22:00 en la zona de la persona. Lo urgente se adelanta a
-- las 21:55 del día anterior o del mismo día; lo demás espera a las 8:00.
create or replace function public.avisos_ajustar(p timestamptz, p_zona text, p_urgente boolean)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare z text := coalesce(nullif(p_zona, ''), 'America/Mexico_City'); l timestamp := p at time zone z; h int := extract(hour from l);
begin
  if h >= 8 and h < 22 then return p; end if;
  if p_urgente then
    return ((case when h >= 22 then l::date else l::date - 1 end) + time '21:55') at time zone z;
  end if;
  return ((case when h >= 22 then l::date + 1 else l::date end) + time '08:00') at time zone z;
end;
$$;

create or replace function public.en_horario(p timestamptz, p_zona text)
returns boolean language sql stable set search_path = '' as $$
  select extract(hour from p at time zone coalesce(nullif(p_zona, ''), 'America/Mexico_City')) between 8 and 21;
$$;

-- «hoy a las 19:00», «mañana a las 13:30», «el sáb 6 a las 12:00»: en su zona y su idioma.
create or replace function public.avisos_cuando(p timestamptz, p_zona text, p_idioma text)
returns text language sql stable set search_path = '' as $$
  with x as (select p at time zone coalesce(nullif(p_zona, ''), 'America/Mexico_City') as l, now() at time zone coalesce(nullif(p_zona, ''), 'America/Mexico_City') as h)
  select case when p_idioma = 'en' then
           case when x.l::date = x.h::date then 'today at ' when x.l::date = x.h::date + 1 then 'tomorrow at ' else to_char(x.l, 'Dy FMDD') || ' at ' end
         else
           case when x.l::date = x.h::date then 'hoy a las ' when x.l::date = x.h::date + 1 then 'mañana a las ' else 'el ' || (array['dom','lun','mar','mié','jue','vie','sáb'])[extract(dow from x.l)::int + 1] || ' ' || extract(day from x.l)::int || ' a las ' end
         end || to_char(x.l, 'HH24:MI')
  from x;
$$;

-- ── El teléfono ─────────────────────────────────────────────────────────────
-- Un token es de un teléfono: si otra cuenta entra en él, el token pasa a ella.
create or replace function public.registrar_aparato(p_token text, p_plataforma text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if coalesce(p_token, '') !~ '^(Exponent|Expo)PushToken\[[^\]]+\]$' or p_plataforma not in ('ios', 'android') then raise exception 'token_invalido'; end if;
  insert into public.aparatos (usuario_id, token, plataforma) values (v_yo, p_token, p_plataforma)
  on conflict (token) do update set usuario_id = v_yo, plataforma = excluded.plataforma, visto_en = now(), errores = 0;
  update public.perfiles_privado set acepta_push_en = coalesce(acepta_push_en, now()), push_pospuesto_en = null where id = v_yo;
end;
$$;

create or replace function public.quitar_aparato(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.aparatos where token = p_token and usuario_id = (select auth.uid());
$$;

-- ¿Se le ofrece la hoja del permiso? Tras su primera quiniela, si no tiene un
-- teléfono dado de alta; si dijo «Ahora no», hasta dos jornadas más con marcadores.
create or replace function public.push_ofrecer()
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.aparatos a where a.usuario_id = pp.id)
     and exists (select 1 from public.predicciones pr where pr.usuario_id = pp.id)
     and (pp.push_pospuesto_en is null
          or (select count(distinct pa.jornada_id) from public.predicciones pr join public.partidos pa on pa.id = pr.partido_id
              where pr.usuario_id = pp.id and pr.actualizado_en > pp.push_pospuesto_en) >= 2)
  from public.perfiles_privado pp where pp.id = (select auth.uid());
$$;

create or replace function public.push_posponer()
returns void language sql security definer set search_path = '' as $$
  update public.perfiles_privado set push_pospuesto_en = now() where id = (select auth.uid());
$$;

-- ── Lo que ve la persona ────────────────────────────────────────────────────
create or replace function public.mis_avisos()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'familia', a.familia, 'titulo', a.titulo, 'cuerpo', a.cuerpo, 'destino', a.destino,
      'fecha', a.programado_para, 'sono', a.estado = 'enviado', 'estado', a.estado, 'leido', a.leido_en is not null) order by a.programado_para desc, a.id desc), '[]'::jsonb)
  from (select * from public.avisos_log x where x.usuario_id = (select auth.uid()) and x.canal = 'push' and x.titulo is not null
          and x.programado_para <= now() and x.programado_para > now() - interval '30 days'
        order by x.programado_para desc limit 150) a;
$$;

create or replace function public.leer_avisos(p_ids bigint[] default null)
returns void language sql security definer set search_path = '' as $$
  update public.avisos_log set leido_en = now()
  where usuario_id = (select auth.uid()) and leido_en is null and programado_para <= now() and (p_ids is null or id = any (p_ids));
$$;

-- ── Qué aviso le toca a quién ───────────────────────────────────────────────
-- Corre en cada pasada de la ingesta. Cada familia escribe en la bandeja con su
-- clave; si ya estaba, no se repite. El interruptor y el teléfono se miran al enviar.
create or replace function public.avisos_generar()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer := 0; k integer;
begin
  delete from public.avisos_log where enviado_en < now() - interval '31 days';

  create temp table if not exists _gente on commit drop as
    select pp.id, coalesce(pp.zona_horaria, 'America/Mexico_City') as z, coalesce(pp.idioma, 'es') as i, p.pais_codigo, pa.nombre as pais
    from public.perfiles_privado pp join public.perfiles p on p.id = pp.id and not p.es_ia
    left join public.paises pa on pa.codigo = p.pais_codigo
    where pp.borrado_solicitado_en is null;

  -- 1 · Cierre: lo que falta llenar del primer día con partidos en las próximas 25 h.
  with pend as (
    select g.id, g.z, g.i, (pa.inicia_en at time zone g.z)::date as dia, min(pa.inicia_en) as primero, count(*) as n,
           (array_agg(l.clave order by pa.inicia_en))[1] as liga
    from _gente g join public.ligas_usuario lu on lu.usuario_id = g.id
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.partidos pa on pa.liga_id = l.id and pa.estatus = 'programado' and pa.inicia_en > now() and pa.inicia_en < now() + interval '25 hours'
    where not exists (select 1 from public.predicciones pr where pr.usuario_id = g.id and pr.partido_id = pa.id)
    group by g.id, g.z, g.i, (pa.inicia_en at time zone g.z)::date
  ), dia1 as (select distinct on (id) * from pend order by id, primero)
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, urgente, programado_para)
  select d.id, 'cierre', x.clave, 'push',
         case when d.i = 'en' then case when d.n = 1 then '1 match left to fill' else d.n || ' matches left to fill' end
              else case when d.n = 1 then 'Te falta 1 partido' else 'Te faltan ' || d.n || ' partidos' end end,
         case when x.ultima then (case when d.i = 'en' then 'Last call: the first one starts ' else 'Última llamada: el primero empieza ' end)
              else (case when d.i = 'en' then 'The first one starts ' else 'El primero empieza ' end) end || public.avisos_cuando(d.primero, d.z, d.i) || '.',
         '/liga/' || d.liga, x.ultima, now()
  from dia1 d
  cross join lateral (values ('cierre24:' || d.dia, false, public.avisos_ajustar(d.primero - interval '24 hours', d.z, true)),
                             ('cierre1:' || d.dia, true, public.avisos_ajustar(d.primero - interval '1 hour', d.z, true))) as x(clave, ultima, momento)
  where now() >= x.momento and (x.ultima or d.primero - now() > interval '75 minutes')
    -- Si ya salió la última llamada de ese día, la de 24 h ya no.
    and not (not x.ultima and exists (select 1 from public.avisos_log a where a.usuario_id = d.id and a.clave = 'cierre1:' || d.dia))
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

  -- 2 · Último en pie: elegir antes de que empiece el primer partido de la jornada.
  with uep as (
    select distinct on (g.id, j.id) g.id, g.z, g.i, j.id as jornada, j.nombre, l.clave as liga, l.nombre as liga_nombre, pa.inicia_en as primero
    from _gente g
    join public.uep_estado ue on ue.usuario_id = g.id and ue.vidas > 0 and ue.eliminado_en is null
    join public.temporadas t on t.id = ue.temporada_id and t.vigente
    join public.ligas l on l.id = t.liga_id and l.activa and 'ultimo_en_pie' = any (l.modalidades)
    join public.jornadas j on j.temporada_id = t.id and j.tipo = 'regular'
    join public.partidos pa on pa.jornada_id = j.id and pa.estatus = 'programado' and pa.inicia_en > now() and pa.inicia_en < now() + interval '26 hours'
    where exists (select 1 from public.uep_ediciones ed where ed.temporada_id = t.id and j.numero between ed.primera and ed.ultima)
      and not exists (select 1 from public.uep_elecciones e where e.usuario_id = g.id and e.jornada_id = j.id and not e.anulada)
    order by g.id, j.id, pa.inicia_en
  )
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, urgente, programado_para)
  select u.id, 'uep', 'uep:' || u.jornada, 'push',
         case when u.i = 'en' then 'Pick your Last One Standing team' else 'Elige tu equipo de Último en pie' end,
         u.liga_nombre || ' · ' || u.nombre || ': ' || case when u.i = 'en' then 'the first match starts ' else 'el primer partido empieza ' end || public.avisos_cuando(u.primero, u.z, u.i) || '.',
         '/uep/' || u.liga, true, now()
  from uep u where now() >= public.avisos_ajustar(u.primero - interval '3 hours', u.z, true)
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

  -- 3 · Último en pie: cómo te fue.
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, programado_para)
  select g.id, 'uep', 'uepres:' || e.id, 'push',
         case when e.resultado = 'gano' then (case when g.i = 'en' then 'Still standing' else 'Sigues en pie' end)
              else (case when g.i = 'en' then 'You lost a life' else 'Perdiste una vida' end) end,
         eq.nombre_corto || case when e.resultado = 'gano' then (case when g.i = 'en' then ' won.' else ' ganó.' end)
              else (case when g.i = 'en' then ' didn''t win. Lives left: ' else ' no ganó. Te quedan ' end) || coalesce(ue.vidas, 0) || (case when g.i = 'en' then '.' else ' vidas.' end) end,
         '/uep/' || l.clave, public.avisos_ajustar(now(), g.z, false)
  from _gente g join public.uep_elecciones e on e.usuario_id = g.id and not e.anulada and e.resultado is not null
  join public.partidos pa on pa.id = e.partido_id and pa.inicia_en > now() - interval '2 days'
  join public.equipos eq on eq.id = e.equipo_id join public.ligas l on l.id = pa.liga_id
  left join public.uep_estado ue on ue.usuario_id = g.id and ue.temporada_id = e.temporada_id
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

  -- 4 · Tu jornada: cuando se cierra, tus cifras, tu puesto en tu país y las de Pronos.
  with cerradas as (
    select j.id, j.nombre, j.temporada_id, l.clave as liga, l.nombre as liga_nombre
    from public.jornadas j join public.temporadas t on t.id = j.temporada_id and t.vigente join public.ligas l on l.id = t.liga_id and l.activa
    where j.cuenta_para_tabla
      and exists (select 1 from public.partidos pa where pa.jornada_id = j.id and pa.inicia_en > now() - interval '4 days')
      and public.jornada_cerrada(j.id)
  )
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, programado_para)
  select g.id, 'resultado', 'jornada:' || c.id, 'push', c.liga_nombre || ' · ' || c.nombre,
         pj.puntos || ' pts, ' || pj.exactos || case when g.i = 'en' then ' exact' else (case when pj.exactos = 1 then ' exacto' else ' exactos' end) end
         || coalesce(case when g.i = 'en' then '. You''re ' || r.puesto || ' in ' || g.pais else '. Vas ' || r.puesto || '.º en ' || g.pais end, '')
         || coalesce(case when g.i = 'en' then '. Pronos: ' else '. Pronos: ' end || ia.puntos || ' pts', '') || '.',
         '/liga/' || c.liga, public.avisos_ajustar(now(), g.z, false)
  from cerradas c join public.puntajes_jornada pj on pj.jornada_id = c.id join _gente g on g.id = pj.usuario_id
  left join lateral (select x.puesto from (select pt.usuario_id, rank() over (order by pt.puntos desc, pt.exactos desc, pt.resultados desc) as puesto
                                           from public.puntajes_temporada pt join public.perfiles p on p.id = pt.usuario_id and p.pais_codigo = g.pais_codigo
                                           where pt.temporada_id = c.temporada_id) x where x.usuario_id = g.id) r on true
  left join public.puntajes_jornada ia on ia.jornada_id = c.id and ia.usuario_id = public.pronos_id()
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

  -- 5 · Retos de Pronos.
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, programado_para)
  select g.id, 'retos', 'reto:' || ru.reto_id, 'push',
         case when ru.logrado then (case when g.i = 'en' then 'Challenge won' else 'Cobraste un reto' end) else (case when g.i = 'en' then 'Challenge missed' else 'Se te escapó un reto' end) end,
         '«' || case r.tipo when 'ganale' then (case when g.i = 'en' then 'Beat Pronos' else 'Gánale a Pronos' end)
                           when 'el_que_fallo' then (case when g.i = 'en' then 'The one he missed' else 'El que él falló' end)
                           when 'cinco_resultados' then (case when g.i = 'en' then 'Five results' else 'Cinco resultados' end)
                           when 'todo_a_tiempo' then (case when g.i = 'en' then 'All on time' else 'Todo a tiempo' end) else r.tipo end || '»'
         || case when ru.logrado and r.monedas > 0 then ': +' || r.monedas || ' Chispas.' else '.' end,
         '/pronos', public.avisos_ajustar(now(), g.z, false)
  from public.retos_usuario ru join public.retos r on r.id = ru.reto_id join _gente g on g.id = ru.usuario_id
  where ru.resuelto_en > now() - interval '2 days'
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

  -- 6 · Amigos y grupos: solicitud, aceptada, invitación y expulsión.
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, programado_para)
  select x.usuario_id, 'social', x.clave, 'push', x.titulo, x.cuerpo, x.destino, public.avisos_ajustar(now(), g.z, false)
  from (
    select a.receptor_id as usuario_id, 'sol:' || a.solicitante_id || ':' || extract(epoch from a.creado_en)::bigint as clave,
           'amigos' as tipo, p.usuario as quien, null::text as grupo, '/yo?pestana=amigos' as destino, a.creado_en
    from public.amistades a join public.perfiles p on p.id = a.solicitante_id
    where a.estatus = 'pendiente' and a.creado_en > now() - interval '2 days' and not public.hay_bloqueo(a.receptor_id, a.solicitante_id)
    union all
    select a.solicitante_id, 'acep:' || a.receptor_id || ':' || extract(epoch from a.creado_en)::bigint, 'aceptada', p.usuario, null, '/yo?pestana=amigos', a.creado_en
    from public.amistades a join public.perfiles p on p.id = a.receptor_id
    where a.estatus = 'aceptada' and a.creado_en > now() - interval '2 days'
    union all
    select i.para_id, 'inv:' || i.id, 'invitacion', p.usuario, gr.nombre, '/grupos', i.creado_en
    from public.grupo_invitaciones i join public.perfiles p on p.id = i.de_id join public.grupos gr on gr.id = i.grupo_id
    where i.creado_en > now() - interval '2 days'
    union all
    select x.usuario_id, 'exp:' || x.id, 'expulsion', null, gr.nombre, '/grupos', x.creado_en
    from public.grupo_expulsiones x join public.grupos gr on gr.id = x.grupo_id
    where x.creado_en > now() - interval '2 days'
  ) s
  join _gente g on g.id = s.usuario_id
  cross join lateral (select s.usuario_id, s.clave, s.destino,
      case s.tipo when 'amigos' then (case when g.i = 'en' then 'Friend request' else 'Solicitud de amistad' end)
                  when 'aceptada' then (case when g.i = 'en' then 'New friend' else 'Nuevo amigo' end)
                  when 'invitacion' then (case when g.i = 'en' then 'Group invitation' else 'Invitación a un grupo' end)
                  else (case when g.i = 'en' then 'Removed from a group' else 'Te sacaron de un grupo' end) end as titulo,
      case s.tipo when 'amigos' then s.quien || (case when g.i = 'en' then ' wants to be your friend.' else ' quiere ser tu amigo.' end)
                  when 'aceptada' then s.quien || (case when g.i = 'en' then ' accepted your request.' else ' aceptó tu solicitud.' end)
                  when 'invitacion' then s.quien || (case when g.i = 'en' then ' invited you to ' else ' te invitó a ' end) || s.grupo || '.'
                  else (case when g.i = 'en' then 'You''re no longer in ' else 'Ya no estás en ' end) || s.grupo || '.' end as cuerpo) x
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

  -- 7 · Clavaste el exacto. Fuera de horario no suena: queda en la bandeja.
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, programado_para, estado)
  select g.id, 'exacto', 'exacto:' || pa.id, 'push',
         case when g.i = 'en' then 'Exact score!' else '¡Clavaste el exacto!' end,
         el.nombre_corto || ' ' || pa.goles_local || '–' || pa.goles_visitante || ' ' || ev.nombre_corto || '.',
         '/liga/' || l.clave, now(), case when public.en_horario(now(), g.z) then 'pendiente' else 'callado' end
  from public.puntajes_partido pp join _gente g on g.id = pp.usuario_id
  join public.partidos pa on pa.id = pp.partido_id and pa.estatus = 'final' and pa.inicia_en > now() - interval '12 hours'
  join public.equipos el on el.id = pa.local_id join public.equipos ev on ev.id = pa.visitante_id join public.ligas l on l.id = pa.liga_id
  where pp.exacto
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

  delete from public.puntos_previos where en < now() - interval '1 hour';
  return n;
end;
$$;

-- ── Un marcador corregido a mano ────────────────────────────────────────────
-- Calificar borra y vuelve a escribir los puntos de un partido. Si el partido
-- tiene el marcador fijado (lo corrigió el panel), se guarda lo de antes y, al
-- volver a escribir, se avisa a quien le cambiaron los puntos.
create table if not exists public.puntos_previos (
  tx bigint not null, usuario_id uuid not null, partido_id bigint not null, total smallint not null, en timestamptz not null default now(),
  primary key (tx, usuario_id, partido_id)
);
alter table public.puntos_previos enable row level security;

create or replace function public.puntos_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.partidos where id = old.partido_id and marcador_fijado) then
    insert into public.puntos_previos (tx, usuario_id, partido_id, total) values (txid_current(), old.usuario_id, old.partido_id, old.total) on conflict do nothing;
  end if;
  return old;
end;
$$;

create or replace function public.puntos_despues() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_antes smallint; g record; pa record;
begin
  delete from public.puntos_previos where tx = txid_current() and usuario_id = new.usuario_id and partido_id = new.partido_id returning total into v_antes;
  if v_antes is null or v_antes = new.total then return new; end if;
  select coalesce(pp.zona_horaria, 'America/Mexico_City') as z, coalesce(pp.idioma, 'es') as i into g from public.perfiles_privado pp where pp.id = new.usuario_id;
  if not found then return new; end if;
  select el.nombre_corto as lo, ev.nombre_corto as vi, p.goles_local as gl, p.goles_visitante as gv, l.clave into pa
  from public.partidos p join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id join public.ligas l on l.id = p.liga_id where p.id = new.partido_id;
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, programado_para)
  values (new.usuario_id, 'correccion', 'corr:' || new.partido_id || ':' || txid_current(), 'push',
    case when g.i = 'en' then 'A score was corrected' else 'Se corrigió un marcador' end,
    pa.lo || ' ' || pa.gl || '–' || pa.gv || ' ' || pa.vi || ': ' || case when g.i = 'en' then 'you now have ' || new.total || ' pts (before ' || v_antes || ').'
                                                              else 'ahora llevas ' || new.total || ' pts (antes ' || v_antes || ').' end,
    '/liga/' || pa.clave, public.avisos_ajustar(now(), g.z, false))
  on conflict (usuario_id, clave, canal) do nothing;
  return new;
end;
$$;
drop trigger if exists puntos_antes on public.puntajes_partido;
create trigger puntos_antes before delete on public.puntajes_partido for each row execute function public.puntos_antes();
drop trigger if exists puntos_despues on public.puntajes_partido;
create trigger puntos_despues after insert on public.puntajes_partido for each row execute function public.puntos_despues();

-- ── Qué sale ahora ──────────────────────────────────────────────────────────
-- Solo la ingesta (llave secreta). Marca lo que sale como enviado y devuelve los
-- mensajes para Expo: [{ids, tokens, titulo, cuerpo, destino}]. Lo que no sale
-- queda en la bandeja con su razón: apagado, sin aparato, tope o caducado.
create or replace function public.avisos_por_enviar()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; s record; salida jsonb := '[]'::jsonb; v_tokens text[]; v_hoy integer; v_ultimo_social timestamptz;
  v_ids bigint[]; v_n integer; v_titulo text; v_cuerpo text; v_destino text;
begin
  update public.avisos_log set estado = 'caducado' where estado = 'pendiente' and programado_para < now() - interval '1 day';
  for r in
    select distinct a.usuario_id, coalesce(pp.zona_horaria, 'America/Mexico_City') as z, coalesce(pp.idioma, 'es') as i
    from public.avisos_log a join public.perfiles_privado pp on pp.id = a.usuario_id
    where a.estado = 'pendiente' and a.canal = 'push' and a.programado_para <= now()
  loop
    -- El interruptor de cada familia.
    update public.avisos_log a set estado = 'apagado' from public.preferencias_avisos pr
    where a.usuario_id = r.usuario_id and pr.usuario_id = a.usuario_id and a.estado = 'pendiente' and a.programado_para <= now()
      and case a.familia when 'cierre' then not pr.cierre when 'resultado' then not pr.resultado when 'correccion' then not pr.resultado
                         when 'retos' then not pr.rival_ia when 'social' then not pr.social when 'exacto' then not pr.exacto when 'uep' then not pr.uep else false end;
    select array_agg(token order by visto_en desc) into v_tokens from public.aparatos where usuario_id = r.usuario_id;
    if v_tokens is null then
      update public.avisos_log set estado = 'sin_aparato' where usuario_id = r.usuario_id and estado = 'pendiente' and programado_para <= now();
      continue;
    end if;
    -- Lo que ya sonó hoy, en su zona. Un lote social cuenta como uno.
    select count(distinct coalesce(lote, id)) into v_hoy from public.avisos_log
    where usuario_id = r.usuario_id and estado = 'enviado' and (sono_en at time zone r.z)::date = (now() at time zone r.z)::date;

    -- Lo urgente sale siempre.
    for s in select * from public.avisos_log where usuario_id = r.usuario_id and estado = 'pendiente' and programado_para <= now() and urgente order by programado_para, id loop
      update public.avisos_log set estado = 'enviado', sono_en = now(), lote = s.id where id = s.id;
      salida := salida || jsonb_build_object('ids', jsonb_build_array(s.id), 'tokens', to_jsonb(v_tokens), 'titulo', s.titulo, 'cuerpo', s.cuerpo, 'destino', s.destino);
      v_hoy := v_hoy + 1;
    end loop;

    -- Amigos y grupos: el primero sale al momento; lo que llega en la hora siguiente se junta.
    select max(sono_en) into v_ultimo_social from public.avisos_log where usuario_id = r.usuario_id and familia = 'social' and estado = 'enviado';
    if v_ultimo_social is null or v_ultimo_social < now() - interval '1 hour' then
      select array_agg(id order by programado_para, id), count(*), (array_agg(titulo order by programado_para, id))[1], (array_agg(cuerpo order by programado_para, id))[1], (array_agg(destino order by programado_para, id))[1]
        into v_ids, v_n, v_titulo, v_cuerpo, v_destino
      from public.avisos_log where usuario_id = r.usuario_id and familia = 'social' and estado = 'pendiente' and programado_para <= now();
      if v_n > 0 then
        if v_hoy < 3 then
          update public.avisos_log set estado = 'enviado', sono_en = now(), lote = v_ids[1] where id = any (v_ids);
          salida := salida || jsonb_build_object('ids', to_jsonb(v_ids), 'tokens', to_jsonb(v_tokens),
            'titulo', case when v_n = 1 then v_titulo when r.i = 'en' then 'Friends and groups' else 'Amigos y grupos' end,
            'cuerpo', case when v_n = 1 then v_cuerpo when r.i = 'en' then v_cuerpo || ' And ' || (v_n - 1) || ' more.' else v_cuerpo || ' Y ' || (v_n - 1) || ' más.' end,
            'destino', v_destino);
          v_hoy := v_hoy + 1;
        else
          update public.avisos_log set estado = 'tope' where id = any (v_ids);
        end if;
      end if;
    end if;

    -- Lo demás, en orden, mientras quede cupo.
    for s in select * from public.avisos_log where usuario_id = r.usuario_id and estado = 'pendiente' and programado_para <= now() and not urgente and familia <> 'social' order by programado_para, id loop
      if v_hoy < 3 then
        update public.avisos_log set estado = 'enviado', sono_en = now(), lote = s.id where id = s.id;
        salida := salida || jsonb_build_object('ids', jsonb_build_array(s.id), 'tokens', to_jsonb(v_tokens), 'titulo', s.titulo, 'cuerpo', s.cuerpo, 'destino', s.destino);
        v_hoy := v_hoy + 1;
      else
        update public.avisos_log set estado = 'tope' where id = s.id;
      end if;
    end loop;
  end loop;
  return salida;
end;
$$;

-- Lo que contestó Expo: los avisos que no salieron y los teléfonos que ya no existen.
-- p = {"errores": [ids], "bajas": [tokens], "fallas": [tokens]}
create or replace function public.avisos_resultado(p jsonb)
returns void language sql security definer set search_path = '' as $$
  update public.avisos_log set estado = 'error' where id in (select (jsonb_array_elements_text(coalesce(p->'errores', '[]'::jsonb)))::bigint);
  delete from public.aparatos where token in (select jsonb_array_elements_text(coalesce(p->'bajas', '[]'::jsonb)));
  -- Un teléfono que falla cinco veces seguidas sin darse de baja también se va.
  update public.aparatos set errores = errores + 1 where token in (select jsonb_array_elements_text(coalesce(p->'fallas', '[]'::jsonb)));
  delete from public.aparatos where errores >= 5;
$$;

-- El número de la campana se suma a lo que ya contaba la barra.
create or replace function public.pendientes_sociales()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'solicitudes', (select count(*) from public.amistades a where a.receptor_id = (select auth.uid()) and a.estatus = 'pendiente' and a.creado_en > now() - interval '30 days'
                    and not public.hay_bloqueo(a.receptor_id, a.solicitante_id)),
    'invitaciones', jsonb_array_length(public.mis_invitaciones()),
    'avisos', (select count(*) from public.avisos_log x where x.usuario_id = (select auth.uid()) and x.canal = 'push' and x.titulo is not null
               and x.leido_en is null and x.programado_para <= now() and x.programado_para > now() - interval '30 days'));
$$;

-- Los seis interruptores: los cuatro de la 022 más exacto y Último en pie.
create or replace function public.cambiar_ajustes(p_idioma text default null, p_zona text default null, p_avisos jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_idioma is not null and p_idioma not in ('es', 'en') then raise exception 'idioma_invalido'; end if;
  if p_zona is not null and not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_zona) then raise exception 'zona_invalida'; end if;
  update public.perfiles_privado set idioma = coalesce(p_idioma, idioma), zona_horaria = coalesce(p_zona, zona_horaria) where id = v_yo;
  if p_avisos is not null then
    insert into public.preferencias_avisos (usuario_id) values (v_yo) on conflict do nothing;
    update public.preferencias_avisos set
      cierre = case when jsonb_typeof(p_avisos->'cierre') = 'boolean' then (p_avisos->>'cierre')::boolean else cierre end,
      resultado = case when jsonb_typeof(p_avisos->'resultado') = 'boolean' then (p_avisos->>'resultado')::boolean else resultado end,
      rival_ia = case when jsonb_typeof(p_avisos->'retos') = 'boolean' then (p_avisos->>'retos')::boolean else rival_ia end,
      social = case when jsonb_typeof(p_avisos->'grupos') = 'boolean' then (p_avisos->>'grupos')::boolean else social end,
      exacto = case when jsonb_typeof(p_avisos->'exacto') = 'boolean' then (p_avisos->>'exacto')::boolean else exacto end,
      uep = case when jsonb_typeof(p_avisos->'uep') = 'boolean' then (p_avisos->>'uep')::boolean else uep end
    where usuario_id = v_yo;
  end if;
end;
$$;

-- Yo lee los seis.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.yo_abierto()'::regprocedure);
  if position('pa.exacto' in d) = 0 then
    d := replace(d, $r$'retos', pa.rival_ia, 'grupos', pa.social)$r$, $r$'retos', pa.rival_ia, 'grupos', pa.social, 'exacto', pa.exacto, 'uep', pa.uep)$r$);
    if position('pa.exacto' in d) = 0 then raise exception 'No se pudo parchar yo_abierto'; end if;
    execute d;
  end if;
end $$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke execute on function public.avisos_ajustar, public.en_horario, public.avisos_cuando, public.registrar_aparato, public.quitar_aparato, public.push_ofrecer,
  public.push_posponer, public.mis_avisos, public.leer_avisos, public.avisos_generar, public.avisos_por_enviar, public.avisos_resultado, public.pendientes_sociales,
  public.puntos_antes, public.puntos_despues, public.cambiar_ajustes from public, anon, authenticated;
grant execute on function public.registrar_aparato, public.quitar_aparato, public.push_ofrecer, public.push_posponer, public.mis_avisos, public.leer_avisos,
  public.pendientes_sociales, public.cambiar_ajustes to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo,
  position('pa.exacto' in pg_get_functiondef('public.yo_abierto()'::regprocedure)) > 0 as yo_seis
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('avisos_ajustar', 'en_horario', 'avisos_cuando', 'registrar_aparato', 'quitar_aparato', 'push_ofrecer', 'push_posponer', 'mis_avisos', 'leer_avisos',
                    'avisos_generar', 'avisos_por_enviar', 'avisos_resultado', 'pendientes_sociales', 'cambiar_ajustes')
order by 1;
