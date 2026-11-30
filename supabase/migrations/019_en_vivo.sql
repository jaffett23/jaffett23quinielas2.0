-- 019 · En vivo
-- Decidido por Braulio el 30 de noviembre de 2026 (docs/etapa-4/12-en-vivo-mezcla.html):
--   · Salen solo los partidos de las ligas que juega quien mira.
--   · En juego: un partido grande a la vez (el Escenario), con mi marcador, la
--     probabilidad de antes del partido y mi puesto en vivo en mi grupo favorito.
--   · Nada en juego: lo que sigue y lo terminado.
--   · Noticias dentro de la pestaña, con la imagen que manda la fuente y su
--     crédito. La imagen se ENLAZA desde el servidor de la fuente: aquí solo se
--     guarda su dirección, nunca una copia.
-- Una sola llamada pinta la pestaña: `en_vivo()`. Las noticias van aparte.

do $$ begin
  if to_regprocedure('public.grupo_gente(uuid)') is null or to_regclass('public.partido_detalle') is null then
    raise exception 'Proyecto equivocado: faltan grupo_gente (017) o partido_detalle (012). Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.noticias add column if not exists credito text;
alter table public.noticias add column if not exists guardada_en timestamptz not null default now();

-- ── La pestaña ──────────────────────────────────────────────────────────────
-- Ventana: lo que está en juego, lo que empezó en las últimas 14 horas y lo que
-- empieza en las próximas 24. Si no hay nada por empezar en la ventana, se
-- agrega el siguiente partido de mis ligas, para la cuenta atrás.
-- El puesto del grupo en vivo: lo ya calificado más lo que cada quien lleva en
-- los partidos sin calificar con marcador (en juego o recién terminados). El
-- punto de resultado cuenta con el marcador del momento: puede perderse.
create or replace function public.en_vivo()
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  mias as (
    select l.id, l.clave, l.nombre, l.orden, d.clave as deporte, d.marcador_max, t.id as temporada_id
    from public.ligas_usuario lu
    join public.ligas l on l.id = lu.liga_id and l.activa
    join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    where lu.usuario_id = (select id from yo)
  ),
  siguiente as (
    select p.id from public.partidos p
    where p.liga_id in (select id from mias) and p.estatus = 'programado' and p.inicia_en > now()
    order by p.inicia_en, p.id limit 1
  ),
  ventana as (
    select p.*, m.clave as liga_clave, m.nombre as liga_nombre, m.orden as liga_orden, m.deporte, m.marcador_max
    from public.partidos p join mias m on m.id = p.liga_id
    where p.estatus = 'en_curso'
       or (p.estatus <> 'cancelado' and p.inicia_en between now() - interval '14 hours' and now() + interval '24 hours')
       or p.id in (select id from siguiente)
  ),
  -- Un grupo de quiniela por liga: el favorito primero, luego el más antiguo.
  grupos as (
    select distinct on (g.liga_id) g.id, g.nombre, g.liga_id, m.clave as liga_clave, m.temporada_id
    from public.grupo_miembros gm join public.grupos g on g.id = gm.grupo_id and g.modalidad = 'quiniela'
    join mias m on m.id = g.liga_id
    where gm.usuario_id = (select id from yo)
      and exists (select 1 from ventana v where v.liga_id = g.liga_id and v.estatus = 'en_curso')
    order by g.liga_id, gm.favorito desc, g.creado_en
  ),
  filas as (
    select g.id as grupo_id, ge.id as usuario_id, ge.usuario, ge.es_ia, ge.semilla, coalesce(pt.puntos, 0) as base,
           coalesce((select sum((pr.local = p.goles_local)::int + (pr.visitante = p.goles_visitante)::int
                               + (sign(pr.local - pr.visitante) = sign(p.goles_local - p.goles_visitante))::int)
                     from public.predicciones pr join public.partidos p on p.id = pr.partido_id
                     where pr.usuario_id = ge.id and p.liga_id = g.liga_id and p.calificado_en is null
                       and p.estatus in ('en_curso', 'final') and p.goles_local is not null and p.goles_visitante is not null), 0)::int as vivo
    from grupos g cross join lateral public.grupo_gente(g.id) ge
    left join public.puntajes_temporada pt on pt.usuario_id = ge.id and pt.temporada_id = g.temporada_id
  ),
  orden as (
    select f.*, rank() over (partition by f.grupo_id order by f.base desc)::int as antes,
           rank() over (partition by f.grupo_id order by f.base + f.vivo desc)::int as puesto,
           row_number() over (partition by f.grupo_id order by f.base + f.vivo desc, f.usuario)::int as lugar
    from filas f
  )
  select jsonb_build_object(
    'ahora', now(),
    'partidos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'partido_id', v.id, 'inicia_en', v.inicia_en, 'estatus', v.estatus, 'goles_local', v.goles_local, 'goles_visitante', v.goles_visitante,
        'penales', case when v.ganador_penales_id = v.local_id then 'local' when v.ganador_penales_id = v.visitante_id then 'visitante' end,
        'minuto', v.minuto,
        'local', el.abreviatura, 'local_nombre', el.nombre_corto, 'local_color1', el.color_primario, 'local_color2', el.color_secundario, 'local_patron', el.patron,
        'visitante', ev.abreviatura, 'visitante_nombre', ev.nombre_corto, 'visitante_color1', ev.color_primario, 'visitante_color2', ev.color_secundario, 'visitante_patron', ev.patron,
        'mi_local', pr.local, 'mi_visitante', pr.visitante, 'puntos', pp.total,
        'liga_clave', v.liga_clave, 'liga', v.liga_nombre, 'deporte', v.deporte, 'marcador_max', v.marcador_max,
        -- Mi equipo de Último en pie juega este partido.
        'uep', (select case when e.equipo_id = v.local_id then 'local' else 'visitante' end
                from public.uep_elecciones e where e.usuario_id = (select id from yo) and e.partido_id = v.id and not e.anulada limit 1),
        -- Del detalle, solo lo que el Escenario pinta: nada de alineaciones ni bajas.
        'detalle', case when v.estatus = 'en_curso' then jsonb_strip_nulls(jsonb_build_object(
                          'eventos', pd.datos->'eventos', 'estadisticas', pd.datos->'estadisticas', 'anotaciones', pd.datos->'anotaciones',
                          'datos', pd.datos->'datos', 'prediccion', pd.datos->'prediccion'))
                        when pd.datos ? 'prediccion' then jsonb_build_object('prediccion', pd.datos->'prediccion') end
      ) order by v.inicia_en, v.liga_orden, v.id)
      from ventana v
      join public.equipos el on el.id = v.local_id
      join public.equipos ev on ev.id = v.visitante_id
      left join public.predicciones pr on pr.partido_id = v.id and pr.usuario_id = (select id from yo)
      left join public.puntajes_partido pp on pp.partido_id = v.id and pp.usuario_id = (select id from yo)
      left join public.partido_detalle pd on pd.partido_id = v.id), '[]'::jsonb),
    'grupos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'nombre', g.nombre, 'liga_clave', g.liga_clave,
        'miembros', (select count(*) from orden o where o.grupo_id = g.id),
        'puesto', mio.puesto, 'antes', mio.antes, 'total', mio.base + mio.vivo, 'vivo', mio.vivo,
        'cerca', (select jsonb_agg(jsonb_build_object('usuario', o.usuario, 'es_ia', o.es_ia, 'semilla', o.semilla, 'soy_yo', o.usuario_id = (select id from yo),
                                                      'puesto', o.puesto, 'total', o.base + o.vivo, 'vivo', o.vivo) order by o.lugar)
                  from orden o where o.grupo_id = g.id and abs(o.lugar - mio.lugar) <= 1)))
      from grupos g join orden mio on mio.grupo_id = g.id and mio.usuario_id = (select id from yo)), '[]'::jsonb)
  );
