-- 044 · Interrumpidos de meses: pospuestos con su fecha nueva
-- Arreglo del 6 de diciembre de 2026. El Rayo–Athletic de la Jornada 8 de LaLiga era del 10 de
-- octubre; se suspendió antes de empezar y API-Sports lo dejó en `INT` («Match Interrupted»),
-- 0–0 y con la fecha vieja. La ingesta traducía `INT` a «en curso», así que:
--   · la app lo enseñaba en vivo dos meses después, y su 0–0 sumaba puntos «en vivo» a quien
--     había puesto 0–0 en la tabla de En vivo de sus grupos;
--   · `jornada_en_curso` toma el primer partido sin terminar: LaLiga se quedó en la Jornada 8;
--   · `uep_jornada` también: Último en pie de LaLiga apuntaba a la 8, y su edición 1 arranca en
--     la 16, el fin de semana del 12 de diciembre;
--   · `ligas_por_ingerir` veía «algo en juego» y la pasada de cada 5 minutos pedía LaLiga 288
--     veces al día;
--   · ni el cotejo con ESPN (solo programados por jugar) ni el panel (`admin_corregir_hora`,
--     solo programados) podían ponerle la fecha nueva, que ESPN tenía: 9 de diciembre, 19:00 UTC.
-- Lo que cambia:
--   1. La ingesta (`mapeo.ts`) manda `INT`/`SUSP` como «en curso» solo 4 horas; después, pospuesto.
--   2. Un pospuesto con fecha vieja (ya pasada) no hace «en curso» a su jornada ni a la de
--      Último en pie, y un aplazado (`fuera_de_ventana`, 033) tampoco detiene a Último en pie.
--   3. El cotejo con ESPN también busca la fecha nueva de los pospuestos (`cotejo.ts`), y
--      `horas_segunda_fuente` los vuelve `programado` con esa hora, fijada.
--   4. `ingesta_liga`: mientras esa hora fijada esté por llegar y API-Sports mande la MISMA
--      hora vieja, su «pospuesto» (o un «en curso» de hace más de 4 horas) es del partido
--      viejo: no se le hace caso. Cuando API-Sports cambie la hora, vuelve a mandar él (033).
--   5. El Rayo–Athletic, al 9 de diciembre a las 19:00 UTC, por la misma vía.
-- Idempotente.

do $$ begin
  if to_regprocedure('public.ingesta_liga(jsonb)') is null or to_regprocedure('public.horas_segunda_fuente(jsonb)') is null
     or to_regprocedure('public.uep_jornada(integer)') is null or to_regclass('public.horas_corregidas') is null then
    raise exception 'Proyecto equivocado: faltan ingesta_liga, horas_segunda_fuente (033) o uep_jornada (014). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 2. Qué detiene a una jornada ────────────────────────────────────────────
-- Un partido «pendiente» de verdad: programado, en curso, o pospuesto con una fecha todavía
-- por llegar. Un pospuesto con la fecha vieja ya pasada es un aplazado sin fecha.
create or replace function public.jornada_en_curso(p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.jornada_id from public.partidos p
       join public.jornadas j on j.id = p.jornada_id
      where j.temporada_id = p_temporada
        and (p.estatus in ('programado', 'en_curso') or (p.estatus = 'pospuesto' and p.inicia_en > now()))
        -- Un adelantado o un aplazado no hace «en curso» a su jornada (033).
        and not p.fuera_de_ventana
      order by p.inicia_en limit 1),
    (select j.id from public.jornadas j where j.temporada_id = p_temporada order by j.numero desc limit 1)
  );
$$;

