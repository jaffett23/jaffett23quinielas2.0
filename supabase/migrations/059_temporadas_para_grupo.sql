-- 059 · Las ediciones que se ofrecen al crear un grupo de Último en pie, sin adelantados
--
-- Hallado el 11 de diciembre de 2026 al construir el paso 5 (docs/etapa-6/decisiones.md §7),
-- con la 057 ya en producción. `temporadas_para_grupo` medía el arranque de una edición con el
-- primer partido de CUALQUIERA de sus jornadas, así que dos partidos adelantados de la J23 de
-- LaLiga (jugados el 2 de diciembre) hicieron pasar la 2.ª vuelta por «en curso» y escondieron
-- la 1.ª (la J16 se juega este fin de semana). Además, el `limit 4` de las jornadas de arranque
-- caía sobre la fila agregada y no sobre las jornadas: salían todas.
-- Arreglo, sin cambiar lo decidido (D2: la en curso y la siguiente, nada más lejos):
--   · El arranque de una jornada ignora los partidos fuera de su ventana (033,
--     `partidos.fuera_de_ventana`: a más de 4 días de la mediana) y los cancelados.
--   · Una edición empieza cuando empieza su PRIMERA jornada, y le quedan jornadas si alguna no
--     ha arrancado todavía.
--   · Las de arranque son las 4 primeras que no han arrancado, de verdad 4.
-- El gemelo (`temporadasParaCrear`) ya recibe `empieza` y `quedanJornadas` hechos: no cambia.
-- `crear_grupo` lee esta función para validar la siguiente: no hace falta tocarla. Idempotente.

do $$ begin
  if to_regprocedure('public.temporadas_para_grupo(text)') is null or to_regclass('public.uep_elecciones_grupo') is null then
    raise exception 'Proyecto equivocado: falta la 057. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- Cuándo arranca una jornada: su primer partido dentro de la ventana.
create or replace function public.jornada_arranque(p_jornada integer)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select coalesce(
    min(p.inicia_en) filter (where not coalesce(p.fuera_de_ventana, false)),
    min(p.inicia_en))
  from public.partidos p where p.jornada_id = p_jornada and p.estatus <> 'cancelado';
$$;
revoke execute on function public.jornada_arranque(integer) from public, anon, authenticated;

create or replace function public.temporadas_para_grupo(p_liga text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with l as (select * from public.ligas where clave = p_liga and activa and 'ultimo_en_pie' = any (modalidades)),
  jor as (
    -- Las jornadas regulares de cada edición con calendario, con su arranque sin adelantados.
    select t.id as temporada_id, t.nombre, ed.numero as edicion, ed.primera, ed.ultima,
           j.id, j.numero, j.nombre as jornada, public.jornada_arranque(j.id) as arranca
    from l join public.temporadas t on t.liga_id = l.id join public.uep_ediciones ed on ed.temporada_id = t.id
    join public.jornadas j on j.temporada_id = t.id and j.tipo = 'regular' and j.numero between ed.primera and ed.ultima
  ),
  eds as (
    select x.temporada_id, x.nombre, x.edicion, x.primera, x.ultima,
           (select y.arranca from jor y where y.temporada_id = x.temporada_id and y.edicion = x.edicion and y.arranca is not null order by y.numero limit 1) as empieza,
           bool_or(x.arranca > now()) as quedan, true as calendario, null::date as aproximada
    from jor x group by x.temporada_id, x.nombre, x.edicion, x.primera, x.ultima
    union all
    -- Las anunciadas: sin jornadas todavía, edición 1, por su fecha aproximada.
    select t.id, t.nombre, 1::smallint, null, null, null, true, false, t.inicia
    from l join public.temporadas t on t.liga_id = l.id
    where t.inicia > current_date and not exists (select 1 from public.jornadas j where j.temporada_id = t.id)
  ),
  en_curso as (select * from eds where calendario and empieza <= now() and quedan order by empieza desc limit 1),
  siguiente as (select * from eds where coalesce(empieza, aproximada::timestamptz) > now() order by coalesce(empieza, aproximada::timestamptz) limit 1)
  select coalesce(jsonb_agg(x.o order by x.orden), '[]'::jsonb) from (
    select 1 as orden, jsonb_build_object('tipo', 'en_curso', 'temporada_id', c.temporada_id, 'nombre', c.nombre, 'edicion', c.edicion,
      'ediciones', (select uep_ediciones from l), 'primera', c.primera, 'ultima', c.ultima, 'empieza', c.empieza, 'calendario', true,
      'arranques', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'numero', a.numero, 'nombre', a.jornada, 'empieza', a.arranca) order by a.numero)
                             from (select y.* from jor y where y.temporada_id = c.temporada_id and y.edicion = c.edicion and y.arranca > now()
                                   order by y.numero limit 4) a), '[]'::jsonb)) as o
    from en_curso c
    union all
    select 2, jsonb_build_object('tipo', 'siguiente', 'temporada_id', s.temporada_id, 'nombre', s.nombre, 'edicion', s.edicion,
      'ediciones', (select uep_ediciones from l), 'primera', s.primera, 'ultima', s.ultima, 'empieza', coalesce(s.empieza, s.aproximada::timestamptz),
      'calendario', s.calendario, 'arranques', '[]'::jsonb)
    from siguiente s
  ) x;
$$;
revoke execute on function public.temporadas_para_grupo(text) from public, anon;
grant execute on function public.temporadas_para_grupo(text) to authenticated;
