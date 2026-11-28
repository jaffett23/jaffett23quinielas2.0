-- 014 · Último en pie por dentro (variante A, por partidos)
-- Dos lecturas, una por pantalla: lo mío en una liga (`uep_liga`) y quién sigue
-- en pie en mi país (`uep_tabla`). La elección ajena solo sale cuando su
-- partido ya empezó. Además, el reinicio de equipos que pedían las reglas y no
-- estaba hecho: si ya usaste todos los equipos que juegan esta jornada, se
-- abre un ciclo nuevo.

do $$ begin
  if to_regprocedure('public.elegir_ultimo_en_pie(bigint,integer)') is null then
    raise exception 'Proyecto equivocado: falta elegir_ultimo_en_pie (003). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- Posición, récord y últimos cinco de cada equipo en una temporada. La misma
-- cuenta que ya hacía la ficha del partido; ahora vive en un solo sitio.
create or replace function public.posiciones_temporada(p_temporada integer)
returns table (equipo_id integer, puesto integer, g integer, e integer, p integer, forma text)
language sql stable security definer set search_path = '' as $$
  with jugados as (
    select q.inicia_en, q.local_id, q.visitante_id, q.goles_local gl, q.goles_visitante gv, j.tipo
    from public.partidos q join public.jornadas j on j.id = q.jornada_id
    where j.temporada_id = p_temporada and q.estatus = 'final' and q.goles_local is not null and q.goles_visitante is not null
  ),
  lados as (
    select local_id as equipo_id, inicia_en, tipo, gl as gf, gv as gc from jugados
    union all select visitante_id, inicia_en, tipo, gv, gl from jugados
  ),
  cuenta as (
    select l.equipo_id, count(*) filter (where gf > gc)::int g, count(*) filter (where gf = gc)::int e, count(*) filter (where gf < gc)::int p,
           sum(gf - gc) dif, sum(gf) gf
    from lados l where l.tipo = 'regular' group by l.equipo_id
  ),
  forma as (
    select x.equipo_id, string_agg(case when x.gf > x.gc then 'G' when x.gf = x.gc then 'E' else 'P' end, '' order by x.inicia_en desc) f
    from (select *, row_number() over (partition by l.equipo_id order by l.inicia_en desc) n from lados l) x
    where x.n <= 5 group by x.equipo_id
  )
  select c.equipo_id, rank() over (order by c.g * 3 + c.e desc, c.dif desc, c.gf desc)::int, c.g, c.e, c.p, coalesce(f.f, '')
  from cuenta c left join forma f on f.equipo_id = c.equipo_id;
$$;

-- La jornada de Último en pie: la primera jornada regular con algo por jugar.
-- Sin ninguna (la fase regular terminó), null.
create or replace function public.uep_jornada(p_temporada integer)
returns integer
language sql stable security definer set search_path = '' as $$
  select j.id from public.jornadas j
  where j.temporada_id = p_temporada and j.tipo = 'regular'
    and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus in ('programado', 'en_curso', 'pospuesto'))
  order by j.numero limit 1;
$$;

