-- 048 · «De visita», el reto de Último en pie.
--
-- Decidido por Braulio el 7 de diciembre de 2026 (docs/etapa-6/decisiones.md, tema 2):
--   · Se quedan tres retos de quiniela (ganale, cinco_resultados, todo_a_tiempo). «El que él
--     falló» se apaga (los abiertos se resuelven como estaban) y su lugar lo toma un reto de
--     Último en pie: **De visita**, elige a un visitante y sobrevive. 15 Chispas por jornada.
--   · Elegir a un local lo pierde cuando empieza tu partido. Sin elegir, al cerrar la jornada.
--   · Los espectadores cobran igual. Pronos no cobra retos, como siempre.
--   · No paga hacia atrás: solo jornadas que empiezan después de aplicar la 048 (`retos_tipos.desde`).
--   · `chispas_doradas` ya cuenta todos los retos: aquí no cambia nada (solo su texto, en la app).
--   · Se ve en Pronos (en su propio grupo) y dentro de Último en pie (variante B del
--     artefacto 42): lo lee `reto_uep(liga, jornada)`.
--
-- Qué cambia:
--   1. `retos_tipos.juego` ('quiniela' | 'uep') y la fila de `de_visita`.
--   2. `pronos_abierto` se parcha sobre la definición viva para dar solo los de quiniela. Así
--      ninguna app instalada recibe un tipo que no conoce (su pestaña de Pronos se caería).
--   3. `resolver_retos` se reescribe (sobre la de 020): crea cada reto solo en su juego y
--      resuelve «De visita» leyendo `uep_elecciones`.
--   4. `avisos_generar` se parcha: «De visita» avisa solo cuando cobra, por el interruptor de
--      Último en pie y con destino a la liga. Los demás retos, igual que antes.
--   5. `reto_uep(p_liga, p_jornada)`: el estado de «De visita» para la app.
-- La regla vive también en packages/reglas/src/retos-uep.ts, con sus pruebas. Idempotente.

do $$ begin
  if to_regprocedure('public.resolver_retos()') is null or to_regprocedure('public.pronos_abierto(text, integer)') is null
     or to_regprocedure('public.avisos_generar()') is null or to_regprocedure('public.uep_edicion_de_jornada(integer)') is null
     or to_regclass('public.retos_tipos') is null then
    raise exception 'Proyecto equivocado: faltan resolver_retos y pronos_abierto (020), avisos_generar (030) o uep_edicion_de_jornada (015). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. El juego de cada reto y «De visita» ─────────────────────────────────

alter table public.retos_tipos add column if not exists juego text not null default 'quiniela';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'retos_tipos_juego') then
    alter table public.retos_tipos add constraint retos_tipos_juego check (juego in ('quiniela', 'uep'));
  end if;
end $$;

-- `desde`: un reto nuevo no paga hacia atrás (decidido por Braulio el 7 de diciembre de 2026).
-- Solo se crea en jornadas cuyo primer partido empieza después de aplicar esta migración.
alter table public.retos_tipos add column if not exists desde timestamptz;
insert into public.retos_tipos (tipo, ambito, monedas, orden, activo, juego, desde)
values ('de_visita', 'jornada', 15, 5, true, 'uep', now())
on conflict (tipo) do nothing;

-- Se apaga una sola vez: si alguien lo vuelve a encender desde el panel, correr esto otra vez no lo apaga.
do $$ begin
  if not exists (select 1 from public.auditoria where accion = 'reto_cambiado' and detalle->>'tipo' = 'el_que_fallo' and detalle->>'por' = '048') then
    update public.retos_tipos set activo = false where tipo = 'el_que_fallo';
    insert into public.auditoria (actor_id, accion, detalle)
    values (null, 'reto_cambiado', jsonb_build_object('tipo', 'el_que_fallo', 'activo', false, 'por', '048',
            'motivo', 'Decidido por Braulio el 7 de diciembre de 2026: «De visita» toma su lugar.'));
  end if;
end $$;

-- ── 2. Pronos enseña solo los de quiniela ──────────────────────────────────

do $$
declare d text;
  ancla constant text := $a$where t.activo), '[]'::jsonb)$a$;
