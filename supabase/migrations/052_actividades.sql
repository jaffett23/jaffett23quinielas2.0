-- 052 · El partido fuera de la app: Live Activities (iOS), notificación fija (Android) y la
-- consulta en vivo cada 30 segundos.
--
-- Decidido por Braulio el 7 y el 8 de diciembre de 2026 (docs/etapa-6/48-widgets-paso-1.md,
-- 49-widgets.html y decisiones.md §4):
--   · Uno a la vez por aparato. Un partido de tu Último en pie en juego gana el turno a la
--     quiniela (D2). La elección vive en packages/reglas/src/actividad.ts, con sus pruebas.
--   · La arranca el servidor al pitazo (push-to-start, iOS 17.2+); en iOS 16.4–17.1 la arranca
--     la app al abrirse y aquí solo se registra su token (D3).
--   · Séptimo interruptor, «En vivo en tu pantalla», encendido de inicio (D4). Las
--     actualizaciones no cuentan para el tope de 3 avisos ni se callan de noche (D5).
--   · Se consulta cada 30 segundos (D6): `marcador_vivo` aplica lo que trae la consulta ligera,
--     solo marcador, estatus y minuto, y respeta un marcador fijado a mano.
--   · Android: notificación fija del partido, por push de datos de Expo (D8).
--   · Tres interruptores, todos apagados: `vivo_30s` (la consulta cada 30 s), `actividades`
--     (iOS) y `actividad_android`. Encender es un update.
--
-- Qué cambia:
--   1. Interruptores y `preferencias_avisos.en_pantalla`.
--   2. Tablas `actividades_aparatos` (una fila por instalación de la app: el token de arranque
--      en iOS, el de Expo en Android) y `actividades` (una por aparato, partido y tipo; o por
--      aparato y jornada para el Fantasy, que llega después: el token
--      de la actividad, la huella de lo último que se mandó y cuándo terminó). RLS sin
--      políticas: solo se tocan por funciones.
--   3. La app: `actividad_aparato`, `actividad_token`, `actividad_cerrada`, `actividad_olvidar`.
--   4. El servidor (llave secreta): `actividades_candidatas`, `actividades_anotar`,
--      `marcador_vivo` y `partidos_en_curso_ids`.
--   5. `cambiar_ajustes` reescrita (sobre la de 030) con la llave `pantalla`; `yo_abierto` se
--      parcha (ancla de una línea) para leerla.
-- Idempotente.

do $$ begin
  if to_regclass('public.partidos') is null or to_regclass('public.preferencias_avisos') is null or to_regclass('public.uep_estado') is null
     or to_regclass('public.ids_proveedor') is null or to_regprocedure('public.yo_abierto()') is null
     or to_regprocedure('public.cambiar_ajustes(text,text,jsonb)') is null or to_regprocedure('public.ligas_por_ingerir()') is null then
    raise exception 'Proyecto equivocado: faltan partidos, preferencias_avisos, uep_estado, yo_abierto o ligas_por_ingerir. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Interruptores y el séptimo ajuste ───────────────────────────────────

insert into public.funciones_activas (clave, pais_codigo, activa) values
  ('vivo_30s', null, false), ('actividades', null, false), ('actividad_android', null, false)
on conflict (clave, pais_codigo) do nothing;

alter table public.preferencias_avisos add column if not exists en_pantalla boolean not null default true;

-- ── 2. Tablas ──────────────────────────────────────────────────────────────

create table if not exists public.actividades_aparatos (
  instalacion uuid primary key,
  usuario_id uuid not null references public.perfiles on delete cascade,
  plataforma text not null check (plataforma in ('ios', 'android')),
  -- iOS: el token de arranque (push-to-start), si el aparato lo tiene (17.2+). Android: el token de Expo.
  token text check (char_length(token) <= 400),
  -- Un token de una compilación interna no sirve con el servidor de producción de Apple y al revés.
  entorno text not null default 'produccion' check (entorno in ('produccion', 'desarrollo')),
  visto_en timestamptz not null default now(),
  errores smallint not null default 0
);
create index if not exists actividades_aparatos_usuario on public.actividades_aparatos (usuario_id);