$$;

-- ── Noticias ────────────────────────────────────────────────────────────────

-- Lo que trae la ingesta de los RSS. Lo nuevo entra; lo que ya estaba conserva
-- su fecha y actualiza titular e imagen. Se guardan tres semanas.
create or replace function public.guardar_noticias(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.noticias (liga_id, titular, resumen, fuente, url, imagen_url, credito, publicada_en)
  select l.id, left(x.titular, 300), left(x.resumen, 600), x.fuente, x.url, x.imagen, left(x.credito, 120), x.publicada
  from jsonb_to_recordset(p) as x(liga text, titular text, resumen text, fuente text, url text, imagen text, credito text, publicada timestamptz)
  join public.ligas l on l.clave = x.liga
  where x.url ~ '^https://' and char_length(x.titular) > 0 and (x.imagen is null or x.imagen ~ '^https://')
  on conflict (url) do update set titular = excluded.titular, imagen_url = excluded.imagen_url, credito = excluded.credito;
  get diagnostics n = row_count;
  delete from public.noticias where publicada_en < now() - interval '21 days';
  return n;
end;
$$;

create or replace function public.noticias_edad()
returns interval language sql stable security definer set search_path = '' as $$
  select now() - max(guardada_en) from public.noticias;
$$;

-- Las noticias de mis ligas, o de una sola.
create or replace function public.noticias_mias(p_liga text default null, p_limite integer default 40)
returns table (id bigint, liga_clave text, liga text, titular text, fuente text, url text, imagen_url text, credito text, publicada_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.id, l.clave, l.nombre, n.titular, n.fuente, n.url, n.imagen_url, n.credito, n.publicada_en
  from public.noticias n join public.ligas l on l.id = n.liga_id and l.activa
  where exists (select 1 from public.ligas_usuario lu where lu.liga_id = n.liga_id and lu.usuario_id = (select auth.uid()))
    and (p_liga is null or l.clave = p_liga)
  order by n.publicada_en desc
  limit least(greatest(coalesce(p_limite, 40), 1), 80);
$$;

revoke execute on function public.en_vivo, public.guardar_noticias, public.noticias_edad, public.noticias_mias from public, anon, authenticated;
grant execute on function public.en_vivo, public.noticias_mias to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('en_vivo', 'guardar_noticias', 'noticias_edad', 'noticias_mias') order by 1;
