-- 088 · Último en pie: desde qué jornada juega cada quien
-- Artefacto 91 · A, elegido por Braulio el 22 de diciembre de 2026: «la A pero solo el número de la
-- semana y en un color que resalte». La lista «En pie» recibe `desde` (el nombre de la jornada):
--   · uep_tabla (país): la de su primera elección en la edición; null si aún no elige.
--   · grupo_uep (grupos): la jornada desde la que cuenta en ese grupo.
-- La app la enseña solo en los espectadores. Las versiones publicadas ignoran el campo. Idempotente.

do $$ begin
  if to_regprocedure('public.uep_hay_oficiales(integer, text)') is null or to_regprocedure('public.grupo_uep(uuid, integer)') is null then
    raise exception 'Proyecto equivocado, o falta la 087. Esta migración es de jaffett23-v2.';
  end if;
end $$;

drop function if exists public.uep_tabla(text);
CREATE FUNCTION public.uep_tabla(p_liga text)
 RETURNS TABLE(puesto integer, usuario text, es_ia boolean, semilla bigint, vidas smallint, compradas smallint, soy_yo boolean, oficial boolean, jugadores integer, eligio boolean, juega_en timestamp with time zone, equipo text, equipo_c1 text, equipo_c2 text, equipo_patron text, estatus estatus_partido, mios smallint, suyos smallint, minuto text, desde text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with yo as (select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())),
  t as (select tt.id from public.temporadas tt join public.ligas l on l.id = tt.liga_id where l.clave = p_liga and tt.vigente),
  jor as (select public.uep_jornada((select id from t)) as id),
  ed as (select e.* from public.uep_ediciones e where e.id = public.uep_edicion_actual((select id from t))),
  filas as (
    select e.usuario_id, e.vidas, e.vidas_compradas, e.diferencia_goles, e.eliminado_en, e.oficial
    from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id and pf.pais_codigo = (select pais_codigo from yo)
    where e.edicion_id = (select id from ed)
    union all
    select (select id from yo), 5::smallint, 0::smallint, 0, null,
           coalesce((select j.numero = (select primera from ed) from public.jornadas j where j.id = (select id from jor)), false)
    where not exists (select 1 from public.uep_estado e where e.usuario_id = (select id from yo) and e.edicion_id = (select id from ed))
  ),
  orden as (
    select f.*, rank() over (partition by f.oficial order by f.vidas desc, f.diferencia_goles desc, f.eliminado_en desc nulls first)::int as puesto,
           count(*) over (partition by f.oficial)::int as jugadores
    from filas f
  )
  select o.puesto, pf.usuario::text, pf.es_ia, b.semilla, o.vidas, o.vidas_compradas, o.usuario_id = (select id from yo), o.oficial, o.jugadores,
         el.id is not null, p.inicia_en,
         case when vis then eq.abreviatura end, case when vis then eq.color_primario end, case when vis then eq.color_secundario end, case when vis then eq.patron end,
         case when vis then p.estatus end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end) end,
         case when vis then (case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end) end,
         case when vis then p.minuto end,
         -- La jornada de su primera elección en la edición: desde ahí empieza a perder vidas.
         (select j.nombre from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
          where e.usuario_id = o.usuario_id and e.edicion_id = (select id from ed) order by j.numero limit 1)
  from orden o
  join public.perfiles pf on pf.id = o.usuario_id
  left join public.blobatares b on b.usuario_id = o.usuario_id
  left join public.uep_elecciones el on el.usuario_id = o.usuario_id and el.jornada_id = (select id from jor) and not el.anulada
  left join public.partidos p on p.id = el.partido_id
  left join public.equipos eq on eq.id = el.equipo_id
  cross join lateral (select el.id is not null and (o.usuario_id = (select id from yo) or p.inicia_en <= now()) as vis) v
  where o.puesto <= 100 or o.usuario_id = (select id from yo)
  order by o.oficial desc, o.puesto, pf.usuario;
$function$;
revoke all on function public.uep_tabla(text) from public, anon, authenticated;
grant execute on function public.uep_tabla(text) to authenticated, service_role;

do $$
declare
  d text := pg_get_functiondef('public.grupo_uep(uuid, integer)'::regprocedure);
  antes constant text := '''oficial'', coalesce(o.oficial, true),';
  despues constant text := '''oficial'', coalesce(o.oficial, true), ''desde'', (select j.nombre from public.jornadas j where j.temporada_id = (select temporada_id from g) and j.tipo = ''regular'' and j.numero = o.desde limit 1),';
begin
  if position('''desde'', (select' in d) = 0 then
    if position(antes in d) = 0 then raise exception '088: no se encontró el ancla en grupo_uep'; end if;
    execute replace(d, antes, despues);
  end if;
end $$;
