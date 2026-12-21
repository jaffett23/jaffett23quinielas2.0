-- 083 · La tarjeta de Fantasy no salta entre dos jornadas en juego a la vez
-- ---------------------------------------------------------------------------
-- Widgets y Live Activities (docs/etapa-6/decisiones.md §4). Hallado el 21 de diciembre de 2026
-- con la captura de Braulio: LaLiga J17 (Athletic–Betis) y la Premier J16 (Chelsea–Aston Villa)
-- empezaron a las 20:00 UTC y él juega Fantasy en las dos. fantasy_actividad elegía «la jornada con
-- un partido en curso, luego la calculada más reciente», y las dos se calculan en la misma pasada
-- (mismo calculada_en): el empate lo rompía Postgres como quisiera. A los tres minutos los datos
-- trajeron la otra jornada, la ingesta dio por desaparecida la que estaba en pantalla y la retiró
-- con una tarjeta vacía («Final 0–0» sin equipos).
--
-- Arreglo: a igualdad de partidos en curso gana la jornada que ya tiene una tarjeta abierta en
-- algún teléfono de esa persona; luego la calculada más reciente y, al final, el id (siempre el
-- mismo resultado). La ingesta, además, retira al momento lo que desaparece (actividades.ts).
--
-- Reescribe fantasy_actividad (la última versión es la de la 066) cambiando solo el orden.
-- Idempotente. No toca datos.

do $$ begin
  if to_regclass('public.actividades') is null or to_regclass('public.actividades_aparatos') is null
     or to_regprocedure('public.fantasy_actividad(uuid)') is null then
    raise exception 'Proyecto equivocado o faltan la 052 y la 056: no hay actividades ni fantasy_actividad. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.fantasy_actividad(p_usuario uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  fj public.fantasy_jornadas; v_en_juego boolean; v_liga text; v_numero integer; v_tipo text; v_pl public.fantasy_plantillas;
  v_capi bigint; v_jugando int; v_por_jugar int; v_hechos int; v_capitan jsonb; v_evento jsonb; v_sube int;
begin
  if not public.funcion_activa('fantasy') then return null; end if;

  select x.* into fj
  from public.fantasy_jornadas x
  where x.usuario_id = p_usuario
    and exists (select 1 from public.partidos p where p.jornada_id = x.jornada_id
                and (p.estatus = 'en_curso' or (p.estatus = 'final' and p.actualizado_en > now() - interval '20 minutes')))
  order by exists (select 1 from public.partidos p where p.jornada_id = x.jornada_id and p.estatus = 'en_curso') desc,
    -- La que ya está en pantalla se queda (083).
    exists (select 1 from public.actividades a join public.actividades_aparatos ap on ap.instalacion = a.instalacion
            where ap.usuario_id = p_usuario and a.tipo = 'fantasy' and a.jornada_id = x.jornada_id and a.terminada_en is null) desc,
    x.calculada_en desc, x.jornada_id
  limit 1;
  if fj.jornada_id is null then return null; end if;

  v_en_juego := exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'en_curso');
  select l.clave, j.numero, j.tipo into v_liga, v_numero, v_tipo
  from public.jornadas j join public.temporadas t on t.id = j.temporada_id join public.ligas l on l.id = t.liga_id
  where j.id = fj.jornada_id;

  -- De tu once: jugando ahora, por jugar (su partido aún no empieza) y los que ya terminaron.
  with eq as (select x, public.fantasy_equipo(x, fj.temporada_id) as e from unnest(fj.once) x),
  estado as (
    select x,
      case when exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'en_curso' and eq.e in (p.local_id, p.visitante_id)) then 'jugando'
           when exists (select 1 from public.partidos p where p.jornada_id = fj.jornada_id and p.estatus = 'programado'
                        and not (p.fuera_de_ventana and v_tipo <> 'eliminatoria') and eq.e in (p.local_id, p.visitante_id)) then 'por_jugar'
           else 'hecho' end as e
    from eq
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
    from public.fantasy_jugadores jj left join public.equipos e on e.id = public.fantasy_equipo(jj.id, fj.temporada_id)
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

revoke execute on function public.fantasy_actividad(uuid) from public, anon, authenticated;
grant execute on function public.fantasy_actividad(uuid) to service_role;
