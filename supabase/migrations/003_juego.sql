-- 003 · Quiniela y Último en pie
-- Una predicción por usuario y partido; país, grupos y amigos son consultas sobre ella.
-- Postgres decide el cierre con SU reloj: un partido cierra al iniciar.

create table public.predicciones (
  usuario_id uuid not null references public.perfiles on delete cascade,
  partido_id bigint not null references public.partidos,
  local smallint not null check (local >= 0),
  visitante smallint not null check (visitante >= 0),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, partido_id)
);
create index predicciones_partido on public.predicciones (partido_id);

create table public.puntajes_partido (
  usuario_id uuid not null references public.perfiles on delete cascade,
  partido_id bigint not null references public.partidos,
  pts_resultado smallint not null check (pts_resultado in (0, 1)),
  pts_local smallint not null check (pts_local in (0, 1)),
  pts_visitante smallint not null check (pts_visitante in (0, 1)),
  total smallint generated always as (pts_resultado + pts_local + pts_visitante) stored,
  exacto boolean generated always as (pts_local = 1 and pts_visitante = 1) stored,
  primary key (usuario_id, partido_id)
);
create index puntajes_partido_partido on public.puntajes_partido (partido_id);

create table public.puntajes_jornada (
  usuario_id uuid not null references public.perfiles on delete cascade,
  jornada_id integer not null references public.jornadas,
  puntos integer not null default 0,
  exactos integer not null default 0,
  resultados integer not null default 0,
  primera_prediccion_en timestamptz,
  primary key (usuario_id, jornada_id)
);
create index puntajes_jornada_tabla on public.puntajes_jornada (jornada_id, puntos desc, exactos desc, resultados desc);

create table public.puntajes_temporada (
  usuario_id uuid not null references public.perfiles on delete cascade,
  temporada_id integer not null references public.temporadas,
  puntos integer not null default 0,
  exactos integer not null default 0,
  resultados integer not null default 0,
  primera_prediccion_en timestamptz,
  primary key (usuario_id, temporada_id)
);
create index puntajes_temporada_tabla on public.puntajes_temporada (temporada_id, puntos desc, exactos desc, resultados desc);

create table public.uep_elecciones (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfiles on delete cascade,
  temporada_id integer not null references public.temporadas,
  jornada_id integer not null references public.jornadas,
  partido_id bigint not null references public.partidos,
  equipo_id integer not null references public.equipos,
  ciclo smallint not null default 1,
  anulada boolean not null default false,
  resultado text check (resultado in ('gano', 'fallo')),
  creado_en timestamptz not null default now()
);
create unique index uep_una_por_jornada on public.uep_elecciones (usuario_id, jornada_id) where not anulada;
create unique index uep_sin_repetir on public.uep_elecciones (usuario_id, temporada_id, ciclo, equipo_id) where not anulada;

create table public.uep_estado (
  usuario_id uuid not null references public.perfiles on delete cascade,
  temporada_id integer not null references public.temporadas,
  vidas smallint not null default 5 check (vidas >= 0),
  vidas_compradas smallint not null default 0,
  ciclo smallint not null default 1,
  diferencia_goles integer not null default 0,
  eliminado_en timestamptz,
  primary key (usuario_id, temporada_id)
);

alter table public.predicciones enable row level security;
alter table public.puntajes_partido enable row level security;
alter table public.puntajes_jornada enable row level security;
alter table public.puntajes_temporada enable row level security;
alter table public.uep_elecciones enable row level security;
alter table public.uep_estado enable row level security;

-- Lo ajeno se ve cuando el partido ya empezó. Lo propio, siempre.
create policy propias_o_cerradas on public.predicciones for select to authenticated using (
  usuario_id = (select auth.uid())
  or exists (select 1 from public.partidos p where p.id = partido_id and p.inicia_en <= now())
);
create policy propias_o_cerradas on public.uep_elecciones for select to authenticated using (
  usuario_id = (select auth.uid())
  or exists (select 1 from public.partidos p where p.id = partido_id and p.inicia_en <= now())
);
create policy lectura_con_sesion on public.puntajes_partido for select to authenticated using (true);
create policy lectura_con_sesion on public.puntajes_jornada for select to authenticated using (true);
create policy lectura_con_sesion on public.puntajes_temporada for select to authenticated using (true);
create policy lectura_con_sesion on public.uep_estado for select to authenticated using (true);

-- Guardar un marcador: el único camino para escribir una predicción.
create function public.guardar_prediccion(p_partido bigint, p_local smallint, p_visitante smallint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_inicia timestamptz;
  v_estatus public.estatus_partido;
  v_max smallint;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;

  select p.inicia_en, p.estatus, d.marcador_max into v_inicia, v_estatus, v_max
  from public.partidos p
  join public.ligas l on l.id = p.liga_id
  join public.deportes d on d.id = l.deporte_id
  where p.id = p_partido;

  if not found then raise exception 'partido_no_existe'; end if;
  if v_estatus not in ('programado', 'pospuesto') or now() >= v_inicia then raise exception 'cerrado'; end if;
  if p_local not between 0 and v_max or p_visitante not between 0 and v_max then raise exception 'marcador_fuera_de_rango'; end if;

  insert into public.predicciones (usuario_id, partido_id, local, visitante)
  values (v_yo, p_partido, p_local, p_visitante)
  on conflict (usuario_id, partido_id)
  do update set local = excluded.local, visitante = excluded.visitante, actualizado_en = now();
end;
$$;

-- Elegir equipo en Último en pie. Cambiar la elección vale mientras el partido anterior no haya empezado.
create function public.elegir_ultimo_en_pie(p_partido bigint, p_equipo integer)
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

  if exists (
    select 1 from public.uep_elecciones e
    where e.usuario_id = v_yo and e.temporada_id = v_temporada and e.ciclo = v_estado.ciclo
      and e.equipo_id = p_equipo and not e.anulada
  ) then raise exception 'equipo_repetido'; end if;

  insert into public.uep_elecciones (usuario_id, temporada_id, jornada_id, partido_id, equipo_id, ciclo)
  values (v_yo, v_temporada, v_partido.jornada_id, p_partido, p_equipo, v_estado.ciclo);
end;
$$;

revoke execute on function public.guardar_prediccion, public.elegir_ultimo_en_pie from public, anon;
grant execute on function public.guardar_prediccion, public.elegir_ultimo_en_pie to authenticated;
