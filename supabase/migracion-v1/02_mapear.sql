-- Migración de la v1 · 2 · Mapear
-- Empareja lo de la v1 (ESPN) con lo de la v2 (API-Sports) sin escribir nada fuera de migracion_v1.
--
-- Equipos, por votos: dos partidos de la misma liga a menos de 3 horas se votan sus equipos
-- (local con local, visitante con visitante); si además tienen el mismo marcador, el voto vale 3.
-- Gana el candidato con al menos el doble de votos que el segundo. En el ensayo del 2 de diciembre
-- de 2026 el ganador sacó unas tres veces los votos del segundo en las seis ligas: 146 equipos,
-- ninguno repetido.
-- Partidos: los mismos dos equipos, el más cercano en el tiempo (un aplazado puede estar lejos).
-- Jornadas: cada periodo de la v1 va a la jornada de la v2 donde cayó la mayoría de sus partidos.
-- Personas: misma cuenta si el correo coincide (fusión), Claudini23 va a la IA de la v2 (Pronos23,
-- decidido por Braulio el 2 de diciembre de 2026), y una cuenta sin perfil o con un usuario que ya
-- existe en la v2 y sin predicciones se queda fuera.
do $$ begin
  if (select count(*) from public.ligas where clave = 'serie-a') = 0 then raise exception 'Este no es el proyecto de la v2'; end if;
end $$;

create or replace view migracion_v1.v_partidos as
select (c.fila->>'id')::bigint id, (c.fila->>'periodo_id')::bigint periodo_id, (c.fila->>'local_id')::bigint local_id, (c.fila->>'visitante_id')::bigint visitante_id,
  (c.fila->>'kickoff_utc')::timestamptz kickoff, c.fila->>'estatus' estatus, (c.fila->>'marcador_local')::int gl, (c.fila->>'marcador_visitante')::int gv,
  t.fila->>'deporte_slug' deporte, t.fila->>'clave' temporada, pe.fila->>'tipo' tipo,
  case t.fila->>'deporte_slug' when 'seriea' then 'serie-a' when 'ligue1' then null else t.fila->>'deporte_slug' end liga_clave
from migracion_v1.copia c
join migracion_v1.copia pe on pe.tabla = 'public.periodos' and (pe.fila->>'id')::bigint = (c.fila->>'periodo_id')::bigint
join migracion_v1.copia t on t.tabla = 'public.temporadas' and (t.fila->>'id')::bigint = (pe.fila->>'temporada_id')::bigint
where c.tabla = 'public.partidos';