create table if not exists public.actividades (
  id bigint generated always as identity primary key,
  instalacion uuid not null references public.actividades_aparatos on delete cascade,
  -- Quiniela y Último en pie siguen un partido. Fantasy (D12 del hilo de Fantasy, 8 dic 2026)
  -- seguirá tu jornada entera: lleva jornada y no partido. Su migración amplía la regla del turno.
  partido_id bigint references public.partidos on delete cascade,
  jornada_id integer references public.jornadas on delete cascade,
  tipo text not null check (tipo in ('quiniela', 'uep', 'fantasy')),
  -- El token de la actividad (iOS). Llega del teléfono después de arrancar y puede cambiar.
  token text check (char_length(token) <= 400),
  iniciada_en timestamptz not null default now(),
  terminada_en timestamptz,
  motivo_fin text check (motivo_fin in ('final', 'turno', 'usuario', 'token', 'apagado')),
  huella text,
  reloj_desde timestamptz,
  enviada_en timestamptz,
  envios integer not null default 0,
  unique (instalacion, partido_id, tipo),
  check ((tipo = 'fantasy') = (partido_id is null) and (tipo <> 'fantasy' or jornada_id is not null))
);
create unique index if not exists actividades_fantasy on public.actividades (instalacion, jornada_id) where tipo = 'fantasy';
create index if not exists actividades_vivas on public.actividades (instalacion) where terminada_en is null;

alter table public.actividades_aparatos enable row level security;
alter table public.actividades enable row level security;
revoke all on table public.actividades_aparatos, public.actividades from public, anon, authenticated;

-- ── 3. Lo que llama la app ─────────────────────────────────────────────────

-- La app se da de alta al abrir (y cada vez que cambia el token). Una instalación que cambia de
-- cuenta se queda con la nueva y termina lo que llevaba la otra.
create or replace function public.actividad_aparato(p_instalacion uuid, p_plataforma text, p_token text default null, p_entorno text default 'produccion')
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_antes uuid;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_instalacion is null or p_plataforma not in ('ios', 'android') or p_entorno not in ('produccion', 'desarrollo') then raise exception 'datos_invalidos'; end if;
  if char_length(p_token) > 400 then raise exception 'token_invalido'; end if;
  select usuario_id into v_antes from public.actividades_aparatos where instalacion = p_instalacion;
  if v_antes is not null and v_antes <> v_yo then
    update public.actividades set terminada_en = now(), motivo_fin = 'apagado' where instalacion = p_instalacion and terminada_en is null;
  end if;
  insert into public.actividades_aparatos (instalacion, usuario_id, plataforma, token, entorno)
  values (p_instalacion, v_yo, p_plataforma, p_token, p_entorno)
  on conflict (instalacion) do update set usuario_id = v_yo, plataforma = excluded.plataforma,
    token = coalesce(excluded.token, public.actividades_aparatos.token), entorno = excluded.entorno, visto_en = now(),
    errores = case when excluded.token is distinct from public.actividades_aparatos.token then 0 else public.actividades_aparatos.errores end;
end;
$$;

-- El token de una actividad que ya corre en el teléfono (la arrancó el servidor o la app).
create or replace function public.actividad_token(p_instalacion uuid, p_partido bigint, p_tipo text, p_token text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from public.actividades_aparatos where instalacion = p_instalacion and usuario_id = v_yo) then raise exception 'aparato_ajeno'; end if;
  if p_tipo not in ('quiniela', 'uep') or p_token is null or char_length(p_token) > 400 then raise exception 'datos_invalidos'; end if;
  if not exists (select 1 from public.partidos where id = p_partido) then raise exception 'partido_desconocido'; end if;
  insert into public.actividades (instalacion, partido_id, tipo, token) values (p_instalacion, p_partido, p_tipo, p_token)
  on conflict (instalacion, partido_id, tipo) do update set token = excluded.token;
end;
$$;

-- Quien la quita de su pantalla no la vuelve a ver en ese partido.
create or replace function public.actividad_cerrada(p_instalacion uuid, p_partido bigint, p_tipo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from public.actividades_aparatos where instalacion = p_instalacion and usuario_id = v_yo) then raise exception 'aparato_ajeno'; end if;
  if p_tipo not in ('quiniela', 'uep') then raise exception 'datos_invalidos'; end if;
  insert into public.actividades (instalacion, partido_id, tipo, terminada_en, motivo_fin) values (p_instalacion, p_partido, p_tipo, now(), 'usuario')
  on conflict (instalacion, partido_id, tipo) do update set terminada_en = coalesce(public.actividades.terminada_en, now()),
    motivo_fin = coalesce(public.actividades.motivo_fin, 'usuario');