begin
  d := pg_get_functiondef('public.pronos_abierto(text, integer)'::regprocedure);
  if position($a$t.juego = 'quiniela'$a$ in d) > 0 then return; end if;
  if (length(d) - length(replace(d, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo parchar pronos_abierto: el ancla no aparece exactamente una vez';
  end if;
  execute replace(d, ancla, $p$where t.activo and t.juego = 'quiniela'), '[]'::jsonb)$p$);
end $$;

-- ── 3. Resolver y pagar ────────────────────────────────────────────────────
-- Igual que 020 para los de quiniela; cada reto se crea solo en su juego. «De visita» se crea
-- en las jornadas regulares que caen en una edición de Último en pie, mientras esté abierto.

create or replace function public.resolver_retos()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ia uuid := public.pronos_id(); n integer := 0; n_pagos integer := 0; r record;
begin
  if v_ia is null then return jsonb_build_object('resueltos', 0); end if;

  -- Los retos de las jornadas que empezaron hace menos de tres semanas, y de esta semana y la pasada.
  insert into public.retos (jornada_id, tipo, monedas)
  select j.id, t.tipo, t.monedas
  from public.jornadas j join public.retos_tipos t on t.activo and t.ambito = 'jornada' and t.juego = 'quiniela'
  where j.cuenta_para_tabla
    and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en between now() - interval '21 days' and now())
  on conflict (jornada_id, tipo) do nothing;
  insert into public.retos (semana, tipo, monedas)
  select s, t.tipo, t.monedas
  from (values (public.semana_de(now())), (public.semana_de(now() - interval '7 days'))) x(s)
  join public.retos_tipos t on t.activo and t.ambito = 'semana' and t.juego = 'quiniela'
  on conflict (semana, tipo) where semana is not null do nothing;
  -- Los de Último en pie: jornada regular dentro de una edición, y Último en pie abierto.
  insert into public.retos (jornada_id, tipo, monedas)
  select j.id, t.tipo, t.monedas
  from public.jornadas j join public.retos_tipos t on t.activo and t.ambito = 'jornada' and t.juego = 'uep'
  where public.funcion_activa('ultimo_en_pie') and j.tipo = 'regular' and public.uep_edicion_de_jornada(j.id) is not null
    and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en between now() - interval '21 days' and now())
    and (t.desde is null or (select min(p.inicia_en) from public.partidos p where p.jornada_id = j.id) >= t.desde)
  on conflict (jornada_id, tipo) do nothing;

  create temp table if not exists _resueltos (reto_id integer, usuario_id uuid, logrado boolean) on commit drop;
  truncate _resueltos;

  -- Gánale a Pronos: con la jornada cerrada, más puntos que él. El empate no cobra.
  insert into _resueltos
  select r2.id, pj.usuario_id, pj.puntos > ia.puntos
  from public.retos r2
  join public.puntajes_jornada ia on ia.jornada_id = r2.jornada_id and ia.usuario_id = v_ia
  join public.puntajes_jornada pj on pj.jornada_id = r2.jornada_id and pj.usuario_id <> v_ia
  where r2.tipo = 'ganale' and public.jornada_cerrada(r2.jornada_id);

  -- El que él falló (apagado desde 048; los que ya existían se resuelven como estaban).
  insert into _resueltos
  select r2.id, pj.usuario_id, true
  from public.retos r2 join public.puntajes_jornada pj on pj.jornada_id = r2.jornada_id and pj.usuario_id <> v_ia
  where r2.tipo = 'el_que_fallo'
    and exists (select 1 from public.puntajes_partido mio join public.partidos p on p.id = mio.partido_id and p.jornada_id = r2.jornada_id
                join public.puntajes_partido suyo on suyo.partido_id = mio.partido_id and suyo.usuario_id = v_ia
                where mio.usuario_id = pj.usuario_id and mio.exacto and suyo.total <= 1);
  insert into _resueltos
  select r2.id, pj.usuario_id, false
  from public.retos r2 join public.puntajes_jornada pj on pj.jornada_id = r2.jornada_id and pj.usuario_id <> v_ia
  where r2.tipo = 'el_que_fallo' and public.jornada_cerrada(r2.jornada_id)
    and not exists (select 1 from _resueltos x where x.reto_id = r2.id and x.usuario_id = pj.usuario_id);

  -- Todo a tiempo: al empezar el primer partido, todos los de la jornada ya estaban llenos.
  insert into _resueltos
  select r2.id, u.usuario_id, u.a_tiempo = jo.partidos
  from public.retos r2
  join lateral (select min(p.inicia_en) as primero, count(*) as partidos from public.partidos p
                where p.jornada_id = r2.jornada_id and p.estatus not in ('cancelado', 'pospuesto')) jo on jo.primero <= now()
  join lateral (select pr.usuario_id, count(*) filter (where pr.creado_en < jo.primero) as a_tiempo
                from public.predicciones pr join public.partidos p on p.id = pr.partido_id
                where p.jornada_id = r2.jornada_id and p.estatus not in ('cancelado', 'pospuesto') and pr.usuario_id <> v_ia
                group by pr.usuario_id) u on true
  where r2.tipo = 'todo_a_tiempo';

  -- Cinco resultados en la semana, entre todas las ligas. Se pierde dos días después de acabar la semana.
  insert into _resueltos
  select r2.id, x.usuario_id, true
  from public.retos r2
  join lateral (select pp.usuario_id from public.puntajes_partido pp join public.partidos p on p.id = pp.partido_id
                where public.semana_de(p.inicia_en) = r2.semana and pp.usuario_id <> v_ia
                group by pp.usuario_id having sum(pp.pts_resultado) >= 5) x on true
  where r2.tipo = 'cinco_resultados';
  insert into _resueltos
  select r2.id, x.usuario_id, false
  from public.retos r2
  join lateral (select distinct pp.usuario_id from public.puntajes_partido pp join public.partidos p on p.id = pp.partido_id
                where public.semana_de(p.inicia_en) = r2.semana and pp.usuario_id <> v_ia) x on true
  where r2.tipo = 'cinco_resultados' and r2.semana + 9 <= (now() at time zone 'America/Mexico_City')::date
    and not exists (select 1 from _resueltos y where y.reto_id = r2.id and y.usuario_id = x.usuario_id);

  -- De visita (048): elige a un visitante y sobrevive.
  --   · Visitante con su partido resuelto: gano cobra, fallo (empate o derrota) se pierde.
  --   · Local: se pierde cuando empieza su partido.
  insert into _resueltos
  select r2.id, e.usuario_id,
         e.equipo_id = p.visitante_id and e.resultado = 'gano'
  from public.retos r2
  join public.uep_elecciones e on e.jornada_id = r2.jornada_id and not e.anulada and e.usuario_id <> v_ia
  join public.partidos p on p.id = e.partido_id
  where r2.tipo = 'de_visita'
    and ((e.equipo_id = p.visitante_id and e.resultado is not null)
      or (e.equipo_id = p.local_id and (p.estatus in ('en_curso', 'final') or (p.estatus = 'programado' and p.inicia_en <= now()))));
  --   · Sin elegir: se pierde al cerrar la jornada, para quien ya jugaba esa edición y seguía con vidas.
  insert into _resueltos
  select r2.id, s.usuario_id, false
  from public.retos r2
  join public.jornadas j on j.id = r2.jornada_id
  join public.uep_estado s on s.edicion_id = public.uep_edicion_de_jornada(j.id) and s.usuario_id <> v_ia
  where r2.tipo = 'de_visita' and public.jornada_cerrada(r2.jornada_id)
    and (s.eliminado_en is null or s.eliminado_en >= (select min(p.inicia_en) from public.partidos p where p.jornada_id = j.id))
    and exists (select 1 from public.uep_elecciones e2 join public.jornadas j2 on j2.id = e2.jornada_id
                where e2.usuario_id = s.usuario_id and e2.edicion_id = s.edicion_id and j2.numero < j.numero)
    and not exists (select 1 from public.uep_elecciones e where e.usuario_id = s.usuario_id and e.jornada_id = r2.jornada_id and not e.anulada)
    and not exists (select 1 from _resueltos y where y.reto_id = r2.id and y.usuario_id = s.usuario_id);

  for r in
    with nuevos as (
      insert into public.retos_usuario (reto_id, usuario_id, logrado)
      select distinct on (reto_id, usuario_id) reto_id, usuario_id, logrado from _resueltos order by reto_id, usuario_id, logrado desc
      on conflict (reto_id, usuario_id) do nothing
      returning reto_id, usuario_id, logrado
    )
    select nu.reto_id, nu.usuario_id, nu.logrado, re.monedas from nuevos nu join public.retos re on re.id = nu.reto_id
  loop
    n := n + 1;
    if r.logrado and r.monedas > 0 and public.monedas_asentar(r.usuario_id, r.monedas, 'reto', r.reto_id::text) then n_pagos := n_pagos + 1; end if;
  end loop;
  return jsonb_build_object('resueltos', n, 'pagados', n_pagos);
