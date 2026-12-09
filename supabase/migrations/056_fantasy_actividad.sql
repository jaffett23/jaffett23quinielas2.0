-- 056 · La Live Activity de Fantasy: lo último que sumó cada jugador y tu jornada en la consulta del
-- servidor.
--
-- Decidido por Braulio el 8 de diciembre de 2026 (artefacto 52, docs/etapa-6/decisiones.md §5):
--   · Tarjeta y Isla desplegada de A (tu total, el capitán y lo último que pasó); Isla compacta,
--     mínima y reloj con el anillo de B (de tu once: terminados en lima, jugando en verde).
--   · El turno (18:15 de CDMX, «Fantasy en Liga MX»): Fantasy se queda la Isla mientras juega su
--     liga y tienes plantilla; un partido en juego de OTRA liga que llenaste la recupera para la
--     quiniela, y Último en pie la sigue ganando cuando hay una vida en juego. La regla vive en
--     elegirTurno (packages/reglas/src/actividad.ts).
--
-- Lo que hace:
--   1. fantasy_cifras guarda lo último que cambió los puntos de un jugador (cuánto, por qué y
--      cuándo). Lo calcula el mismo disparador que pone los puntos, contra la fila anterior.
--   2. fantasy_actividad(usuario): tu jornada para la tarjeta, con los puntos ya con el capitán
--      doble. Vive mientras un partido de la jornada está en juego y 20 minutos después del último.
--   3. actividades_candidatas() la lleva en el campo `fantasy` (solo iOS: Android aún no tiene su
--      diseño). `actual` y `cerradas` dan el id de la jornada en `partido_id` para Fantasy, y una
--      de Fantasy cerrada solo bloquea si la quitaste tú: entre partidos se despide y vuelve.
--   4. actividades_anotar() abre, reabre y cierra la fila de Fantasy por jornada.
--   5. actividad_token_actual() acepta 'fantasy'.
--   6. actividades_fantasy() (055) se retira: nadie la leía y la reemplaza el punto 3.
--
-- Lecturas mías, sin confirmar: en iOS 16.4–17.1 (sin arranque desde el servidor) la app no
-- arranca la de Fantasy por su cuenta; y el evento que enseña la tarjeta es el último de tu once
-- (no de la banca), con el doble si es el capitán que dobla. Idempotente.

do $$ begin
  if to_regclass('public.fantasy_cifras') is null or to_regclass('public.actividades') is null
     or to_regprocedure('public.actividades_candidatas()') is null or to_regprocedure('public.actividades_anotar(jsonb)') is null
     or to_regprocedure('public.fantasy_plantilla_en(uuid,integer)') is null
     or to_regprocedure('public.actividad_token_actual(uuid,text,text)') is null then
    raise exception 'Proyecto equivocado o faltan la 052, 053 o 055: no hay fantasy_cifras, actividades, actividades_candidatas o actividad_token_actual. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Lo último que sumó cada jugador ─────────────────────────────────────

alter table public.fantasy_cifras add column if not exists ultimo_delta smallint;
alter table public.fantasy_cifras add column if not exists ultimo_motivo text;
alter table public.fantasy_cifras add column if not exists ultimo_en timestamptz;
alter table public.fantasy_cifras drop constraint if exists fantasy_cifras_ultimo_motivo;
alter table public.fantasy_cifras add constraint fantasy_cifras_ultimo_motivo check (ultimo_motivo in
  ('gol', 'asistencia', 'penal_atajado', 'penal_fallado', 'roja', 'amarilla', 'autogol', 'recibido', 'atajadas', 'porteria_cero', 'minutos'));

-- Mismo disparador de la 055, más el delta contra la fila anterior (contra cero al insertar). Si
-- cambian varias cosas en una pasada, el motivo es la que más pesa: roja, autogol, penales, gol,
-- asistencia, amarilla, recibido, portería en cero, atajadas y, al final, los minutos.
create or replace function public.fantasy_cifras_puntos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_pos text := (select posicion from public.fantasy_jugadores where id = new.jugador_id);
  o_min int := 0; o_gol int := 0; o_asi int := 0; o_ata int := 0; o_pat int := 0; o_pfa int := 0;
  o_ama int := 0; o_roj int := 0; o_aut int := 0; o_rec int := 0; o_pts int := 0;
  v_delta int;
begin
  new.puntos := public.fantasy_puntos(v_pos, new);
  new.actualizado_en := now();
  if tg_op = 'UPDATE' then
    o_min := old.minutos; o_gol := old.goles; o_asi := old.asistencias; o_ata := old.atajadas; o_pat := old.penales_atajados;
    o_pfa := old.penales_fallados; o_ama := old.amarillas; o_roj := old.rojas; o_aut := old.autogoles; o_rec := old.recibidos_en_cancha;
    o_pts := old.puntos;
    new.ultimo_delta := old.ultimo_delta; new.ultimo_motivo := old.ultimo_motivo; new.ultimo_en := old.ultimo_en;
  end if;
  v_delta := new.puntos - o_pts;
  if v_delta <> 0 then
    new.ultimo_delta := greatest(least(v_delta, 32767), -32768);
    new.ultimo_en := clock_timestamp();
    new.ultimo_motivo := case
      when new.rojas > o_roj then 'roja'
      when new.autogoles > o_aut then 'autogol'
      when new.penales_atajados > o_pat then 'penal_atajado'
      when new.penales_fallados > o_pfa then 'penal_fallado'
      when new.goles > o_gol then 'gol'
      when new.asistencias > o_asi then 'asistencia'
      when new.amarillas > o_ama then 'amarilla'
      when new.recibidos_en_cancha > o_rec then 'recibido'
      when new.minutos >= 60 and o_min < 60 and new.recibidos_en_cancha = 0 and v_pos <> 'DEL' then 'porteria_cero'
      when new.atajadas / 3 > o_ata / 3 then 'atajadas'
      else 'minutos' end;
  end if;
  return new;
