-- 057 · Grupos de Último en pie: temporada, elección propia y modo Difícil
--
-- Decidido por Braulio el 11 de diciembre de 2026 (docs/etapa-6/decisiones.md §7, artefacto 55):
--   · Un grupo de Último en pie se crea para una EDICIÓN: la en curso (como hoy, con sus jornadas
--     de arranque) o la SIGUIENTE, aunque su calendario todavía no exista. Nada más lejos (D2).
--     La temporada futura la da de alta el panel, a mano, como «anunciada» (D3): una fila de
--     `temporadas` con su nombre exacto y fecha aproximada, sin jornadas. La ingesta la reconoce
--     por el nombre y la llena; al crear sus ediciones, los grupos que la esperaban arrancan solos
--     en la primera jornada de su edición.
--   · ELECCIÓN del grupo: 'general' (lo de hoy: la elección del país, vidas desde el arranque) o
--     'propia' (una elección aparte por jornada, solo en ese grupo, con sus vidas y sus usados).
--     Con elección propia no hay Pronos (D8) y «De visita» no paga (D7): las elecciones propias
--     viven en su tabla, `uep_elecciones_grupo`, y nada de lo que lee `uep_elecciones` las ve.
--   · DIFICULTAD: 'normal' (el usado se apaga) o 'dificil', solo con elección propia:
--       - nada se apaga; repetir un equipo del ciclo es un «repetido»;
--       - el repetido NO juega: cuesta una vida cuando empieza su partido, gane o pierda (D4);
--       - la jornada siguiente queda vetado el FAVORITO DISPONIBLE: de los equipos que juegan y
--         aún puedes usar, el más probable de ganar según el proveedor; sin probabilidad, el mejor
--         lugar en la tabla; al final, el id menor (D5). Se fija al empezar el partido del repetido
--         y no se mueve (D6). Si es el único libre, no aplica.
--       - Memoria: la pantalla no marca usados y el historial del grupo se esconde: nadie ve
--         elecciones de jornadas cerradas, ni las propias (Braulio, 11 dic, 12:24 CDMX). Las de la
--         jornada en juego se ven como siempre (lo ajeno al empezar el partido).
--   · La liga, la temporada, la elección y la dificultad son fijas después de crear el grupo.
-- La regla vive también en packages/reglas/src/grupo-uep.ts, con sus pruebas: si cambia una,
-- cambia la otra. Idempotente. Los grupos de hoy quedan 'general' y 'normal', sin cambio.

do $$ begin
  if to_regprocedure('public.grupo_uep(uuid, integer)') is null or to_regprocedure('public.uep_elegir_por(uuid, bigint, integer)') is null
     or to_regprocedure('public.grupo_candados(uuid)') is null or to_regprocedure('public.calificar()') is null
     or to_regprocedure('public.admin_mover_partido(bigint, integer, text)') is null or to_regclass('public.uep_ediciones') is null then
    raise exception 'Proyecto equivocado: faltan grupo_uep (017), grupo_candados (018), uep_elegir_por (045), calificar (009) o admin_mover_partido (026). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. El grupo sabe su temporada, su elección y su dificultad ─────────────────

alter table public.grupos add column if not exists temporada_id integer references public.temporadas;
alter table public.grupos add column if not exists edicion smallint;
alter table public.grupos add column if not exists uep_eleccion text not null default 'general';
alter table public.grupos add column if not exists uep_dificultad text not null default 'normal';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'grupos_uep_eleccion') then
    alter table public.grupos add constraint grupos_uep_eleccion check (uep_eleccion in ('general', 'propia'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'grupos_uep_dificultad') then
    alter table public.grupos add constraint grupos_uep_dificultad check (uep_dificultad in ('normal', 'dificil') and (uep_dificultad = 'normal' or uep_eleccion = 'propia'));
  end if;
end $$;

-- Los grupos de Último en pie de hoy: su temporada y su edición salen de su jornada de arranque.
update public.grupos g set temporada_id = j.temporada_id,
  edicion = (select ed.numero from public.uep_ediciones ed where ed.id = public.uep_edicion_de_jornada(j.id))
from public.jornadas j
where j.id = g.arranca_jornada_id and g.modalidad = 'ultimo_en_pie' and g.temporada_id is null;

-- ── 2. Las elecciones propias y los vetos ─────────────────────────────────────

create table if not exists public.uep_elecciones_grupo (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos on delete cascade,
  usuario_id uuid not null references public.perfiles on delete cascade,
  jornada_id integer not null references public.jornadas,
  partido_id bigint not null references public.partidos,
  equipo_id integer not null references public.equipos,
  ciclo smallint not null default 1,
  repetida boolean not null default false,
  anulada boolean not null default false,
  resultado text check (resultado in ('gano', 'fallo')),
  creado_en timestamptz not null default now()
);
create unique index if not exists uep_grupo_una_por_jornada on public.uep_elecciones_grupo (grupo_id, usuario_id, jornada_id) where not anulada;
create index if not exists uep_grupo_partido on public.uep_elecciones_grupo (partido_id);
alter table public.uep_elecciones_grupo enable row level security;
revoke all on table public.uep_elecciones_grupo from public, anon, authenticated;
drop trigger if exists frenar_suspendidos on public.uep_elecciones_grupo;
create trigger frenar_suspendidos before insert on public.uep_elecciones_grupo for each row execute function public.frenar_suspendidos();

create table if not exists public.uep_vetos (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos on delete cascade,
  usuario_id uuid not null references public.perfiles on delete cascade,
  jornada_id integer not null references public.jornadas,
  equipo_id integer not null references public.equipos,
  eleccion_id bigint not null unique references public.uep_elecciones_grupo on delete cascade,
  creado_en timestamptz not null default now(),
  unique (grupo_id, usuario_id, jornada_id)
);
alter table public.uep_vetos enable row level security;
revoke all on table public.uep_vetos from public, anon, authenticated;

-- ── 3. Piezas ─────────────────────────────────────────────────────────────────

-- Las jornadas (por número) que cuenta un grupo: de su arranque al final de su edición.
create or replace function public.uep_grupo_rango(p_grupo uuid)
returns table (temporada_id integer, desde smallint, hasta smallint)
language sql stable security definer set search_path = '' as $$
  select g.temporada_id, ja.numero,
         coalesce((select ed.ultima from public.uep_ediciones ed where ed.temporada_id = g.temporada_id and ed.numero = g.edicion), 999)::smallint
  from public.grupos g join public.jornadas ja on ja.id = g.arranca_jornada_id
  where g.id = p_grupo;
$$;

-- Vidas de una elección propia: 5, menos los fallos, los repetidos ya empezados y las jornadas
-- cerradas sin elección, de `p_desde` al final de la edición del grupo. El repetido no juega:
-- ni su fallo ni sus goles cuentan.
create or replace function public.uep_vidas_grupo(p_grupo uuid, p_usuario uuid, p_desde smallint)
returns table (vidas integer, diferencia integer)
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.uep_grupo_rango(p_grupo)),
  el as (
    select e.*, j.numero, p.inicia_en, p.estatus, p.local_id, p.goles_local, p.goles_visitante
    from public.uep_elecciones_grupo e join public.jornadas j on j.id = e.jornada_id join public.partidos p on p.id = e.partido_id
    cross join r
    where e.grupo_id = p_grupo and e.usuario_id = p_usuario and not e.anulada and j.numero between p_desde and r.hasta
  )
  select greatest(0, 5 - x.fallos - x.repetidas - x.sin)::int, x.dif::int from (
    select
      (select count(*) from el where not el.repetida and el.resultado = 'fallo') as fallos,
      (select count(*) from el where el.repetida and (el.inicia_en <= now() or el.estatus <> 'programado')) as repetidas,
      (select count(*) from public.jornadas j cross join r
        where j.temporada_id = r.temporada_id and j.tipo = 'regular' and j.numero between p_desde and r.hasta
          and exists (select 1 from public.partidos p where p.jornada_id = j.id)
          and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.inicia_en > now() and p.estatus <> 'cancelado')
          and not exists (select 1 from el where el.jornada_id = j.id)) as sin,
      (select coalesce(sum(case when el.equipo_id = el.local_id then el.goles_local - el.goles_visitante else el.goles_visitante - el.goles_local end), 0)
         from el where not el.repetida and el.resultado is not null) as dif
  ) x;