end;
$$;

-- Al cerrar sesión o al apagar el interruptor desde el teléfono: se borra el aparato y lo suyo.
create or replace function public.actividad_olvidar(p_instalacion uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.actividades_aparatos where instalacion = p_instalacion and usuario_id = (select auth.uid());
$$;

revoke execute on function public.actividad_aparato(uuid, text, text, text), public.actividad_token(uuid, bigint, text, text),
  public.actividad_cerrada(uuid, bigint, text), public.actividad_olvidar(uuid) from public, anon;
grant execute on function public.actividad_aparato(uuid, text, text, text), public.actividad_token(uuid, bigint, text, text),
  public.actividad_cerrada(uuid, bigint, text), public.actividad_olvidar(uuid) to authenticated;

-- ── 4. Lo que llama el servidor ────────────────────────────────────────────

-- Por cada aparato (con la función encendida para su plataforma): si tiene el interruptor de Yo
-- encendido (apagado, el servidor termina lo que lleve en la siguiente consulta), lo que lleva hoy, lo que quitó a mano y los
-- partidos en juego (o recién terminados, para mandar el final) de sus ligas en los que tiene
-- marcador o elección de Último en pie. La elección del turno la hace actividad.ts.
create or replace function public.actividades_candidatas()
returns jsonb language sql stable security definer set search_path = '' as $$
  with encendidas as (
    select a.*, coalesce(pa.en_pantalla, true) as encendido from public.actividades_aparatos a
    left join public.preferencias_avisos pa on pa.usuario_id = a.usuario_id
    -- Sin token de arranque solo cuenta si ya lleva una que arrancó la app (iOS 16.4–17.1).
    where a.token is not null or exists (select 1 from public.actividades x where x.instalacion = a.instalacion and x.terminada_en is null and x.token is not null)
  ),
  activas as (
    select e.* from encendidas e
    where coalesce((select activa from public.funciones_activas f where f.clave = case e.plataforma when 'ios' then 'actividades' else 'actividad_android' end and f.pais_codigo is null), false)
      and e.visto_en > now() - interval '30 days' and e.errores < 3
  ),
  partidos_de as (
    select ac.instalacion, p.id, p.liga_id, p.local_id, p.visitante_id, p.inicia_en, p.estatus, p.goles_local, p.goles_visitante,
           p.ganador_penales_id, p.minuto, l.clave as liga, d.clave as deporte,
           pr.local as mi_local, pr.visitante as mi_visitante,
           e.equipo_id as uep_equipo, e.edicion_id as uep_edicion,
           exists (select 1 from public.equipos_favoritos f where f.usuario_id = ac.usuario_id and f.equipo_id in (p.local_id, p.visitante_id)) as favorito
    from activas ac
    join public.ligas_usuario lu on lu.usuario_id = ac.usuario_id and ac.encendido
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.deportes d on d.id = l.deporte_id
    join public.partidos p on p.liga_id = l.id
    left join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = ac.usuario_id
    left join public.uep_elecciones e on e.partido_id = p.id and e.usuario_id = ac.usuario_id and not e.anulada
    where (p.estatus = 'en_curso' or (p.estatus = 'final' and p.actualizado_en > now() - interval '20 minutes'))
      and (pr.partido_id is not null or e.id is not null)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'instalacion', ac.instalacion, 'plataforma', ac.plataforma, 'token', ac.token, 'entorno', ac.entorno,
    'idioma', coalesce(pp.idioma, 'es'), 'encendido', ac.encendido,
    'actual', (select jsonb_build_object('partido_id', x.partido_id, 'tipo', x.tipo, 'token', x.token, 'huella', x.huella,
                                         'reloj_desde', x.reloj_desde, 'iniciada_en', x.iniciada_en, 'envios', x.envios)
               from public.actividades x where x.instalacion = ac.instalacion and x.terminada_en is null
               order by x.iniciada_en desc limit 1),
    'cerradas', coalesce((select jsonb_agg(jsonb_build_object('partido_id', x.partido_id, 'tipo', x.tipo))
                          from public.actividades x where x.instalacion = ac.instalacion and x.terminada_en is not null
                            and x.iniciada_en > now() - interval '1 day'), '[]'::jsonb),
    'partidos', coalesce((select jsonb_agg(jsonb_build_object(
        'partido_id', c.id, 'liga', c.liga, 'deporte', c.deporte, 'inicia_en', c.inicia_en, 'estatus', c.estatus,
        'goles_local', c.goles_local, 'goles_visitante', c.goles_visitante,
        'penales', case when c.ganador_penales_id = c.local_id then 'local' when c.ganador_penales_id = c.visitante_id then 'visitante' end,
        'minuto', c.minuto,
        'local', jsonb_build_object('abrev', el.abreviatura, 'c1', el.color_primario, 'c2', el.color_secundario, 'patron', el.patron),
        'visitante', jsonb_build_object('abrev', ev.abreviatura, 'c1', ev.color_primario, 'c2', ev.color_secundario, 'patron', ev.patron),
        'mi_local', c.mi_local, 'mi_visitante', c.mi_visitante, 'favorito', c.favorito,
        'uep', case when c.uep_equipo = c.local_id then 'local' when c.uep_equipo = c.visitante_id then 'visitante' end,
        'vidas', (select ue.vidas from public.uep_estado ue where ue.usuario_id = ac.usuario_id and ue.edicion_id = c.uep_edicion)
      ) order by c.inicia_en, c.id)
      from partidos_de c join public.equipos el on el.id = c.local_id join public.equipos ev on ev.id = c.visitante_id
      where c.instalacion = ac.instalacion), '[]'::jsonb)
  )), '[]'::jsonb)
  from activas ac left join public.perfiles_privado pp on pp.id = ac.usuario_id;