create or replace function migracion_v1.mapear() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  drop table if exists migracion_v1.votos_equipo, migracion_v1.mapa_equipos, migracion_v1.mapa_partidos, migracion_v1.mapa_jornadas, migracion_v1.mapa_usuarios;

  create table migracion_v1.votos_equipo as
  with pares as (
    select m1.liga_clave, m1.local_id a1, m1.visitante_id b1, p.local_id a2, p.visitante_id b2,
      case when m1.gl = p.goles_local and m1.gv = p.goles_visitante then 3 else 1 end peso
    from migracion_v1.v_partidos m1 join public.ligas l on l.clave = m1.liga_clave
    join public.partidos p on p.liga_id = l.id and abs(extract(epoch from p.inicia_en - m1.kickoff)) <= 3 * 3600
  )
  select liga_clave, v1, v2, sum(peso) votos from (
    select liga_clave, a1 v1, a2 v2, peso from pares union all select liga_clave, b1, b2, peso from pares) x
  group by 1, 2, 3;

  create table migracion_v1.mapa_equipos as
  select liga_clave, v1, v2, votos from (
    select v.*, rank() over (partition by liga_clave, v1 order by votos desc) rk,
           coalesce(lead(votos) over (partition by liga_clave, v1 order by votos desc), 0) segundo
    from migracion_v1.votos_equipo v) x
  where rk = 1 and votos >= 2 * segundo;
  alter table migracion_v1.mapa_equipos add primary key (v1);

  create table migracion_v1.mapa_partidos as
  select distinct on (m.id) m.id v1, p.id v2, p.jornada_id, round(abs(extract(epoch from p.inicia_en - m.kickoff)) / 3600.0, 1) horas,
    (m.gl is not distinct from p.goles_local and m.gv is not distinct from p.goles_visitante) mismo_marcador
  from migracion_v1.v_partidos m
  join migracion_v1.mapa_equipos a on a.v1 = m.local_id
  join migracion_v1.mapa_equipos b on b.v1 = m.visitante_id
  join public.partidos p on p.local_id = a.v2 and p.visitante_id = b.v2
  order by m.id, abs(extract(epoch from p.inicia_en - m.kickoff));
  alter table migracion_v1.mapa_partidos add primary key (v1);

  create table migracion_v1.mapa_jornadas as
  select distinct on (m.periodo_id) m.periodo_id v1, mp.jornada_id v2, count(*) partidos
  from migracion_v1.v_partidos m join migracion_v1.mapa_partidos mp on mp.v1 = m.id
  group by m.periodo_id, mp.jornada_id
  order by m.periodo_id, count(*) desc;
  alter table migracion_v1.mapa_jornadas add primary key (v1);

  create table migracion_v1.mapa_usuarios as
  with u as (
    select (a.fila->>'id')::uuid id, lower(a.fila->>'email') correo, p.fila perfil,
      (select count(*) from migracion_v1.copia x where x.tabla = 'public.predicciones' and (x.fila->>'usuario_id')::uuid = (a.fila->>'id')::uuid) preds
    from migracion_v1.copia a left join migracion_v1.copia p on p.tabla = 'public.perfiles' and (p.fila->>'id')::uuid = (a.fila->>'id')::uuid
    where a.tabla = 'auth.users'
  )
  select u.id v1,
    case when u.perfil is null then null
         when u.perfil->>'username' = 'Claudini23' then public.pronos_id()
         when v2c.id is not null then v2c.id
         when v2u.id is not null then null
         else u.id end v2,
    case when u.perfil is null then 'omitida'
         when u.perfil->>'username' = 'Claudini23' then 'fusion'
         when v2c.id is not null then 'fusion'
         when v2u.id is not null then 'omitida'
         else 'nueva' end modo,
    case when u.perfil is null then 'registro sin terminar'
         when u.perfil->>'username' = 'Claudini23' then 'la IA de la v1 pasa a la IA de la v2'
         when v2c.id is not null then 'mismo correo en la v2'
         when v2u.id is not null then 'el usuario ya existe en la v2 y la cuenta no tiene predicciones'
         else '' end motivo,
    u.preds, u.perfil->>'username' usuario
  from u
  left join auth.users v2c on lower(v2c.email) = u.correo and u.correo is not null
  left join public.perfiles v2u on lower(v2u.usuario::text) = lower(u.perfil->>'username');
  alter table migracion_v1.mapa_usuarios add primary key (v1);

  if exists (select 1 from migracion_v1.mapa_usuarios where modo = 'omitida' and preds > 0) then
    raise exception 'Hay una cuenta con predicciones que se quedaría fuera: %',
      (select string_agg(usuario, ', ') from migracion_v1.mapa_usuarios where modo = 'omitida' and preds > 0);
  end if;

  with pr as (select (fila->>'partido_id')::bigint pid from migracion_v1.copia where tabla = 'public.predicciones')
  select jsonb_build_object(
    'equipos', (select count(*) from migracion_v1.mapa_equipos),
    'equipos_repetidos', (select count(*) from (select v2 from migracion_v1.mapa_equipos group by v2 having count(*) > 1) d),
    'predicciones', (select count(*) from pr),
    'predicciones_mapeadas', (select count(*) from pr join migracion_v1.mapa_partidos mp on mp.v1 = pr.pid),
    'predicciones_ligue1', (select count(*) from pr join migracion_v1.v_partidos m on m.id = pr.pid where m.deporte = 'ligue1'),
    'partidos_lejos', (select count(distinct mp.v1) from pr join migracion_v1.mapa_partidos mp on mp.v1 = pr.pid where mp.horas > 3 or not mp.mismo_marcador),
    'periodos', (select count(*) from migracion_v1.mapa_jornadas),
    'usuarios', (select jsonb_object_agg(modo, n) from (select modo, count(*) n from migracion_v1.mapa_usuarios group by 1) x)
  ) into r;
  return r;
end;
$$;
revoke all on function migracion_v1.mapear() from public, anon, authenticated;

select migracion_v1.mapear();