$$;

-- Las vidas de alguien en un grupo, sea cual sea su elección.
create or replace function public.uep_vidas_en_grupo(p_grupo uuid, p_usuario uuid, p_desde smallint)
returns table (vidas integer, diferencia integer)
language plpgsql stable security definer set search_path = '' as $$
declare v_g public.grupos%rowtype;
begin
  select * into v_g from public.grupos where id = p_grupo;
  if not found or p_desde is null then return; end if;
  if v_g.uep_eleccion = 'propia' then
    return query select * from public.uep_vidas_grupo(p_grupo, p_usuario, p_desde);
  else
    return query select * from public.uep_vidas_desde(p_usuario, coalesce(v_g.temporada_id, (select ja.temporada_id from public.jornadas ja where ja.id = v_g.arranca_jornada_id)), p_desde);
  end if;
end;
$$;

-- Las elecciones que cuentan en un grupo (para los candados de 018): las del país o las propias.
create or replace function public.uep_elecciones_de(p_grupo uuid)
returns table (usuario_id uuid, jornada_id integer, temporada_id integer, anulada boolean)
language sql stable security definer set search_path = '' as $$
  select e.usuario_id, e.jornada_id, e.temporada_id, e.anulada
  from public.grupos g join public.grupo_miembros m on m.grupo_id = g.id
  join public.uep_elecciones e on e.usuario_id = m.usuario_id
  where g.id = p_grupo and g.uep_eleccion = 'general'
  union all
  select e.usuario_id, e.jornada_id, j.temporada_id, e.anulada
  from public.uep_elecciones_grupo e join public.jornadas j on j.id = e.jornada_id
  join public.grupos g on g.id = e.grupo_id and g.uep_eleccion = 'propia'
  where e.grupo_id = p_grupo;
$$;

-- El ciclo en curso de alguien en un grupo propio y los equipos que ya usó en él.
create or replace function public.uep_usados_grupo(p_grupo uuid, p_usuario uuid)
returns table (ciclo smallint, usados integer[])
language sql stable security definer set search_path = '' as $$
  with c as (select coalesce(max(e.ciclo), 1)::smallint as ciclo from public.uep_elecciones_grupo e
             where e.grupo_id = p_grupo and e.usuario_id = p_usuario and not e.anulada)
  select c.ciclo, coalesce(array_agg(distinct e.equipo_id) filter (where e.id is not null), '{}')
  from c left join public.uep_elecciones_grupo e on e.grupo_id = p_grupo and e.usuario_id = p_usuario and not e.anulada and e.ciclo = c.ciclo
  group by c.ciclo;
$$;

-- El favorito disponible que veta un repetido: en la jornada siguiente de su edición, entre los
-- equipos que juegan y no se han usado en el ciclo (si no queda ninguno, todos), el de mayor
-- probabilidad de ganar del proveedor; luego el mejor lugar de la tabla; luego el id menor.
-- Null si queda un solo libre o no hay jornada siguiente. Gemelo de `favoritoDisponible`.
create or replace function public.uep_veto_calcular(p_eleccion bigint)
returns table (jornada_id integer, equipo_id integer)
language sql stable security definer set search_path = '' as $$
  with e as (
    select x.*, j.numero, j.temporada_id from public.uep_elecciones_grupo x join public.jornadas j on j.id = x.jornada_id
    where x.id = p_eleccion and x.repetida and not x.anulada
  ),
  sig as (
    select j.id from e cross join lateral public.uep_grupo_rango(e.grupo_id) r
    join public.jornadas j on j.temporada_id = e.temporada_id and j.tipo = 'regular' and j.numero = e.numero + 1 and j.numero <= r.hasta
  ),
  lados as (
    select l.equipo, l.prob from sig join public.partidos p on p.jornada_id = sig.id and p.estatus <> 'cancelado'
    left join public.partido_contexto c on c.partido_id = p.id
    cross join lateral (values (p.local_id, c.prob_local), (p.visitante_id, c.prob_visitante)) as l(equipo, prob)
  ),
  usados as (
    select u.equipo_id from e join public.uep_elecciones_grupo u
      on u.grupo_id = e.grupo_id and u.usuario_id = e.usuario_id and u.ciclo = e.ciclo and not u.anulada
  ),
  libres0 as (select * from lados where equipo not in (select equipo_id from usados)),
  libres as (select * from libres0 union all select * from lados where not exists (select 1 from libres0))
  select (select id from sig), l.equipo
  from libres l
  left join public.posiciones_temporada((select temporada_id from e)) pos on pos.equipo_id = l.equipo
  where (select count(*) from libres) > 1
  order by coalesce(l.prob, -1) desc, pos.puesto nulls last, l.equipo
  limit 1;
$$;

-- Fija los vetos de los repetidos cuyo partido ya empezó. Idempotente; lo llaman `calificar`
-- (cada corrida de la ingesta) y elegir.
create or replace function public.uep_fijar_vetos()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.uep_vetos (grupo_id, usuario_id, jornada_id, equipo_id, eleccion_id)
  select e.grupo_id, e.usuario_id, v.jornada_id, v.equipo_id, e.id
  from public.uep_elecciones_grupo e join public.partidos p on p.id = e.partido_id
  cross join lateral public.uep_veto_calcular(e.id) v
  where e.repetida and not e.anulada and (p.inicia_en <= now() or p.estatus <> 'programado')
    and not exists (select 1 from public.uep_vetos x where x.eleccion_id = e.id)
    and v.equipo_id is not null
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- El vetado de alguien en una jornada: el guardado, o el que saldrá de un repetido ya empezado
-- de la jornada anterior (por si la ingesta todavía no corre).
create or replace function public.uep_veto_de(p_grupo uuid, p_usuario uuid, p_jornada integer)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select v.equipo_id from public.uep_vetos v where v.grupo_id = p_grupo and v.usuario_id = p_usuario and v.jornada_id = p_jornada),
    (select c.equipo_id from public.uep_elecciones_grupo e join public.partidos p on p.id = e.partido_id
       cross join lateral public.uep_veto_calcular(e.id) c
       where e.grupo_id = p_grupo and e.usuario_id = p_usuario and e.repetida and not e.anulada
         and (p.inicia_en <= now() or p.estatus <> 'programado') and c.jornada_id = p_jornada
       limit 1));