end;
$$;

-- ── 4. El aviso de «De visita» ─────────────────────────────────────────────
-- Solo cuando cobra: perderlo ya lo cuenta el aviso de Último en pie («cómo te fue»). Va por
-- el interruptor `uep` y abre la liga.

do $$
declare d text;
  -- Anclas de una sola línea: el SQL Editor puede cambiar los saltos de línea de un texto pegado.
  a1 constant text := $a$select g.id, 'retos', 'reto:' || ru.reto_id, 'push',$a$;
  a2 constant text := $a$when 'todo_a_tiempo' then (case when g.i = 'en' then 'All on time' else 'Todo a tiempo' end) else r.tipo end$a$;
  a3 constant text := $a$'/pronos', public.avisos_ajustar(now(), g.z, false)$a$;
  a4 constant text := $a$where ru.resuelto_en > now() - interval '2 days'$a$;
begin
  d := pg_get_functiondef('public.avisos_generar()'::regprocedure);
  if position('048: De visita' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a1, ''))) / length(a1) <> 1 then raise exception 'No se pudo parchar avisos_generar: el ancla 1 no aparece exactamente una vez'; end if;
  if (length(d) - length(replace(d, a2, ''))) / length(a2) <> 1 then raise exception 'No se pudo parchar avisos_generar: el ancla 2 no aparece exactamente una vez'; end if;
  if (length(d) - length(replace(d, a3, ''))) / length(a3) <> 1 then raise exception 'No se pudo parchar avisos_generar: el ancla 3 no aparece exactamente una vez'; end if;
  if (length(d) - length(replace(d, a4, ''))) / length(a4) <> 1 then raise exception 'No se pudo parchar avisos_generar: el ancla 4 no aparece exactamente una vez'; end if;
  d := replace(d, a1, $p$select g.id, case when r.tipo = 'de_visita' then 'uep' else 'retos' end, 'reto:' || ru.reto_id, 'push',$p$);
  d := replace(d, a2, $p$when 'todo_a_tiempo' then (case when g.i = 'en' then 'All on time' else 'Todo a tiempo' end) when 'de_visita' then (case when g.i = 'en' then 'Away day' else 'De visita' end) else r.tipo end$p$);
  d := replace(d, a3, $p$case when r.tipo = 'de_visita' then '/uep/' || (select l.clave from public.jornadas j join public.temporadas te on te.id = j.temporada_id join public.ligas l on l.id = te.liga_id where j.id = r.jornada_id) else '/pronos' end, public.avisos_ajustar(now(), g.z, false)$p$);
  d := replace(d, a4, $p$where ru.resuelto_en > now() - interval '2 days' and (ru.logrado or r.tipo <> 'de_visita') /* 048: De visita solo avisa cuando cobra */$p$);
  execute d;
