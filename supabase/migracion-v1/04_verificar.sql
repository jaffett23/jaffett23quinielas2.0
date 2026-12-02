-- Migración de la v1 · 4 · Verificar
-- Compara lo migrado contra la copia de la v1: mismas personas, mismas predicciones y los mismos
-- puntos, partido por partido, calculados ahora por el motor de la v2. Una diferencia no es un
-- error en sí: puede ser un marcador que la v1 y API-Sports no tienen igual. Por eso se lista
-- cada una con los dos marcadores.
create or replace function migracion_v1.verificar() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  with v1 as (
    select mu.v2 usuario, mp.v2 partido, (c.fila->>'pts_total')::int pts
    from migracion_v1.copia c
    join migracion_v1.mapa_usuarios mu on mu.v1 = (c.fila->>'usuario_id')::uuid and mu.v2 is not null
    join migracion_v1.mapa_partidos mp on mp.v1 = (c.fila->>'partido_id')::bigint
    where c.tabla = 'public.puntajes_partido'
  ),
  v2 as (
    select pp.usuario_id usuario, pp.partido_id partido, pp.total::int pts
    from public.puntajes_partido pp
    where exists (select 1 from migracion_v1.mapa_partidos mp where mp.v2 = pp.partido_id)
      and exists (select 1 from migracion_v1.mapa_usuarios mu where mu.v2 = pp.usuario_id)
      and exists (select 1 from v1 where v1.usuario = pp.usuario_id and v1.partido = pp.partido_id)
  ),
  dif as (
    select coalesce(v1.usuario, v2.usuario) usuario, coalesce(v1.partido, v2.partido) partido, v1.pts p1, v2.pts p2
    from v1 full join v2 on v2.usuario = v1.usuario and v2.partido = v1.partido
    where v1.pts is distinct from v2.pts
  ),
  por_persona as (
    select p.usuario, l.clave liga, sum(v1.pts) v1, (select sum(x.pts) from v2 x join public.partidos y on y.id = x.partido where x.usuario = v1.usuario and y.liga_id = l.id) v2
    from v1 join public.partidos pa on pa.id = v1.partido join public.ligas l on l.id = pa.liga_id join public.perfiles p on p.id = v1.usuario
    group by p.usuario, v1.usuario, l.id, l.clave
  )
  select jsonb_build_object(
    'cuentas_v1', (select count(*) from migracion_v1.mapa_usuarios),
    'cuentas_en_v2', (select count(*) from migracion_v1.mapa_usuarios mu join public.perfiles p on p.id = mu.v2),
    'predicciones_v1', (select count(*) from migracion_v1.copia c join migracion_v1.mapa_partidos mp on mp.v1 = (c.fila->>'partido_id')::bigint
                         join migracion_v1.mapa_usuarios mu on mu.v1 = (c.fila->>'usuario_id')::uuid and mu.v2 is not null where c.tabla = 'public.predicciones'),
    'predicciones_en_v2', (select count(*) from public.predicciones p where exists (select 1 from migracion_v1.mapa_usuarios mu where mu.v2 = p.usuario_id)
                            and exists (select 1 from migracion_v1.mapa_partidos mp where mp.v2 = p.partido_id)),
    'predicciones_distintas', (select count(*) from migracion_v1.copia c
        join migracion_v1.mapa_partidos mp on mp.v1 = (c.fila->>'partido_id')::bigint
        join migracion_v1.mapa_usuarios mu on mu.v1 = (c.fila->>'usuario_id')::uuid and mu.v2 is not null
        join public.predicciones p on p.usuario_id = mu.v2 and p.partido_id = mp.v2
        where c.tabla = 'public.predicciones' and (p.local, p.visitante) is distinct from ((c.fila->>'pred_local')::smallint, (c.fila->>'pred_visitante')::smallint)),
    'puntos_v1', (select sum(pts) from v1),
    'puntos_v2', (select sum(pts) from v2),
    'partidos_con_diferencia', (select count(distinct partido) from dif),
    'diferencias', (select jsonb_agg(x) from (
        select l.clave liga, el.nombre_corto || ' ' || coalesce(pa.goles_local::text, '·') || '–' || coalesce(pa.goles_visitante::text, '·') || ' ' || ev.nombre_corto partido_v2,
               (select coalesce(m.gl::text, '·') || '–' || coalesce(m.gv::text, '·') || ' ' || m.estatus from migracion_v1.mapa_partidos mp join migracion_v1.v_partidos m on m.id = mp.v1 where mp.v2 = d.partido limit 1) marcador_v1,
               pa.estatus estatus_v2, count(*) personas, sum(coalesce(d.p1, 0)) puntos_v1, sum(coalesce(d.p2, 0)) puntos_v2
        from dif d join public.partidos pa on pa.id = d.partido join public.ligas l on l.id = pa.liga_id
        join public.equipos el on el.id = pa.local_id join public.equipos ev on ev.id = pa.visitante_id
        group by 1, 2, 3, 4 order by 1, 2) x),
    'por_persona', (select jsonb_agg(x order by x.v1 desc) from (select usuario, sum(v1) v1, sum(v2) v2 from por_persona group by 1) x)
  ) into r;
  return r;
end;
$$;
revoke all on function migracion_v1.verificar() from public, anon, authenticated;

select migracion_v1.verificar();