$$;

-- Resuelve las elecciones propias: resultado al terminar su partido, anuladas si se cancela o se
-- pospone, y los vetos. Lo llama `calificar` en cada corrida.
create or replace function public.uep_grupos_resolver()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.uep_elecciones_grupo e set resultado = case
      when (case when e.equipo_id = p.local_id then p.goles_local - p.goles_visitante else p.goles_visitante - p.goles_local end) > 0 then 'gano'
      else 'fallo' end
  from public.partidos p
  where p.id = e.partido_id and p.estatus = 'final' and not e.anulada and e.resultado is null;
  get diagnostics n = row_count;
  update public.uep_elecciones_grupo e set anulada = true
  from public.partidos p where p.id = e.partido_id and p.estatus in ('cancelado', 'pospuesto') and not e.anulada and e.resultado is null;
  delete from public.uep_vetos v using public.uep_elecciones_grupo e where e.id = v.eleccion_id and e.anulada;
  perform public.uep_fijar_vetos();
  return n;
end;
$$;

-- ── 4. Lo de hoy: solo los grupos GENERALES salvan a alguien en el país ───────

create or replace function public.uep_vivo_en_grupo(p_usuario uuid, p_temporada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.grupo_miembros m
    join public.grupos g on g.id = m.grupo_id and g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is not null and g.uep_eleccion = 'general'
    join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada
    cross join lateral public.uep_desde_en_grupo(g.id, p_usuario) d
    cross join lateral public.uep_vidas_desde(p_usuario, p_temporada, d.desde) v
    where m.usuario_id = p_usuario and v.vidas > 0);
$$;

create or replace function public.uep_desde_grupos(p_usuario uuid, p_temporada integer)
returns smallint language sql stable security definer set search_path = '' as $$
  select min(d.desde) from public.grupo_miembros m
  join public.grupos g on g.id = m.grupo_id and g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is not null and g.uep_eleccion = 'general'
  join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada
  cross join lateral public.uep_desde_en_grupo(g.id, p_usuario) d
  cross join lateral public.uep_vidas_desde(p_usuario, p_temporada, d.desde) v
  where m.usuario_id = p_usuario and v.vidas > 0;
$$;

create or replace function public.uep_pronos_vivo_en_grupo(p_temporada integer, p_numero smallint)
returns boolean
language sql stable security definer set search_path = '' as $$
  select public.pronos_id() is not null and exists (
    select 1 from public.grupos g
    join public.jornadas ja on ja.id = g.arranca_jornada_id and ja.temporada_id = p_temporada and ja.numero <= p_numero
    cross join lateral public.uep_vidas_desde(public.pronos_id(), p_temporada, ja.numero) v
    where g.modalidad = 'ultimo_en_pie' and g.con_ia and g.uep_eleccion = 'general' and g.arranca_jornada_id is not null and v.vidas > 0);
$$;

-- ── 5. Crear: qué temporadas se ofrecen y el grupo ─────────────────────────────

-- La temporada anunciada, desde el panel (D3). El nombre tiene que ser EXACTO al que usará la
-- ingesta («Clausura 2027», «2027-28», «2027»): es como la reconoce al llegar el calendario.
create or replace function public.anunciar_temporada(p_liga text, p_nombre text, p_inicia date, p_motivo text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_liga smallint; v_id integer;
begin
  select id into v_liga from public.ligas where clave = p_liga and 'ultimo_en_pie' = any (modalidades);
  if not found then raise exception 'liga_sin_ultimo_en_pie'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) not between 4 and 30 then raise exception 'nombre_invalido'; end if;
  if p_inicia is null or p_inicia <= current_date or p_inicia > current_date + 400 then raise exception 'fecha_invalida'; end if;
  select id into v_id from public.temporadas where liga_id = v_liga and nombre = trim(p_nombre);
  if v_id is null then
    insert into public.temporadas (liga_id, nombre, inicia) values (v_liga, trim(p_nombre), p_inicia) returning id into v_id;
  elsif exists (select 1 from public.jornadas where temporada_id = v_id) then
    raise exception 'temporada_con_calendario';
  else
    update public.temporadas set inicia = p_inicia where id = v_id;
  end if;
  perform public.admin_anotar(v_yo, 'temporada_anunciada', v_motivo, jsonb_build_object('liga', p_liga, 'nombre', trim(p_nombre), 'inicia', p_inicia));
  return v_id;
end;
$$;

-- Las ediciones que se ofrecen al crear un grupo de Último en pie (D2). Gemelo de
-- `temporadasParaCrear`: la en curso, si ya empezó y le quedan jornadas por empezar (con sus
-- jornadas de arranque, hasta cuatro, sin salirse de la edición), y la siguiente que no empieza.
create or replace function public.temporadas_para_grupo(p_liga text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with l as (select * from public.ligas where clave = p_liga and activa and 'ultimo_en_pie' = any (modalidades)),
  eds as (
    -- Las ediciones con calendario.
    select t.id as temporada_id, t.nombre, ed.numero as edicion, ed.primera, ed.ultima,
           (select min(p.inicia_en) from public.partidos p join public.jornadas j on j.id = p.jornada_id
             where j.temporada_id = t.id and j.tipo = 'regular' and j.numero between ed.primera and ed.ultima) as empieza,
           exists (select 1 from public.partidos p join public.jornadas j on j.id = p.jornada_id
             where j.temporada_id = t.id and j.tipo = 'regular' and j.numero between ed.primera and ed.ultima
               and p.estatus = 'programado' and p.inicia_en > now()) as quedan,
           true as calendario, null::date as aproximada
    from l join public.temporadas t on t.liga_id = l.id join public.uep_ediciones ed on ed.temporada_id = t.id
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
      'arranques', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'numero', a.numero, 'nombre', a.nombre, 'empieza', a.empieza) order by a.numero)
                             from (select j.id, j.numero, j.nombre, (select min(p.inicia_en) from public.partidos p where p.jornada_id = j.id) as empieza
                                   from public.jornadas j where j.temporada_id = c.temporada_id and j.tipo = 'regular' and j.numero between c.primera and c.ultima) a
                             where a.empieza > now() limit 4), '[]'::jsonb)) as o
    from en_curso c
    union all
    select 2, jsonb_build_object('tipo', 'siguiente', 'temporada_id', s.temporada_id, 'nombre', s.nombre, 'edicion', s.edicion,
      'ediciones', (select uep_ediciones from l), 'primera', s.primera, 'ultima', s.ultima, 'empieza', coalesce(s.empieza, s.aproximada::timestamptz),
      'calendario', s.calendario, 'arranques', '[]'::jsonb)
    from siguiente s
  ) x;