-- La jornada de Último en pie: la primera regular con algo pendiente, sin contar aplazados ni
-- adelantados (033). Una elección en un partido aplazado se sigue anulando al calificar.
create or replace function public.uep_jornada(p_temporada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select j.id from public.jornadas j
  where j.temporada_id = p_temporada and j.tipo = 'regular'
    and exists (select 1 from public.partidos p where p.jornada_id = j.id and not p.fuera_de_ventana
                  and (p.estatus in ('programado', 'en_curso') or (p.estatus = 'pospuesto' and p.inicia_en > now())))
  order by j.numero limit 1;
$$;

-- ── 3. La segunda fuente, también para los pospuestos ──────────────────────
-- Los programados por jugar en los próximos días, como siempre, y los pospuestos de los
-- últimos 6 meses, sea cual sea su fecha: la nueva la busca `cotejo.ts` sin ventana.
create or replace function public.partidos_para_cotejar(p_liga text, p_dias integer default 14)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'inicia_en', p.inicia_en, 'estatus', p.estatus, 'fijada', p.hora_fijada, 'fuente', p.hora_fuente,
      'local', jsonb_build_array(el.nombre, el.nombre_corto), 'visitante', jsonb_build_array(ev.nombre, ev.nombre_corto)) order by p.inicia_en), '[]'::jsonb)
  from public.partidos p join public.ligas l on l.id = p.liga_id and l.clave = p_liga
  join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
  where (p.estatus = 'programado' and p.inicia_en > now() and p.inicia_en < now() + make_interval(days => least(greatest(p_dias, 1), 31)))
     or (p.estatus = 'pospuesto' and not p.marcador_fijado and p.hora_fuente is distinct from 'panel' and p.inicia_en > now() - interval '180 days');
$$;

-- Aplica las horas de la segunda fuente: [{partido, inicia_en}]. Nunca pisa una hora puesta a
-- mano, un marcador fijado ni un partido que ya empezó, e ignora diferencias de menos de 10
-- minutos. Un pospuesto con fecha nueva por llegar vuelve a ser programado, sin marcador.
create or replace function public.horas_segunda_fuente(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare v jsonb; f public.partidos%rowtype; v_nueva timestamptz; n integer := 0; v_ligas smallint[] := '{}';
begin
  for v in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb)) loop
    select * into f from public.partidos where id = (v->>'partido')::bigint for update;
    if not found or f.hora_fuente = 'panel' or f.marcador_fijado then continue; end if;
    if not (f.estatus = 'programado' and f.inicia_en > now()) and f.estatus <> 'pospuesto' then continue; end if;
    v_nueva := (v->>'inicia_en')::timestamptz;
    if v_nueva is null or abs(extract(epoch from v_nueva - f.inicia_en)) < 600 then continue; end if;
    if f.estatus = 'pospuesto' and v_nueva <= now() then continue; end if;
    update public.partidos set inicia_en = v_nueva, hora_fijada = true, hora_fuente = 'espn',
      estatus = 'programado',
      goles_local = case when f.estatus = 'pospuesto' then null else goles_local end,
      goles_visitante = case when f.estatus = 'pospuesto' then null else goles_visitante end,
      ganador_penales_id = case when f.estatus = 'pospuesto' then null else ganador_penales_id end,
      minuto = case when f.estatus = 'pospuesto' then null else minuto end,
      actualizado_en = now()
    where id = f.id;
    insert into public.horas_corregidas (partido_id, antes, despues, fuente) values (f.id, f.inicia_en, v_nueva, 'espn');
    v_ligas := v_ligas || f.liga_id; n := n + 1;
  end loop;
  perform public.marcar_ventanas(x) from unnest(v_ligas) x group by x;
  -- La ventana de la jornada (abre_en / cierra_en) sin los aplazados, como al final de la ingesta.
  update public.jornadas j set abre_en = x.primero, cierra_en = x.ultimo
  from (select jornada_id, min(inicia_en) primero, max(inicia_en) ultimo from public.partidos
        where liga_id = any (v_ligas) and not fuera_de_ventana group by jornada_id) x
  where j.id = x.jornada_id and (j.abre_en is distinct from x.primero or j.cierra_en is distinct from x.ultimo);
  return n;
end;
$$;

-- ── 4. La ingesta no le devuelve el estatus viejo ───────────────────────────
-- Se parcha en su lugar (como 043 con elegir_ultimo_en_pie): justo después de leer la fila
-- previa, si la hora fijada está por llegar y el proveedor sigue con la MISMA hora vieja,
-- su pospuesto (o un en curso de hace más de 4 horas, el `INT` que la versión anterior de
-- `mapeo.ts` todavía manda) se sustituye por lo que ya tenemos. Así tampoco cuenta como cambio.
-- Un cancelado o un final sí pasan.
do $$
declare d text; n text;
  ancla constant text := 'select * into v_previo from public.partidos where id = v_id;';