end $$;

-- ── 5. Lo que lee la app ───────────────────────────────────────────────────
-- El estado de «De visita» en una jornada de una liga (la de Último en pie si no se dice cuál).
-- null cuando no aplica: Último en pie cerrado o apagado el reto, liga sin Último en pie
-- (Champions), jornada fuera de una edición, o ya sin vidas y sin elección en esa jornada.
-- La misma regla que packages/reglas/src/retos-uep.ts; lo ya resuelto manda.

create or replace function public.reto_uep(p_liga text, p_jornada integer default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  t public.retos_tipos%rowtype;
  v_liga record;
  v_temporada integer;
  v_jornada record;
  v_edicion integer;
  v_estado public.uep_estado%rowtype;
  v_reto public.retos%rowtype;
  v_ru public.retos_usuario%rowtype;
  e record;
  v_resultado text;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('ultimo_en_pie') then return null; end if;
  select * into t from public.retos_tipos where tipo = 'de_visita' and activo;
  if not found then return null; end if;

  select l.id, l.clave, l.nombre into v_liga from public.ligas l
  where l.clave = p_liga and l.activa and 'ultimo_en_pie' = any (l.modalidades);
  if not found then return null; end if;
  select te.id into v_temporada from public.temporadas te where te.liga_id = v_liga.id and te.vigente;
  if v_temporada is null then return null; end if;

  select j.id, j.numero, j.nombre into v_jornada from public.jornadas j
  where j.id = coalesce(p_jornada, public.uep_jornada(v_temporada)) and j.temporada_id = v_temporada;
  if not found then return null; end if;
  v_edicion := public.uep_edicion_de_jornada(v_jornada.id);
  if v_edicion is null then return null; end if;
  -- Una jornada que ya había empezado cuando nació el reto no lo tiene.
  if t.desde is not null and (select min(p.inicia_en) from public.partidos p where p.jornada_id = v_jornada.id) < t.desde then return null; end if;

  select * into v_reto from public.retos where jornada_id = v_jornada.id and tipo = 'de_visita';
  if found then select * into v_ru from public.retos_usuario where reto_id = v_reto.id and usuario_id = v_yo; end if;

  select el.equipo_id, el.partido_id, el.resultado, p.local_id, p.visitante_id, p.estatus, p.minuto, p.inicia_en,
         case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end as mios,
         case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end as suyos,
         eq.nombre_corto, eq.abreviatura, eq.color_primario, eq.color_secundario, eq.patron
  into e
  from public.uep_elecciones el join public.partidos p on p.id = el.partido_id join public.equipos eq on eq.id = el.equipo_id
  where el.usuario_id = v_yo and el.jornada_id = v_jornada.id and not el.anulada;

  -- Sin vidas y sin elección en esta jornada: el reto no es para ti.
  select * into v_estado from public.uep_estado where usuario_id = v_yo and edicion_id = v_edicion;
  if found and v_estado.vidas = 0 and e.equipo_id is null and v_ru.reto_id is null then return null; end if;

  v_resultado := case
    when v_ru.reto_id is not null then case when v_ru.logrado then 'logrado' else 'perdido' end
    when e.equipo_id is null then case when public.jornada_cerrada(v_jornada.id) then 'perdido' else 'abierto' end
    when e.equipo_id = e.local_id then
      case when e.estatus in ('en_curso', 'final') or (e.estatus = 'programado' and e.inicia_en <= now()) or public.jornada_cerrada(v_jornada.id) then 'perdido' else 'abierto' end
    when e.resultado = 'gano' then 'logrado'
    when e.resultado = 'fallo' then 'perdido'
    else 'abierto' end;

  return jsonb_build_object(
    'tipo', t.tipo, 'monedas', coalesce(v_reto.monedas, t.monedas), 'estado', v_resultado,
    'liga', v_liga.clave, 'liga_nombre', v_liga.nombre,
    'jornada', jsonb_build_object('id', v_jornada.id, 'numero', v_jornada.numero, 'nombre', v_jornada.nombre),
    'eleccion', case when e.equipo_id is null then null else jsonb_build_object(
      'equipo_id', e.equipo_id, 'partido_id', e.partido_id, 'nombre', e.nombre_corto, 'abrev', e.abreviatura,
      'c1', e.color_primario, 'c2', e.color_secundario, 'patron', e.patron,
      'de_visita', e.equipo_id = e.visitante_id, 'estatus', e.estatus, 'minuto', e.minuto, 'inicia_en', e.inicia_en,
      'mios', e.mios, 'suyos', e.suyos) end);
end;
$$;

revoke execute on function public.resolver_retos, public.reto_uep from public, anon, authenticated;
grant execute on function public.reto_uep to authenticated;

select 'retos_tipos.juego' as objeto, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'retos_tipos' and column_name = 'juego') as bien
union all select 'de_visita activo, 15, uep', exists (select 1 from public.retos_tipos where tipo = 'de_visita' and activo and monedas = 15 and juego = 'uep')
union all select 'el_que_fallo apagado', exists (select 1 from public.retos_tipos where tipo = 'el_que_fallo' and not activo)
union all select 'pronos_abierto solo quiniela', position($q$t.juego = 'quiniela'$q$ in pg_get_functiondef('public.pronos_abierto(text, integer)'::regprocedure)) > 0
union all select 'avisos_generar con De visita', position('048: De visita' in pg_get_functiondef('public.avisos_generar()'::regprocedure)) > 0
union all select 'resolver_retos con De visita', position('De visita (048)' in pg_get_functiondef('public.resolver_retos()'::regprocedure)) > 0
union all select 'resolver_retos cerrada', not has_function_privilege('authenticated', 'public.resolver_retos()', 'execute')
union all select 'reto_uep abierta a autenticados', has_function_privilege('authenticated', 'public.reto_uep(text, integer)', 'execute')
union all select 'reto_uep cerrada a anónimos', not has_function_privilege('anon', 'public.reto_uep(text, integer)', 'execute');