$$;

-- Lo que el servidor mandó (o no pudo mandar). Una fila por actividad:
--   { instalacion, partido_id, tipo, huella, reloj_desde (ms o null), terminar (motivo o null),
--     token_muerto (bool: el de la actividad), arranque_muerto (bool: el del aparato) }
create or replace function public.actividades_anotar(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare v jsonb; n integer := 0;
begin
  for v in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    if (v->>'arranque_muerto')::boolean then
      update public.actividades_aparatos set errores = errores + 1, token = case when errores + 1 >= 3 then null else token end
      where instalacion = (v->>'instalacion')::uuid;
      continue;
    end if;
    insert into public.actividades (instalacion, partido_id, tipo, huella, reloj_desde, enviada_en, envios, terminada_en, motivo_fin)
    values ((v->>'instalacion')::uuid, (v->>'partido_id')::bigint, v->>'tipo', v->>'huella',
            to_timestamp((v->>'reloj_desde')::double precision / 1000), now(), 1,
            case when v->>'terminar' is not null then now() end, v->>'terminar')
    on conflict (instalacion, partido_id, tipo) do update set
      huella = coalesce(excluded.huella, public.actividades.huella),
      reloj_desde = coalesce(excluded.reloj_desde, case when excluded.huella is not null then null else public.actividades.reloj_desde end),
      enviada_en = now(), envios = public.actividades.envios + 1,
      token = case when (v->>'token_muerto')::boolean then null else public.actividades.token end,
      terminada_en = coalesce(public.actividades.terminada_en, excluded.terminada_en),
      motivo_fin = coalesce(public.actividades.motivo_fin, excluded.motivo_fin);
    n := n + 1;
  end loop;
  -- Lo de más de una semana ya no le sirve a nadie.
  delete from public.actividades where iniciada_en < now() - interval '7 days';
  return n;
end;
$$;

-- La consulta ligera de cada 30 segundos: solo marcador, estatus, penales y minuto de partidos
-- que ya existen. Lo nuevo (partidos, horas, jornadas) sigue entrando por `ingesta_liga`.
--   p = [{ id: 'futbol:123', estatus, goles_local, goles_visitante, penales: 'local'|'visitante'|null, minuto }]
create or replace function public.marcador_vivo(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb; v_id bigint; v_previo public.partidos%rowtype; v_penales integer; n integer := 0; n_marcador integer := 0; v_finales bigint[] := '{}';
begin
  for v in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    select id_interno into v_id from public.ids_proveedor where entidad = 'partido' and proveedor = 'api-sports' and id_externo = v->>'id';
    if v_id is null then continue; end if;
    select * into v_previo from public.partidos where id = v_id;
    if v_previo.marcador_fijado then continue; end if;
    -- Un partido con hora fijada que aún no llega: lo que diga el proveedor es del partido viejo (044).
    if v_previo.hora_fijada and v_previo.inicia_en > now() then continue; end if;
    v_penales := case v->>'penales' when 'local' then v_previo.local_id when 'visitante' then v_previo.visitante_id end;
    if v_previo.estatus is not distinct from (v->>'estatus')::public.estatus_partido
       and v_previo.goles_local is not distinct from (v->>'goles_local')::smallint
       and v_previo.goles_visitante is not distinct from (v->>'goles_visitante')::smallint
       and v_previo.ganador_penales_id is not distinct from v_penales
       and v_previo.minuto is not distinct from v->>'minuto' then continue; end if;
    update public.partidos set
      estatus = (v->>'estatus')::public.estatus_partido,
      goles_local = (v->>'goles_local')::smallint, goles_visitante = (v->>'goles_visitante')::smallint,
      ganador_penales_id = v_penales, minuto = v->>'minuto',
      calificado_en = case
        when estatus is distinct from (v->>'estatus')::public.estatus_partido
          or goles_local is distinct from (v->>'goles_local')::smallint
          or goles_visitante is distinct from (v->>'goles_visitante')::smallint
          or ganador_penales_id is distinct from v_penales then null
        else calificado_en end,
      actualizado_en = now()
    where id = v_id;
    n := n + 1;
    if v_previo.goles_local is distinct from (v->>'goles_local')::smallint or v_previo.goles_visitante is distinct from (v->>'goles_visitante')::smallint
       or v_previo.estatus is distinct from (v->>'estatus')::public.estatus_partido then n_marcador := n_marcador + 1; end if;
    if v->>'estatus' = 'final' and v_previo.estatus is distinct from 'final' then v_finales := v_finales || v_id; end if;
  end loop;
  return jsonb_build_object('cambios', n, 'marcador', n_marcador, 'finales', to_jsonb(v_finales));
end;
$$;

-- Los ids del proveedor de lo que está en juego: lo que desaparece de la consulta ligera terminó
-- (o se suspendió) y se pide por id para no esperar a la pasada de cada 5 minutos.
create or replace function public.partidos_en_curso_ids()
returns setof text language sql stable security definer set search_path = '' as $$
  select i.id_externo from public.partidos p
  join public.ids_proveedor i on i.entidad = 'partido' and i.id_interno = p.id and i.proveedor = 'api-sports'
  where p.estatus = 'en_curso';
$$;

revoke execute on function public.actividades_candidatas(), public.actividades_anotar(jsonb), public.marcador_vivo(jsonb), public.partidos_en_curso_ids() from public, anon, authenticated;

-- ── 5. El séptimo interruptor en Yo ────────────────────────────────────────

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
      uep = case when jsonb_typeof(p_avisos->'uep') = 'boolean' then (p_avisos->>'uep')::boolean else uep end,
      en_pantalla = case when jsonb_typeof(p_avisos->'pantalla') = 'boolean' then (p_avisos->>'pantalla')::boolean else en_pantalla end
    where usuario_id = v_yo;
  end if;
end;
$$;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.yo_abierto()'::regprocedure);
  if position('pa.en_pantalla' in d) = 0 then
    d := replace(d, $r$'uep', pa.uep)$r$, $r$'uep', pa.uep, 'pantalla', coalesce(pa.en_pantalla, true))$r$);
    if position('pa.en_pantalla' in d) = 0 then raise exception 'No se pudo parchar yo_abierto'; end if;
    execute d;
  end if;
end $$;

select 'actividades_aparatos' as objeto, to_regclass('public.actividades_aparatos') is not null as existe
union all select 'actividades', to_regclass('public.actividades') is not null
union all select 'marcador_vivo', to_regprocedure('public.marcador_vivo(jsonb)') is not null
union all select 'actividades_candidatas', to_regprocedure('public.actividades_candidatas()') is not null
union all select 'interruptores', (select count(*) = 3 from public.funciones_activas where clave in ('vivo_30s', 'actividades', 'actividad_android'));