begin
  d := pg_get_functiondef('public.ingesta_liga(jsonb)'::regprocedure);
  if position('044: hora fijada por llegar' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo parchar ingesta_liga: el ancla no aparece exactamente una vez';
  end if;
  n := replace(d, ancla, ancla || $p$
      -- 044: hora fijada por llegar y el proveedor con la misma hora vieja: lo que diga del
      -- estatus es del partido viejo (un pospuesto, o un INT de hace más de 4 horas).
      if v_previo.hora_fijada and v_previo.inicia_en > now()
         and v_previo.hora_proveedor is not distinct from (v_par->>'inicia_en')::timestamptz
         and (v_par->>'estatus' = 'pospuesto'
              or (v_par->>'estatus' = 'en_curso' and (v_par->>'inicia_en')::timestamptz < now() - interval '4 hours')) then
        v_par := v_par || jsonb_build_object('estatus', v_previo.estatus, 'goles_local', v_previo.goles_local,
                                             'goles_visitante', v_previo.goles_visitante, 'minuto', v_previo.minuto);
        v_penales := v_previo.ganador_penales_id;
      end if;$p$);
  execute n;
end $$;

-- ── Permisos (los de 033, por si `create or replace` se encontró otra cosa) ──
revoke execute on function public.partidos_para_cotejar, public.horas_segunda_fuente from public, anon, authenticated;
grant execute on function public.partidos_para_cotejar, public.horas_segunda_fuente to service_role;
revoke execute on function public.uep_jornada from public, anon, authenticated;

-- ── 5. El Rayo–Athletic de la Jornada 8 de LaLiga ───────────────────────────
-- ESPN: 9 de diciembre de 2026, 19:00 UTC, hora confirmada. Primero lo que la ingesta nueva
-- habría dicho (pospuesto, sin marcador) y después la segunda fuente, que lo anota en Salud.
do $$
declare v_id bigint;
begin
  select id_interno into v_id from public.ids_proveedor
   where entidad = 'partido' and proveedor = 'api-sports' and id_externo = 'futbol:1570410';
  if v_id is null then return; end if;
  update public.partidos set estatus = 'pospuesto', goles_local = null, goles_visitante = null, minuto = null,
                             ganador_penales_id = null, calificado_en = null, actualizado_en = now()
   where id = v_id and estatus = 'en_curso' and not marcador_fijado and inicia_en < '2026-11-01';
  perform public.horas_segunda_fuente(jsonb_build_array(jsonb_build_object('partido', v_id, 'inicia_en', '2026-12-09T19:00:00Z')));
end $$;

-- ── Verificación ────────────────────────────────────────────────────────────
select p.id, el.nombre_corto || ' – ' || ev.nombre_corto as partido, p.estatus, p.inicia_en, p.goles_local, p.goles_visitante,
       p.hora_fijada, p.hora_fuente, p.fuera_de_ventana, public.fuera_de_jornada(p.id) as fuera,
       (select j.nombre from public.jornadas j where j.id = public.jornada_en_curso(t.id)) as laliga_en_curso,
       (select j.nombre from public.jornadas j where j.id = public.uep_jornada(t.id)) as laliga_uep,
       position('044: hora fijada por llegar' in pg_get_functiondef('public.ingesta_liga(jsonb)'::regprocedure)) > 0 as ingesta_parchada,
       (select count(*) from public.partidos where estatus = 'en_curso' and inicia_en < now() - interval '4 hours') as atorados
from public.partidos p
join public.ids_proveedor i on i.entidad = 'partido' and i.proveedor = 'api-sports' and i.id_externo = 'futbol:1570410' and i.id_interno = p.id
join public.jornadas jj on jj.id = p.jornada_id join public.temporadas t on t.id = jj.temporada_id
join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id;