create or replace function public.uep_liga(p_liga text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_liga record;
  v_temporada integer;
  v_jornada integer;
  v_estado public.uep_estado%rowtype;
  v_hay_estado boolean;
  r jsonb;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select l.id, l.clave, l.nombre, d.clave as deporte into v_liga
  from public.ligas l join public.deportes d on d.id = l.deporte_id
  where l.clave = p_liga and l.activa and 'ultimo_en_pie' = any (l.modalidades);
  if not found then return null; end if;
  select t.id into v_temporada from public.temporadas t where t.liga_id = v_liga.id and t.vigente;
  v_jornada := public.uep_jornada(v_temporada);
  select * into v_estado from public.uep_estado where usuario_id = v_yo and temporada_id = v_temporada;
  v_hay_estado := found;

  with pos as (select * from public.posiciones_temporada(v_temporada)),
  equipo as (
    select eq.id, jsonb_build_object('id', eq.id, 'abrev', eq.abreviatura, 'nombre', eq.nombre_corto, 'c1', eq.color_primario, 'c2', eq.color_secundario,
                                     'patron', eq.patron, 'puesto', pos.puesto, 'g', coalesce(pos.g, 0), 'e', coalesce(pos.e, 0), 'p', coalesce(pos.p, 0), 'forma', coalesce(pos.forma, '')) as j
    from public.equipos eq left join pos on pos.equipo_id = eq.id where eq.liga_id = v_liga.id
  ),
  tabla as (
    select e.usuario_id, e.vidas,
           rank() over (order by e.vidas desc, e.diferencia_goles desc, e.eliminado_en desc nulls first) as puesto
    from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id
    where e.temporada_id = v_temporada and pf.pais_codigo = (select pais_codigo from public.perfiles where id = v_yo)
  )
  select jsonb_build_object(
    'liga_id', v_liga.id, 'clave', v_liga.clave, 'nombre', v_liga.nombre, 'deporte', v_liga.deporte, 'temporada_id', v_temporada,
    'jornada', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre) from public.jornadas j where j.id = v_jornada),
    -- Sin elección, la vida se cobra cuando empieza el último partido de la jornada.
    'cierra_en', (select max(p.inicia_en) from public.partidos p where p.jornada_id = v_jornada and p.estatus <> 'cancelado'),
    'yo', jsonb_build_object(
      'vidas', case when v_hay_estado then v_estado.vidas else 5 end,
      'compradas', coalesce(v_estado.vidas_compradas, 0),
      'ciclo', coalesce(v_estado.ciclo, 1),
      'diferencia', coalesce(v_estado.diferencia_goles, 0),
      'fuera', v_hay_estado and v_estado.vidas = 0,
      'puesto', (select t.puesto from tabla t where t.usuario_id = v_yo),
      'en_pie', (select count(*) from tabla t where t.vidas > 0),
      'jugadores', (select count(*) from tabla t)),
    'eleccion', (select jsonb_build_object('partido_id', e.partido_id, 'equipo_id', e.equipo_id)
                 from public.uep_elecciones e where e.usuario_id = v_yo and e.jornada_id = v_jornada and not e.anulada),
    'usados', coalesce((select jsonb_agg(jsonb_build_object('equipo_id', e.equipo_id, 'jornada', j.numero))
                        from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
                        where e.usuario_id = v_yo and e.temporada_id = v_temporada and e.ciclo = coalesce(v_estado.ciclo, 1)
                          and not e.anulada and e.jornada_id is distinct from v_jornada), '[]'::jsonb),
    'partidos', coalesce((select jsonb_agg(jsonb_build_object(
                    'partido_id', p.id, 'inicia_en', p.inicia_en, 'estatus', p.estatus, 'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante,
                    'minuto', p.minuto, 'local', el.j, 'visitante', ev.j) order by p.inicia_en, p.id)
                 from public.partidos p join equipo el on el.id = p.local_id join equipo ev on ev.id = p.visitante_id
                 where p.jornada_id = v_jornada), '[]'::jsonb),
    'historial', coalesce((select jsonb_agg(jsonb_build_object(
                    'jornada', j.numero, 'equipo', (select eq.j from equipo eq where eq.id = e.equipo_id),
                    'rival', (select eq.j->>'abrev' from equipo eq where eq.id = case when e.equipo_id = p.local_id then p.visitante_id else p.local_id end),
                    'local', e.equipo_id = p.local_id,
                    'mios', case when e.equipo_id = p.local_id then p.goles_local else p.goles_visitante end,
                    'suyos', case when e.equipo_id = p.local_id then p.goles_visitante else p.goles_local end,
                    'estatus', p.estatus, 'minuto', p.minuto, 'inicia_en', p.inicia_en, 'resultado', e.resultado, 'anulada', e.anulada)
                    order by j.numero desc, e.anulada)
                 from public.uep_elecciones e join public.partidos p on p.id = e.partido_id join public.jornadas j on j.id = e.jornada_id
                 where e.usuario_id = v_yo and e.temporada_id = v_temporada), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;

-- Quién sigue en pie en mi país. Ordena como la base (más vidas, diferencia de
-- goles, y entre eliminados quien cayó más tarde) y devuelve los primeros 100
-- y siempre mi fila. La elección ajena de esta jornada solo sale si su partido
-- ya empezó; antes, solo si eligió y cuándo juega.
create or replace function public.uep_tabla(p_liga text)
returns table (
  puesto integer, usuario text, es_ia boolean, semilla bigint, vidas smallint, compradas smallint, soy_yo boolean, jugadores integer,
  eligio boolean, juega_en timestamptz, equipo text, equipo_c1 text, equipo_c2 text, equipo_patron text,
  estatus public.estatus_partido, mios smallint, suyos smallint, minuto text
)
language sql stable security definer set search_path = '' as $$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  t as (select tt.id from public.temporadas tt join public.ligas l on l.id = tt.liga_id where l.clave = p_liga and tt.vigente),
  jor as (select public.uep_jornada((select id from t)) as id),
  filas as (
    select e.usuario_id, e.vidas, e.vidas_compradas, e.diferencia_goles, e.eliminado_en
    from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where e.temporada_id = (select id from t)
    union all
    -- Yo, aunque todavía no haya elegido nunca.
    select (select id from yo), 5::smallint, 0::smallint, 0, null
    where not exists (select 1 from public.uep_estado e where e.usuario_id = (select id from yo) and e.temporada_id = (select id from t))
  ),
  orden as (
    select f.*, rank() over (order by f.vidas desc, f.diferencia_goles desc, f.eliminado_en desc nulls first)::int as puesto,
           count(*) over ()::int as jugadores
    from filas f
  )
  select o.puesto, pf.usuario::text, pf.es_ia, b.semilla, o.vidas, o.vidas_compradas, o.usuario_id = (select id from yo), o.jugadores,
         el.id is not null, p.inicia_en,
         case when vis then eq.abreviatura end, case when vis then eq.color_primario end, case when vis then eq.color_secundario end, case when vis then eq.patron end,
         case when vis then p.estatus end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end) end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end) end,
         case when vis then p.minuto end
  from orden o
  join public.perfiles pf on pf.id = o.usuario_id
  left join public.blobatares b on b.usuario_id = o.usuario_id
  left join public.uep_elecciones el on el.usuario_id = o.usuario_id and el.jornada_id = (select id from jor) and not el.anulada
  left join public.partidos p on p.id = el.partido_id
  left join public.equipos eq on eq.id = el.equipo_id
  cross join lateral (select el.id is not null and (o.usuario_id = (select id from yo) or p.inicia_en <= now()) as vis) v
  where o.puesto <= 100 or o.usuario_id = (select id from yo)
  order by o.puesto, pf.usuario;