end;
$$;
drop trigger if exists puntos on public.fantasy_cifras;
create trigger puntos before insert or update on public.fantasy_cifras
  for each row execute function public.fantasy_cifras_puntos();

-- ── 2. Tu jornada para la tarjeta ──────────────────────────────────────────

-- La forma es FantasyActividad (packages/reglas/src/actividad.ts). null si Fantasy está apagado o
-- no tienes una jornada en juego (o que terminó hace menos de 20 minutos) ya calculada.
create or replace function public.fantasy_actividad(p_usuario uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  fj public.fantasy_jornadas; v_en_juego boolean; v_liga text; v_numero integer; v_pl public.fantasy_plantillas;
  v_capi bigint; v_jugando int; v_por_jugar int; v_hechos int; v_capitan jsonb; v_evento jsonb; v_sube int;
begin
  if not public.funcion_activa('fantasy') then return null; end if;

  select x.* into fj
  from public.fantasy_jornadas x
  where x.usuario_id = p_usuario
    and exists (select 1 from public.partidos p where p.jornada_id = x.jornada_id
                and (p.estatus = 'en_curso' or (p.estatus = 'final' and p.actualizado_en > now() - interval '20 minutes')))
  order by exists (select 1 from public.partidos p where p.jornada_id = x.jornada_id and p.estatus = 'en_curso') desc, x.calculada_en desc
  limit 1;
  if fj.jornada_id is null then return null; end if;

  v_en_juego := exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'en_curso');
  select l.clave, j.numero into v_liga, v_numero
  from public.jornadas j join public.temporadas t on t.id = j.temporada_id join public.ligas l on l.id = t.liga_id
  where j.id = fj.jornada_id;

  -- De tu once: jugando ahora, por jugar (su partido aún no empieza) y los que ya terminaron.
  with estado as (
    select x,
      case when exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'en_curso' and jj.equipo_id in (p.local_id, p.visitante_id)) then 'jugando'
           when exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'programado' and not p.fuera_de_ventana
                        and jj.equipo_id in (p.local_id, p.visitante_id)) then 'por_jugar'
           else 'hecho' end as e
    from unnest(fj.once) x join public.fantasy_jugadores jj on jj.id = x
  )
  select count(*) filter (where e = 'jugando'), count(*) filter (where e = 'por_jugar'), count(*) filter (where e = 'hecho')
    into v_jugando, v_por_jugar, v_hechos from estado;

  -- El capitán que enseña la tarjeta: el que dobla; si aún no juega nadie, el que pusiste.
  v_pl := public.fantasy_plantilla_en(p_usuario, fj.jornada_id);
  v_capi := coalesce(fj.capitan_dobla, v_pl.capitan);
  if v_capi is not null then
    select jsonb_build_object('nombre', jj.nombre_corto, 'abrev', e.abreviatura, 'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron,
             'puntos', coalesce((select sum(c.puntos) from public.fantasy_cifras c join public.partidos p on p.id = c.partido_id
                                 where c.jugador_id = jj.id and p.jornada_id = fj.jornada_id and p.estatus in ('en_curso', 'final')), 0)
                       * case when fj.capitan_dobla = jj.id then 2 else 1 end)
      into v_capitan
    from public.fantasy_jugadores jj left join public.equipos e on e.id = jj.equipo_id
    where jj.id = v_capi;
  end if;

  -- Lo último que sumó (o restó) uno de tu once, con el doble si es el capitán que dobla.
  select jsonb_build_object('nombre', jj.nombre_corto, 'motivo', c.ultimo_motivo,
           'puntos', c.ultimo_delta * case when fj.capitan_dobla = jj.id then 2 else 1 end)
    into v_evento
  from public.fantasy_cifras c
  join public.partidos p on p.id = c.partido_id and p.jornada_id = fj.jornada_id and p.estatus in ('en_curso', 'final')
  join public.fantasy_jugadores jj on jj.id = c.jugador_id
  where c.jugador_id = any (fj.once) and c.ultimo_en is not null and c.ultimo_delta is not null
  order by c.ultimo_en desc, c.jugador_id
  limit 1;

  select coalesce(sum(monto), 0) into v_sube from public.fantasy_presupuesto
  where usuario_id = p_usuario and temporada_id = fj.temporada_id and referencia = 'jornada:' || fj.jornada_id;

  return jsonb_build_object(
    'jornada_id', fj.jornada_id, 'liga', v_liga, 'numero', v_numero, 'puntos', fj.puntos, 'en_juego', v_en_juego,
    'jugando', v_jugando, 'por_jugar', v_por_jugar, 'hechos', v_hechos,
    'capitan', v_capitan, 'evento', v_evento, 'cerrada', fj.cerrada,
    'retos', case when fj.cerrada then fj.retos end, 'sube', v_sube);