$$;

-- Crear. Misma puerta para la app de hoy (que manda p_arranca) y para la nueva (temporada,
-- edición, elección y dificultad). La edición siguiente arranca en su primera jornada, o queda
-- en espera si su calendario no ha llegado.
drop function if exists public.crear_grupo(text, text, public.modalidad, boolean, integer);
create or replace function public.crear_grupo(
  p_nombre text, p_liga text, p_modalidad public.modalidad, p_publico boolean, p_arranca integer default null,
  p_temporada integer default null, p_edicion smallint default null, p_eleccion text default 'general', p_dificultad text default 'normal')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_liga smallint;
  v_id uuid; v_codigo text;
  v_temporada integer; v_edicion smallint; v_op jsonb;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) not between 3 and 40 then raise exception 'nombre_invalido'; end if;
  select id into v_liga from public.ligas where clave = p_liga and activa and p_modalidad = any (modalidades);
  if not found then raise exception 'modalidad_no_disponible'; end if;
  if p_modalidad = 'ultimo_en_pie' then
    if coalesce(p_eleccion, '') not in ('general', 'propia') or coalesce(p_dificultad, '') not in ('normal', 'dificil')
       or (p_dificultad = 'dificil' and p_eleccion <> 'propia') then raise exception 'reglas_invalidas'; end if;
    if p_arranca is not null then
      -- La edición en curso: una jornada regular de la temporada vigente que todavía no cierra.
      select j.temporada_id into v_temporada from public.jornadas j join public.temporadas t on t.id = j.temporada_id and t.vigente and t.liga_id = v_liga
      where j.id = p_arranca and j.tipo = 'regular'
        and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus = 'programado' and p.inicia_en > now());
      if not found then raise exception 'arranque_invalido'; end if;
      v_edicion := (select ed.numero from public.uep_ediciones ed where ed.id = public.uep_edicion_de_jornada(p_arranca));
    else
      -- La siguiente: tiene que ser la que se ofrece, nada más lejos.
      select o into v_op from jsonb_array_elements(public.temporadas_para_grupo(p_liga)) o
      where o->>'tipo' = 'siguiente' and (o->>'temporada_id')::int = p_temporada and (o->>'edicion')::smallint = p_edicion;
      if v_op is null then raise exception 'temporada_invalida'; end if;
      v_temporada := p_temporada; v_edicion := p_edicion;
      p_arranca := (select j.id from public.jornadas j where j.temporada_id = p_temporada and j.tipo = 'regular' and j.numero = (v_op->>'primera')::smallint);
    end if;
  else
    p_arranca := null; p_eleccion := 'general'; p_dificultad := 'normal';
  end if;
  insert into public.grupos (nombre, liga_id, modalidad, publico, admin_id, arranca_jornada_id, temporada_id, edicion, uep_eleccion, uep_dificultad, con_ia)
  values (trim(p_nombre), v_liga, p_modalidad, p_publico, v_yo, p_arranca, v_temporada, v_edicion, p_eleccion, p_dificultad, p_eleccion = 'general')
  returning id, codigo into v_id, v_codigo;
  insert into public.grupo_miembros (grupo_id, usuario_id) values (v_id, v_yo);
  insert into public.ligas_usuario (usuario_id, liga_id) values (v_yo, v_liga) on conflict do nothing;
  return jsonb_build_object('id', v_id, 'codigo', v_codigo);
end;
$$;

