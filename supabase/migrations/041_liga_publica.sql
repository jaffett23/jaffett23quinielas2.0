-- 041 · La página pública de cada liga
-- El sitio tiene seis páginas sin sesión (/quiniela-nfl, /quiniela-liga-mx…) que enseñan la
-- jornada en curso de una liga. Ligas, jornadas, partidos y equipos ya son de lectura pública;
-- lo que no lo es son las predicciones. `liga_publica(clave)` lo junta todo en una llamada y
-- añade UNA cosa que anon no puede leer: lo que puso Pronos, la cuenta del modelo.
--   · El marcador de Pronos sale solo de un partido que ya empezó (inicia_en <= now()): la
--     misma regla con la que `predicciones` deja ver lo ajeno. Antes de eso va nulo.
--   · No sale ningún otro jugador: ni usuarios, ni puntos, ni tablas (decisión del 4 de
--     diciembre de 2026, docs/etapa-5/decisiones.md).
--   · Una clave que no existe o una liga apagada devuelven null.

do $$ begin
  if to_regprocedure('public.jornada_en_curso(integer)') is null or to_regprocedure('public.pronos_id()') is null then
    raise exception 'Proyecto equivocado: faltan jornada_en_curso o pronos_id. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.liga_publica(p_clave text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with l as (
    select l.id, l.clave, l.nombre, d.clave as deporte, d.marcador_max
    from public.ligas l join public.deportes d on d.id = l.deporte_id
    where l.clave = p_clave and l.activa
  ), t as (
    select t.id, t.nombre from public.temporadas t join l on l.id = t.liga_id where t.vigente order by t.inicia desc limit 1
  ), j as (
    select j.id, j.numero, j.nombre, j.tipo from public.jornadas j where j.id = (select public.jornada_en_curso(t.id) from t)
  )
  select jsonb_build_object(
    'clave', l.clave, 'nombre', l.nombre, 'deporte', l.deporte, 'marcador_max', l.marcador_max,
    'temporada', (select t.nombre from t),
    'jornada', (select jsonb_build_object('numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) from j),
    'ahora', now(),
    'partidos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'inicia_en', p.inicia_en, 'estatus', p.estatus, 'minuto', p.minuto,
        'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante,
        'empezo', p.inicia_en <= now(),
        'local', jsonb_build_object('abr', el.abreviatura, 'nombre', el.nombre_corto, 'c1', el.color_primario, 'c2', el.color_secundario),
        'visitante', jsonb_build_object('abr', ev.abreviatura, 'nombre', ev.nombre_corto, 'c1', ev.color_primario, 'c2', ev.color_secundario),
        'pronos', case when p.inicia_en <= now() and pr.partido_id is not null
                       then jsonb_build_object('local', pr.local, 'visitante', pr.visitante) end
      ) order by p.inicia_en, p.id)
      from public.partidos p
      join public.equipos el on el.id = p.local_id
      join public.equipos ev on ev.id = p.visitante_id
      left join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = (select public.pronos_id())
      where p.jornada_id = (select j.id from j) and p.estatus <> 'cancelado'
    ), '[]'::jsonb)
  ) from l;
$$;
revoke all on function public.liga_publica(text) from public;
grant execute on function public.liga_publica(text) to anon, authenticated, service_role;

select has_function_privilege('anon', 'public.liga_publica(text)', 'execute') as anon_puede,
       public.liga_publica('no-existe') is null as clave_falsa_es_null,
       (select count(*) from public.ligas l where l.activa and public.liga_publica(l.clave) -> 'jornada' ->> 'nombre' is not null) as ligas_con_jornada,
       not exists (select 1 from public.ligas l, jsonb_array_elements(public.liga_publica(l.clave) -> 'partidos') x
                   where l.activa and not (x ->> 'empezo')::boolean and x -> 'pronos' <> 'null'::jsonb) as pronos_solo_al_empezar;