end;
$$;

-- ── 3. La consulta de la ruta de cada minuto (reescribe la de la 052) ──────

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
    'actual', (select jsonb_build_object('partido_id', coalesce(x.partido_id, x.jornada_id), 'tipo', x.tipo, 'token', x.token, 'huella', x.huella,
                                         'reloj_desde', x.reloj_desde, 'iniciada_en', x.iniciada_en, 'envios', x.envios)
               from public.actividades x where x.instalacion = ac.instalacion and x.terminada_en is null
               order by x.iniciada_en desc limit 1),
    'cerradas', coalesce((select jsonb_agg(jsonb_build_object('partido_id', coalesce(x.partido_id, x.jornada_id), 'tipo', x.tipo))
                          from public.actividades x where x.instalacion = ac.instalacion and x.terminada_en is not null
                            and x.iniciada_en > now() - interval '1 day'
                            -- Fantasy se despide entre partidos y vuelve con el siguiente: solo cuenta si la quitaste tú.
                            and (x.tipo <> 'fantasy' or x.motivo_fin = 'usuario')), '[]'::jsonb),
    -- Tu jornada de Fantasy (solo iOS: Android aún no tiene su diseño).
    'fantasy', case when ac.plataforma = 'ios' and ac.encendido then public.fantasy_actividad(ac.usuario_id) end,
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

-- ── 4. Anotar lo que se mandó (reescribe la de la 052) ─────────────────────

create or replace function public.actividades_anotar(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare v jsonb; n integer := 0; v_jornada integer;
begin
  for v in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    if (v->>'arranque_muerto')::boolean then
      update public.actividades_aparatos set errores = errores + 1, token = case when errores + 1 >= 3 then null else token end
      where instalacion = (v->>'instalacion')::uuid;
      continue;
    end if;
    -- Fantasy sigue una jornada: `partido_id` trae el id de la jornada (actividades.ts).
    if v->>'tipo' = 'fantasy' then
      v_jornada := (v->>'partido_id')::integer;
      if (v->>'inicio')::boolean then
        -- Arranca (o vuelve con el siguiente partido de la jornada): la fila se reabre limpia.
        insert into public.actividades (instalacion, jornada_id, tipo, huella, enviada_en, envios)
        values ((v->>'instalacion')::uuid, v_jornada, 'fantasy', v->>'huella', now(), 1)
        on conflict (instalacion, jornada_id) where tipo = 'fantasy' do update set
          iniciada_en = now(), terminada_en = null, motivo_fin = null, token = null,
          huella = excluded.huella, reloj_desde = null, enviada_en = now(), envios = public.actividades.envios + 1
        where public.actividades.motivo_fin is distinct from 'usuario';
      else
        update public.actividades set
          huella = coalesce(v->>'huella', huella), enviada_en = now(), envios = envios + 1,
          token = case when (v->>'token_muerto')::boolean then null else token end,
          terminada_en = coalesce(terminada_en, case when v->>'terminar' is not null then now() end),
          motivo_fin = coalesce(motivo_fin, v->>'terminar')
        where instalacion = (v->>'instalacion')::uuid and tipo = 'fantasy' and jornada_id = v_jornada;
      end if;
      n := n + 1;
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

-- ── 5. El token de la que arrancó el servidor (reescribe la de la 053) ──────

create or replace function public.actividad_token_actual(p_instalacion uuid, p_tipo text, p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_id bigint;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from public.actividades_aparatos where instalacion = p_instalacion and usuario_id = v_yo) then raise exception 'aparato_ajeno'; end if;
  if p_tipo not in ('quiniela', 'uep', 'fantasy') or p_token is null or char_length(p_token) > 400 then raise exception 'datos_invalidos'; end if;
  select id into v_id from public.actividades
  where instalacion = p_instalacion and tipo = p_tipo and terminada_en is null
  order by iniciada_en desc limit 1;
  if v_id is null then return false; end if;
  update public.actividades set token = p_token where id = v_id;
  return true;
end;
$$;

-- ── 6. La de la 055 se retira ──────────────────────────────────────────────

drop function if exists public.actividades_fantasy();

-- ── Permisos ───────────────────────────────────────────────────────────────

revoke execute on function public.fantasy_actividad(uuid), public.actividades_candidatas(), public.actividades_anotar(jsonb),
  public.fantasy_cifras_puntos() from public, anon, authenticated;
grant execute on function public.fantasy_actividad(uuid), public.actividades_candidatas(), public.actividades_anotar(jsonb) to service_role;
revoke execute on function public.actividad_token_actual(uuid, text, text) from public, anon;
grant execute on function public.actividad_token_actual(uuid, text, text) to authenticated;