-- Pronos no entra a un grupo con elección propia (D8).
create or replace function public.editar_grupo(p_grupo uuid, p_nombre text default null, p_publico boolean default null, p_con_ia boolean default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_nombre is not null and char_length(trim(p_nombre)) not between 3 and 40 then raise exception 'nombre_invalido'; end if;
  if p_con_ia and exists (select 1 from public.grupos where id = p_grupo and uep_eleccion = 'propia') then raise exception 'pronos_solo_general'; end if;
  update public.grupos set nombre = coalesce(trim(p_nombre), nombre), publico = coalesce(p_publico, publico), con_ia = coalesce(p_con_ia, con_ia)
  where id = p_grupo and admin_id = (select auth.uid());
  if not found then raise exception 'no_administras'; end if;
end;
$$;

-- Las ediciones de las temporadas vigentes y de las que esperan grupos; y los grupos en espera
-- arrancan en la primera jornada de su edición en cuanto existe.
create or replace function public.uep_asegurar_todas()
returns integer
language plpgsql security definer set search_path = '' as $$
declare v record; n integer := 0;
begin
  for v in select t.id from public.temporadas t
           where t.vigente or exists (select 1 from public.grupos g where g.temporada_id = t.id and g.arranca_jornada_id is null and g.modalidad = 'ultimo_en_pie') loop
    perform public.uep_asegurar_ediciones(v.id); n := n + 1;
  end loop;
  update public.grupos g set arranca_jornada_id = j.id
  from public.uep_ediciones ed join public.jornadas j on j.temporada_id = ed.temporada_id and j.tipo = 'regular' and j.numero = ed.primera
  where g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null and ed.temporada_id = g.temporada_id and ed.numero = g.edicion;
  return n;
end;
$$;

-- ── 6. Elegir en un grupo propio ──────────────────────────────────────────────

create or replace function public.elegir_uep_grupo(p_grupo uuid, p_partido bigint, p_equipo integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_g public.grupos%rowtype;
  v_partido public.partidos%rowtype;
  v_numero smallint; v_temporada integer;
  v_desde smallint; v_hasta smallint;
  v_previa public.uep_elecciones_grupo%rowtype;
  v_ciclo smallint; v_usados integer[]; v_vetado integer; v_repetida boolean;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('ultimo_en_pie') then raise exception 'uep_cerrado'; end if;
  select * into v_g from public.grupos where id = p_grupo;
  if not found or v_g.modalidad <> 'ultimo_en_pie' then raise exception 'grupo_no_encontrado'; end if;
  if v_g.uep_eleccion <> 'propia' then raise exception 'grupo_general'; end if;
  if not exists (select 1 from public.grupo_miembros where grupo_id = p_grupo and usuario_id = v_yo) then raise exception 'no_eres_miembro'; end if;
  if v_g.arranca_jornada_id is null then raise exception 'grupo_en_espera'; end if;

  select * into v_partido from public.partidos where id = p_partido;
  if not found then raise exception 'partido_no_existe'; end if;
  if p_equipo not in (v_partido.local_id, v_partido.visitante_id) then raise exception 'equipo_no_juega'; end if;
  if v_partido.estatus <> 'programado' or now() >= v_partido.inicia_en then raise exception 'cerrado'; end if;

  select j.numero, j.temporada_id into v_numero, v_temporada from public.jornadas j where j.id = v_partido.jornada_id and j.tipo = 'regular';
  select d.desde into v_desde from public.uep_desde_en_grupo(p_grupo, v_yo) d;
  select r.hasta into v_hasta from public.uep_grupo_rango(p_grupo) r;
  if v_numero is null or v_temporada is distinct from v_g.temporada_id or v_numero < v_desde or v_numero > v_hasta then
    raise exception 'jornada_fuera_del_grupo';
  end if;

  perform public.uep_fijar_vetos();
  if (select x.vidas from public.uep_vidas_grupo(p_grupo, v_yo, v_desde) x) = 0 then raise exception 'eliminado'; end if;

  -- Cambiar de elección se puede hasta que empieza el partido de la anterior.
  select * into v_previa from public.uep_elecciones_grupo
  where grupo_id = p_grupo and usuario_id = v_yo and jornada_id = v_partido.jornada_id and not anulada for update;
  if found then
    if exists (select 1 from public.partidos p where p.id = v_previa.partido_id and p.inicia_en <= now()) then raise exception 'eleccion_ya_cerrada'; end if;
    delete from public.uep_elecciones_grupo where id = v_previa.id;
  end if;

  -- Si ya no queda ningún equipo libre entre los que faltan por jugar, el ciclo se reinicia.
  select u.ciclo, u.usados into v_ciclo, v_usados from public.uep_usados_grupo(p_grupo, v_yo) u;
  if not exists (
    select 1 from public.partidos p cross join lateral (values (p.local_id), (p.visitante_id)) as x(equipo_id)
    where p.jornada_id = v_partido.jornada_id and p.estatus = 'programado' and p.inicia_en > now() and x.equipo_id <> all (v_usados)
  ) then
    v_ciclo := v_ciclo + 1; v_usados := '{}';
  end if;

  v_vetado := public.uep_veto_de(p_grupo, v_yo, v_partido.jornada_id);
  if v_g.uep_dificultad = 'dificil' and p_equipo = v_vetado then raise exception 'equipo_vetado'; end if;
  v_repetida := p_equipo = any (v_usados);
  if v_repetida and v_g.uep_dificultad = 'normal' then raise exception 'equipo_repetido'; end if;

  insert into public.uep_elecciones_grupo (grupo_id, usuario_id, jornada_id, partido_id, equipo_id, ciclo, repetida)
  values (p_grupo, v_yo, v_partido.jornada_id, p_partido, p_equipo, v_ciclo, v_repetida);
end;
$$;

-- Tu tablero en un grupo: la jornada, tu elección, tus vidas, lo que no puedes tocar y el
-- castigo vigente. En Difícil no viajan los usados (Memoria): solo el vetado.
create or replace function public.uep_grupo_tablero(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.*, ja.numero as arranca from public.grupos g left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo and g.modalidad = 'ultimo_en_pie' and public.es_miembro(g.id)
  ),
  yo as (select (select auth.uid()) as id),
  r as (select * from public.uep_grupo_rango(p_grupo)),
  jor as (
    select coalesce(
      (select j.id from public.jornadas j, r where j.id = public.uep_jornada(r.temporada_id) and j.numero between r.desde and r.hasta),
      (select g.arranca_jornada_id from g where (select max(p.inicia_en) from public.partidos p where p.jornada_id = g.arranca_jornada_id) > now())) as id
  ),
  d as (select * from public.uep_desde_en_grupo(p_grupo, (select id from yo))),
  v as (select * from public.uep_vidas_en_grupo(p_grupo, (select id from yo), (select desde from d))),
  mia as (
    select e.*, p.inicia_en <= now() or p.estatus <> 'programado' as empezo from public.uep_elecciones_grupo e join public.partidos p on p.id = e.partido_id
    where e.grupo_id = p_grupo and e.usuario_id = (select id from yo) and e.jornada_id = (select id from jor) and not e.anulada
  ),
  u as (select * from public.uep_usados_grupo(p_grupo, (select id from yo))),
  veto as (
    select ve.jornada_id, ve.equipo_id, ve.creado_en, pe.equipo_id as repitio, jr.numero as jornada_repetido
    from public.uep_vetos ve join public.uep_elecciones_grupo pe on pe.id = ve.eleccion_id join public.jornadas jr on jr.id = pe.jornada_id
    where ve.grupo_id = p_grupo and ve.usuario_id = (select id from yo) and ve.jornada_id = (select id from jor)
  )
  select case when exists (select 1 from g) then jsonb_build_object(
    'eleccion', g.uep_eleccion, 'dificultad', g.uep_dificultad,
    'estado', case when g.arranca_jornada_id is null then 'en_espera' when coalesce((select vidas from v), 5) = 0 then 'fuera'
                   when (select id from jor) is null then 'terminado' else 'jugando' end,
    'temporada', (select jsonb_build_object('id', t.id, 'nombre', t.nombre, 'inicia', t.inicia) from public.temporadas t where t.id = g.temporada_id),
    'jornada_id', (select id from jor),
    'vidas', (select vidas from v), 'diferencia', (select diferencia from v), 'oficial', coalesce((select oficial from d), true),
    'elegido', (select jsonb_build_object('partido_id', mia.partido_id, 'equipo_id', mia.equipo_id,
                                          -- Memoria: el repetido se descubre al empezar su partido.
                                          'repetida', case when mia.empezo then mia.repetida else false end) from mia),
    'usados', case when g.uep_eleccion = 'propia' and g.uep_dificultad = 'normal' then
                coalesce((select jsonb_agg(jsonb_build_object('equipo_id', e.equipo_id, 'jornada', j.numero) order by j.numero)
                          from public.uep_elecciones_grupo e join public.jornadas j on j.id = e.jornada_id, u
                          where e.grupo_id = p_grupo and e.usuario_id = (select id from yo) and not e.anulada and e.ciclo = u.ciclo
                            and e.jornada_id <> coalesce((select id from jor), 0)), '[]'::jsonb) end,
    'vetado', case when g.uep_dificultad = 'dificil' then public.uep_veto_de(p_grupo, (select id from yo), (select id from jor)) end,
    'castigo', (select jsonb_build_object('repitio', veto.repitio, 'jornada', veto.jornada_repetido, 'vetado', veto.equipo_id) from veto)
  ) end
  from g;
$$;

-- ── 7. Leer el grupo ──────────────────────────────────────────────────────────

-- Último en pie de grupo: vidas desde el arranque y la elección de una jornada. Con elección
-- propia, sus elecciones; en Difícil, las de una jornada que ya no se juega no se ven.
create or replace function public.grupo_uep(p_grupo uuid, p_jornada integer default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.id, g.uep_eleccion, g.uep_dificultad, g.arranca_jornada_id is null as en_espera,
           coalesce(g.temporada_id, ja.temporada_id) as temporada_id,
           -- Antes de que arranque el grupo, su jornada es la de arranque, no la que se juega hoy.
           coalesce(p_jornada, (select j.id from public.jornadas j where j.id = public.uep_jornada(ja.temporada_id) and j.numero >= ja.numero), g.arranca_jornada_id) as jornada_id,
           coalesce((select j.id from public.jornadas j where j.id = public.uep_jornada(ja.temporada_id) and j.numero >= ja.numero), g.arranca_jornada_id) as actual
    from public.grupos g left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo and g.modalidad = 'ultimo_en_pie' and public.grupo_visible(g.id)
  ),
  el as (
    select e.usuario_id, e.partido_id, e.equipo_id, e.anulada from public.uep_elecciones e, g
    where g.uep_eleccion = 'general' and e.jornada_id = g.jornada_id and not e.anulada
    union all
    select e.usuario_id, e.partido_id, e.equipo_id, e.anulada from public.uep_elecciones_grupo e, g
    where g.uep_eleccion = 'propia' and e.grupo_id = g.id and e.jornada_id = g.jornada_id and not e.anulada
      -- Memoria: en Difícil, el historial no se ve; ni el propio.
      and (g.uep_dificultad = 'normal' or g.jornada_id = g.actual)
  ),
  filas as (
    select ge.id, ge.usuario, ge.es_ia, ge.semilla, d.oficial, d.desde, v.vidas, v.diferencia,
           el.partido_id as eleccion, p.inicia_en, p.estatus,
           (ge.id = (select auth.uid()) or p.inicia_en <= now()) as vis,
           eq.abreviatura, eq.color_primario, eq.color_secundario, eq.patron,
           case when el.equipo_id = p.local_id then p.goles_local else p.goles_visitante end as mios,
           case when el.equipo_id = p.local_id then p.goles_visitante else p.goles_local end as suyos, p.minuto
    from g cross join lateral public.grupo_gente(g.id) ge
    left join lateral public.uep_desde_en_grupo(g.id, ge.id) d on true
    left join lateral public.uep_vidas_en_grupo(g.id, ge.id, d.desde) v on true
    left join el on el.usuario_id = ge.id
    left join public.partidos p on p.id = el.partido_id
    left join public.equipos eq on eq.id = el.equipo_id
  ),
  orden as (select f.*, rank() over (partition by coalesce(f.oficial, true) order by coalesce(f.vidas, 5) desc, coalesce(f.diferencia, 0) desc)::int as puesto from filas f)
  select case when exists (select 1 from g) then jsonb_build_object(
    'jornada_id', (select jornada_id from g),
    'eleccion', (select uep_eleccion from g), 'dificultad', (select uep_dificultad from g), 'en_espera', (select en_espera from g),
    'oculta', (select uep_dificultad = 'dificil' and jornada_id is distinct from actual from g),
    'filas', coalesce((select jsonb_agg(jsonb_build_object(
        'puesto', o.puesto, 'usuario', o.usuario, 'es_ia', o.es_ia, 'semilla', o.semilla, 'soy_yo', o.id = (select auth.uid()), 'oficial', coalesce(o.oficial, true),
        'vidas', coalesce(o.vidas, 5), 'compradas', 0, 'eligio', o.eleccion is not null, 'juega_en', o.inicia_en,
        'equipo', case when o.vis then o.abreviatura end, 'equipo_c1', case when o.vis then o.color_primario end,
        'equipo_c2', case when o.vis then o.color_secundario end, 'equipo_patron', case when o.vis then o.patron end,
        'estatus', case when o.vis then o.estatus end, 'mios', case when o.vis then o.mios end, 'suyos', case when o.vis then o.suyos end,
        'minuto', case when o.vis then o.minuto end) order by coalesce(o.oficial, true) desc, o.puesto, o.usuario) from orden o), '[]'::jsonb)
  ) end;
$$;

-- La pestaña: mis grupos. Un grupo de Último en pie cuenta en SU temporada (antes, la vigente
-- de la liga), con sus vidas según su elección y, si es propia, lo que le falta elegir ahí.
drop function if exists public.mis_grupos();
create function public.mis_grupos()
returns table (id uuid, nombre text, liga_clave text, liga text, deporte text, modalidad public.modalidad, publico boolean, favorito boolean, soy_admin boolean,
               miembros integer, puesto integer, puntos integer, vidas integer, oficial boolean, lider text, pendientes integer,
               uep_eleccion text, uep_dificultad text, en_espera boolean, temporada text)
language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id),
  mios as (
    select g.*, m.favorito, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte,
           case when g.modalidad = 'ultimo_en_pie' then coalesce(g.temporada_id, ja.temporada_id) else t.id end as temp_id
    from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id
    join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where m.usuario_id = (select id from yo)
  ),
  filas as (
    select mi.id as grupo_id, ge.id as usuario_id, ge.usuario,
           coalesce(pt.puntos, 0) as puntos, coalesce(pt.exactos, 0) as exactos, v.vidas, v.diferencia, dd.oficial
    from mios mi cross join lateral public.grupo_gente(mi.id) ge
    left join public.puntajes_temporada pt on mi.modalidad = 'quiniela' and pt.usuario_id = ge.id and pt.temporada_id = mi.temp_id
    left join lateral public.uep_desde_en_grupo(mi.id, ge.id) dd on mi.modalidad = 'ultimo_en_pie'
    left join lateral public.uep_vidas_en_grupo(mi.id, ge.id, dd.desde) v on mi.modalidad = 'ultimo_en_pie'
  ),
  orden as (
    select f.*, rank() over (partition by f.grupo_id, coalesce(f.oficial, true)
                             order by coalesce(f.vidas, 0) desc, coalesce(f.diferencia, 0) desc, f.puntos desc, f.exactos desc)::int as puesto
    from filas f
  )
  select mi.id, mi.nombre, mi.liga_clave, mi.liga_nombre, mi.deporte, mi.modalidad, mi.publico, mi.favorito, mi.admin_id = (select id from yo),
         (select count(*)::int from public.grupo_miembros m where m.grupo_id = mi.id),
         o.puesto, o.puntos, o.vidas, coalesce(o.oficial, true),
         (select o2.usuario from orden o2 where o2.grupo_id = mi.id and coalesce(o2.oficial, true) order by o2.puesto, o2.usuario limit 1),
         case when mi.modalidad = 'quiniela' then
           (select count(*)::int from public.partidos p
             where p.jornada_id = public.jornada_en_curso(mi.temp_id) and p.estatus = 'programado' and p.inicia_en > now()
               and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = (select id from yo)))
         when mi.arranca_jornada_id is null then 0
         else
           (case when coalesce(o.vidas, 5) > 0 and exists (select 1 from public.partidos p where p.jornada_id = public.uep_jornada(mi.temp_id) and p.estatus = 'programado' and p.inicia_en > now())
                  and not exists (select 1 from public.uep_elecciones e where mi.uep_eleccion = 'general' and e.usuario_id = (select id from yo) and e.jornada_id = public.uep_jornada(mi.temp_id) and not e.anulada)
                  and not exists (select 1 from public.uep_elecciones_grupo e where mi.uep_eleccion = 'propia' and e.grupo_id = mi.id and e.usuario_id = (select id from yo) and e.jornada_id = public.uep_jornada(mi.temp_id) and not e.anulada)
                 then 1 else 0 end)
         end,
         mi.uep_eleccion, mi.uep_dificultad, mi.modalidad = 'ultimo_en_pie' and mi.arranca_jornada_id is null,
         (select t.nombre from public.temporadas t where t.id = mi.temp_id)
  from mios mi left join orden o on o.grupo_id = mi.id and o.usuario_id = (select id from yo)
  order by mi.favorito desc, mi.creado_en;