$$;

-- Elegir, con el reinicio de equipos: si todos los equipos que todavía pueden
-- jugar esta jornada ya los usaste en tu ciclo, se abre uno nuevo.
create or replace function public.elegir_ultimo_en_pie(p_partido bigint, p_equipo integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_partido public.partidos%rowtype;
  v_temporada integer;
  v_estado public.uep_estado%rowtype;
  v_previa public.uep_elecciones%rowtype;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;

  select * into v_partido from public.partidos where id = p_partido;
  if not found then raise exception 'partido_no_existe'; end if;
  if p_equipo not in (v_partido.local_id, v_partido.visitante_id) then raise exception 'equipo_no_juega'; end if;
  if v_partido.estatus <> 'programado' or now() >= v_partido.inicia_en then raise exception 'cerrado'; end if;

  select j.temporada_id into v_temporada
  from public.jornadas j
  join public.temporadas t on t.id = j.temporada_id
  join public.ligas l on l.id = t.liga_id
  where j.id = v_partido.jornada_id and j.tipo = 'regular' and 'ultimo_en_pie' = any (l.modalidades);
  if not found then raise exception 'jornada_sin_ultimo_en_pie'; end if;

  insert into public.uep_estado (usuario_id, temporada_id) values (v_yo, v_temporada)
  on conflict do nothing;
  select * into v_estado from public.uep_estado where usuario_id = v_yo and temporada_id = v_temporada for update;
  if v_estado.vidas = 0 then raise exception 'eliminado'; end if;

  select e.* into v_previa from public.uep_elecciones e
  where e.usuario_id = v_yo and e.jornada_id = v_partido.jornada_id and not e.anulada;
  if found then
    if exists (select 1 from public.partidos p where p.id = v_previa.partido_id and p.inicia_en <= now()) then
      raise exception 'eleccion_ya_cerrada';
    end if;
    delete from public.uep_elecciones where id = v_previa.id;
  end if;

  -- Reinicio: ningún equipo que aún se pueda elegir esta jornada queda libre en el ciclo.
  if not exists (
    select 1 from public.partidos p cross join lateral (values (p.local_id), (p.visitante_id)) as x(equipo_id)
    where p.jornada_id = v_partido.jornada_id and p.estatus = 'programado' and p.inicia_en > now()
      and not exists (select 1 from public.uep_elecciones e
                      where e.usuario_id = v_yo and e.temporada_id = v_temporada and e.ciclo = v_estado.ciclo
                        and e.equipo_id = x.equipo_id and not e.anulada)
  ) then
    update public.uep_estado set ciclo = ciclo + 1 where usuario_id = v_yo and temporada_id = v_temporada
    returning * into v_estado;
  end if;

  if exists (
    select 1 from public.uep_elecciones e
    where e.usuario_id = v_yo and e.temporada_id = v_temporada and e.ciclo = v_estado.ciclo
      and e.equipo_id = p_equipo and not e.anulada
  ) then raise exception 'equipo_repetido'; end if;

  insert into public.uep_elecciones (usuario_id, temporada_id, jornada_id, partido_id, equipo_id, ciclo)
  values (v_yo, v_temporada, v_partido.jornada_id, p_partido, p_equipo, v_estado.ciclo);
end;
$$;

revoke execute on function public.posiciones_temporada, public.uep_jornada, public.uep_liga, public.uep_tabla, public.elegir_ultimo_en_pie from public, anon;
grant execute on function public.uep_liga, public.uep_tabla, public.elegir_ultimo_en_pie to authenticated;
revoke execute on function public.posiciones_temporada, public.uep_jornada from authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('posiciones_temporada', 'uep_jornada', 'uep_liga', 'uep_tabla', 'elegir_ultimo_en_pie') order by 1;