$$;

-- Los públicos: un Último en pie se ofrece mientras no cierra su arranque, o mientras espera.
drop function if exists public.grupos_publicos();
create function public.grupos_publicos()
returns table (id uuid, nombre text, liga text, liga_clave text, modalidad public.modalidad, miembros integer,
               uep_eleccion text, uep_dificultad text, en_espera boolean, temporada text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.nombre, l.nombre, l.clave, g.modalidad, x.n, g.uep_eleccion, g.uep_dificultad,
         g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null, t.nombre
  from public.grupos g join public.ligas l on l.id = g.liga_id and l.activa
  left join public.temporadas t on t.id = g.temporada_id
  cross join lateral (select count(*)::int as n from public.grupo_miembros m where m.grupo_id = g.id) x
  where g.publico and x.n < 100 and not public.es_miembro(g.id)
    and not public.grupo_vetado(g.id, (select auth.uid()))
    and (g.modalidad <> 'ultimo_en_pie' or g.arranca_jornada_id is null
         or exists (select 1 from public.partidos p where p.jornada_id = g.arranca_jornada_id and p.estatus = 'programado' and p.inicia_en > now()))
  order by exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())) desc, x.n desc, g.creado_en
  limit 50;
$$;

create or replace function public.grupo_por_codigo(p_codigo text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'liga_clave', l.clave, 'modalidad', g.modalidad,
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'admin', (select pf.usuario from public.perfiles pf where pf.id = g.admin_id),
    'ya_soy', public.es_miembro(g.id),
    'vetado', public.grupo_vetado(g.id, (select auth.uid())),
    'juego_la_liga', exists (select 1 from public.ligas_usuario lu where lu.liga_id = g.liga_id and lu.usuario_id = (select auth.uid())),
    'uep_eleccion', g.uep_eleccion, 'uep_dificultad', g.uep_dificultad,
    'en_espera', g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null,
    'temporada', (select t.nombre from public.temporadas t where t.id = g.temporada_id))
  from public.grupos g join public.ligas l on l.id = g.liga_id
  where g.codigo = upper(trim(p_codigo));
$$;

create or replace function public.grupo_abierto(p_grupo uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.*, l.clave as liga_clave, l.nombre as liga_nombre, d.clave as deporte,
           case when g.modalidad = 'ultimo_en_pie' then coalesce(g.temporada_id, ja.temporada_id) else t.id end as temp_id,
           ja.numero as arranca_num,
           g.admin_id = (select auth.uid()) as soy_admin
    from public.grupos g join public.ligas l on l.id = g.liga_id join public.deportes d on d.id = l.deporte_id
    left join public.temporadas t on t.liga_id = l.id and t.vigente
    left join public.jornadas ja on ja.id = g.arranca_jornada_id
    where g.id = p_grupo and public.grupo_visible(g.id)
  )
  select jsonb_build_object(
    'id', g.id, 'nombre', g.nombre, 'liga', g.liga_nombre, 'liga_clave', g.liga_clave, 'deporte', g.deporte, 'modalidad', g.modalidad,
    'publico', g.publico, 'con_ia', g.con_ia,
    'uep_eleccion', g.uep_eleccion, 'uep_dificultad', g.uep_dificultad,
    'en_espera', g.modalidad = 'ultimo_en_pie' and g.arranca_jornada_id is null,
    'temporada', (select jsonb_build_object('id', t.id, 'nombre', t.nombre, 'inicia', t.inicia, 'edicion', g.edicion,
                                            'ediciones', (select l.uep_ediciones from public.ligas l where l.id = g.liga_id))
                  from public.temporadas t where t.id = g.temp_id),
    'soy_miembro', public.es_miembro(g.id), 'soy_admin', g.soy_admin,
    'favorito', coalesce((select m.favorito from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = (select auth.uid())), false),
    -- El código es la llave: solo lo ven los miembros.
    'codigo', case when public.es_miembro(g.id) then g.codigo end,
    'arranca', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre) from public.jornadas j where j.id = g.arranca_jornada_id),
    'en_curso', case when g.modalidad = 'ultimo_en_pie' then coalesce((select j.id from public.jornadas j where j.id = public.uep_jornada(g.temp_id) and j.numero >= g.arranca_num), g.arranca_jornada_id) else public.jornada_en_curso(g.temp_id) end,
    'jornadas', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) order by j.numero)
                          from public.jornadas j
                          where j.temporada_id = g.temp_id
                            and case when g.modalidad = 'ultimo_en_pie' then j.tipo = 'regular' and j.numero >= g.arranca_num
                                       and j.numero <= coalesce((select ed.ultima from public.uep_ediciones ed where ed.temporada_id = g.temp_id and ed.numero = g.edicion), 999)
                                     else j.cuenta_para_tabla end), '[]'::jsonb),
    -- Los candados solo viajan a quien administra: a nadie más le sirven.
    'miembros', coalesce((select jsonb_agg(jsonb_build_object('usuario', ge.usuario, 'es_ia', ge.es_ia, 'semilla', ge.semilla, 'es_admin', ge.es_admin, 'soy_yo', ge.id = (select auth.uid()),
                                             'protegido', case when g.soy_admin then coalesce(c.protegido, false) end,
                                             'inactivo', case when g.soy_admin then coalesce(c.inactivo, false) end)
                                           order by ge.es_admin desc, ge.es_ia, ge.unido_en)
                          from public.grupo_gente(g.id) ge
                          left join public.grupo_candados(g.id) c on g.soy_admin and c.usuario_id = ge.id), '[]'::jsonb),
    -- Quién sacó a quién y por qué: a la vista de todos los miembros.
    'movimientos', case when public.es_miembro(g.id) then coalesce((
        select jsonb_agg(jsonb_build_object('usuario', pu.usuario, 'por', pp.usuario, 'motivo', x.motivo, 'fecha', x.creado_en, 'vetado', x.levantado_en is null) order by x.creado_en desc)
        from (select * from public.grupo_expulsiones y where y.grupo_id = g.id order by y.creado_en desc limit 30) x
        join public.perfiles pu on pu.id = x.usuario_id left join public.perfiles pp on pp.id = x.por_id), '[]'::jsonb)
      else '[]'::jsonb end
  ) from g;
$$;

-- ── 8. Parches de una línea sobre funciones vivas (TRAMPAS: anclas de una sola línea) ──

do $$
declare d text; n integer;
begin
  -- Los candados de 018: la temporada del grupo, sus vidas y sus elecciones según su elección.
  d := pg_get_functiondef('public.grupo_candados(uuid)'::regprocedure);
  if position('uep_vidas_en_grupo' in d) = 0 then
    n := (length(d) - length(replace(d, '    left join public.temporadas t on t.liga_id = g.liga_id and t.vigente', ''))) / length('    left join public.temporadas t on t.liga_id = g.liga_id and t.vigente');
    if n <> 1 then raise exception '057: ancla de temporada en grupo_candados aparece % veces', n; end if;
    d := replace(d, '    left join public.temporadas t on t.liga_id = g.liga_id and t.vigente',
                    '    left join public.temporadas t on t.id = coalesce(g.temporada_id, (select t2.id from public.temporadas t2 where t2.liga_id = g.liga_id and t2.vigente))');
    n := (length(d) - length(replace(d, 'public.uep_vidas_desde(ge.id, g.temporada_id, d.desde) v', ''))) / length('public.uep_vidas_desde(ge.id, g.temporada_id, d.desde) v');
    if n <> 1 then raise exception '057: ancla de vidas en grupo_candados aparece % veces', n; end if;
    d := replace(d, 'public.uep_vidas_desde(ge.id, g.temporada_id, d.desde) v', 'public.uep_vidas_en_grupo(g.id, ge.id, d.desde) v');
    n := (length(d) - length(replace(d, 'from public.uep_elecciones e ', ''))) / length('from public.uep_elecciones e ');
    if n <> 2 then raise exception '057: ancla de elecciones en grupo_candados aparece % veces', n; end if;
    d := replace(d, 'from public.uep_elecciones e ', 'from public.uep_elecciones_de(g.id) e ');
    execute d;
  end if;

  -- calificar (009): las elecciones propias se resuelven y los vetos se fijan en cada corrida,
  -- aunque no haya partidos por calificar (el veto nace al EMPEZAR el partido).
  d := pg_get_functiondef('public.calificar()'::regprocedure);
  if position('uep_grupos_resolver' in d) = 0 then
    n := (length(d) - length(replace(d, '  if n_partidos = 0 then return jsonb_build_object(''partidos'', 0); end if;', ''))) / length('  if n_partidos = 0 then return jsonb_build_object(''partidos'', 0); end if;');
    if n <> 1 then raise exception '057: ancla de calificar aparece % veces', n; end if;
    d := replace(d, '  if n_partidos = 0 then return jsonb_build_object(''partidos'', 0); end if;',
                    '  perform public.uep_grupos_resolver(); -- 057' || chr(10) || '  if n_partidos = 0 then return jsonb_build_object(''partidos'', 0); end if;');
    execute d;
  end if;

  -- Mover un partido de jornada (026): las elecciones propias van con él.
  d := pg_get_functiondef('public.admin_mover_partido(bigint, integer, text)'::regprocedure);
  if position('uep_elecciones_grupo' in d) = 0 then
    n := (length(d) - length(replace(d, '  update public.uep_elecciones set jornada_id = p_jornada where partido_id = p_partido and not anulada;', ''))) / length('  update public.uep_elecciones set jornada_id = p_jornada where partido_id = p_partido and not anulada;');
    if n <> 1 then raise exception '057: ancla de admin_mover_partido aparece % veces', n; end if;
    d := replace(d, '  update public.uep_elecciones set jornada_id = p_jornada where partido_id = p_partido and not anulada;',
                    '  update public.uep_elecciones set jornada_id = p_jornada where partido_id = p_partido and not anulada;' || chr(10) ||
                    '  update public.uep_elecciones_grupo set jornada_id = p_jornada where partido_id = p_partido and not anulada; -- 057');
    execute d;
  end if;
end $$;

-- ── 9. Permisos ───────────────────────────────────────────────────────────────

revoke all on function public.uep_grupo_rango(uuid), public.uep_vidas_grupo(uuid, uuid, smallint), public.uep_vidas_en_grupo(uuid, uuid, smallint),
  public.uep_elecciones_de(uuid), public.uep_usados_grupo(uuid, uuid), public.uep_veto_calcular(bigint), public.uep_fijar_vetos(),
  public.uep_veto_de(uuid, uuid, integer), public.uep_grupos_resolver(), public.uep_vivo_en_grupo(uuid, integer), public.uep_desde_grupos(uuid, integer),
  public.uep_pronos_vivo_en_grupo(integer, smallint), public.uep_asegurar_todas(), public.anunciar_temporada(text, text, date, text),
  public.temporadas_para_grupo(text), public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text),
  public.editar_grupo(uuid, text, boolean, boolean), public.elegir_uep_grupo(uuid, bigint, integer), public.uep_grupo_tablero(uuid),
  public.grupo_uep(uuid, integer), public.mis_grupos(), public.grupos_publicos(), public.grupo_por_codigo(text), public.grupo_abierto(uuid)
  from public, anon, authenticated;
grant execute on function public.anunciar_temporada(text, text, date, text), public.temporadas_para_grupo(text),
  public.crear_grupo(text, text, public.modalidad, boolean, integer, integer, smallint, text, text), public.editar_grupo(uuid, text, boolean, boolean),
  public.elegir_uep_grupo(uuid, bigint, integer), public.uep_grupo_tablero(uuid), public.grupo_uep(uuid, integer), public.mis_grupos(),
  public.grupos_publicos(), public.grupo_por_codigo(text), public.grupo_abierto(uuid)
  to authenticated;
grant execute on function public.uep_grupos_resolver(), public.uep_fijar_vetos(), public.uep_asegurar_todas() to service_role;

-- ── Verificación ──────────────────────────────────────────────────────────────
select (select count(*) from public.grupos where modalidad = 'ultimo_en_pie' and temporada_id is null) as uep_sin_temporada,
       (select count(*) from public.grupos where uep_eleccion <> 'general' or uep_dificultad <> 'normal') as no_generales,
       position('uep_grupos_resolver' in pg_get_functiondef('public.calificar()'::regprocedure)) > 0 as calificar_parchado,
       position('uep_vidas_en_grupo' in pg_get_functiondef('public.grupo_candados(uuid)'::regprocedure)) > 0 as candados_parchados,
       position('uep_elecciones_grupo' in pg_get_functiondef('public.admin_mover_partido(bigint, integer, text)'::regprocedure)) > 0 as mover_parchado,
       has_function_privilege('authenticated', 'public.elegir_uep_grupo(uuid, bigint, integer)', 'execute') as app_elige,
       not has_function_privilege('authenticated', 'public.uep_fijar_vetos()', 'execute') as vetos_cerrados,
       not has_function_privilege('anon', 'public.temporadas_para_grupo(text)', 'execute') as anon_fuera;
