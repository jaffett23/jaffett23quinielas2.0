-- 001 · Catálogo deportivo
-- Activar una liga, un país o una modalidad es cambiar filas, no publicar una versión.

create extension if not exists citext with schema extensions;

create type public.modalidad as enum ('quiniela', 'ultimo_en_pie', 'fantasy');
create type public.estatus_partido as enum ('programado', 'en_curso', 'final', 'pospuesto', 'cancelado');
create type public.tipo_jornada as enum ('regular', 'eliminatoria', 'pretemporada');

create table public.paises (
  codigo char(2) primary key,
  nombre text not null,
  activo boolean not null default false
);

create table public.deportes (
  id smallint generated always as identity primary key,
  clave text not null unique,
  nombre text not null,
  marcador_max smallint not null check (marcador_max > 0)
);

create table public.ligas (
  id smallint generated always as identity primary key,
  clave text not null unique,
  deporte_id smallint not null references public.deportes,
  nombre text not null,
  pais_codigo char(2) references public.paises,
  activa boolean not null default false,
  por_defecto boolean not null default false,
  modalidades public.modalidad[] not null default '{quiniela}',
  agrupacion text not null default 'proveedor' check (agrupacion in ('proveedor', 'conteo', 'semana')),
  orden smallint not null default 0
);

create table public.temporadas (
  id integer generated always as identity primary key,
  liga_id smallint not null references public.ligas,
  nombre text not null,
  inicia date,
  termina date,
  vigente boolean not null default false,
  unique (liga_id, nombre)
);
create unique index temporadas_una_vigente on public.temporadas (liga_id) where vigente;

create table public.jornadas (
  id integer generated always as identity primary key,
  temporada_id integer not null references public.temporadas,
  numero smallint not null,
  nombre text not null,
  tipo public.tipo_jornada not null default 'regular',
  abre_en timestamptz,
  cierra_en timestamptz,
  cuenta_para_tabla boolean not null default true,
  unique (temporada_id, numero)
);

create table public.equipos (
  id integer generated always as identity primary key,
  liga_id smallint not null references public.ligas,
  nombre text not null,
  nombre_corto text not null,
  abreviatura text not null,
  color_primario text,
  color_secundario text,
  division text,
  activo boolean not null default true
);
create index equipos_liga on public.equipos (liga_id);

create table public.partidos (
  id bigint generated always as identity primary key,
  jornada_id integer not null references public.jornadas,
  liga_id smallint not null references public.ligas,
  local_id integer not null references public.equipos,
  visitante_id integer not null references public.equipos,
  inicia_en timestamptz not null,
  estatus public.estatus_partido not null default 'programado',
  -- Marcador puntuable: en eliminatorias, el del final de la prórroga.
  goles_local smallint check (goles_local >= 0),
  goles_visitante smallint check (goles_visitante >= 0),
  -- Solo cuando los penales deciden: define al ganador para el punto de resultado.
  ganador_penales_id integer references public.equipos,
  minuto text,
  estadio text,
  ciudad text,
  jornada_fijada boolean not null default false,
  calificado_en timestamptz,
  actualizado_en timestamptz not null default now(),
  check (local_id <> visitante_id)
);
create index partidos_jornada on public.partidos (jornada_id);
create index partidos_inicio on public.partidos (inicia_en);
create index partidos_vivos on public.partidos (liga_id) where estatus = 'en_curso';

create table public.partido_eventos (
  id bigint generated always as identity primary key,
  partido_id bigint not null references public.partidos on delete cascade,
  minuto smallint,
  tipo text not null,
  equipo_id integer references public.equipos,
  jugador text,
  detalle text,
  creado_en timestamptz not null default now()
);
create index partido_eventos_partido on public.partido_eventos (partido_id);

create table public.partido_contexto (
  partido_id bigint primary key references public.partidos on delete cascade,
  prob_local numeric(4, 3),
  prob_empate numeric(4, 3),
  prob_visitante numeric(4, 3),
  linea numeric(5, 1),
  total numeric(5, 1),
  clima jsonb,
  actualizado_en timestamptz not null default now()
);

-- Equivalencias con los proveedores. No se expone al navegador.
create table public.ids_proveedor (
  entidad text not null check (entidad in ('liga', 'temporada', 'jornada', 'equipo', 'partido')),
  id_interno bigint not null,
  proveedor text not null,
  id_externo text not null,
  primary key (entidad, proveedor, id_externo),
  unique (entidad, proveedor, id_interno)
);

alter table public.paises enable row level security;
alter table public.deportes enable row level security;
alter table public.ligas enable row level security;
alter table public.temporadas enable row level security;
alter table public.jornadas enable row level security;
alter table public.equipos enable row level security;
alter table public.partidos enable row level security;
alter table public.partido_eventos enable row level security;
alter table public.partido_contexto enable row level security;
alter table public.ids_proveedor enable row level security;

create policy lectura_publica on public.paises for select to anon, authenticated using (true);
create policy lectura_publica on public.deportes for select to anon, authenticated using (true);
create policy lectura_publica on public.ligas for select to anon, authenticated using (true);
create policy lectura_publica on public.temporadas for select to anon, authenticated using (true);
create policy lectura_publica on public.jornadas for select to anon, authenticated using (true);
create policy lectura_publica on public.equipos for select to anon, authenticated using (true);
create policy lectura_publica on public.partidos for select to anon, authenticated using (true);
create policy lectura_publica on public.partido_eventos for select to anon, authenticated using (true);
create policy lectura_publica on public.partido_contexto for select to anon, authenticated using (true);

-- Semilla
insert into public.paises (codigo, nombre, activo) values
  ('MX', 'México', true), ('US', 'Estados Unidos', true), ('CA', 'Canadá', true),
  ('GT', 'Guatemala', true), ('SV', 'El Salvador', true), ('HN', 'Honduras', true),
  ('NI', 'Nicaragua', true), ('CR', 'Costa Rica', true), ('PA', 'Panamá', true),
  ('CO', 'Colombia', true), ('VE', 'Venezuela', true), ('EC', 'Ecuador', true),
  ('PE', 'Perú', true), ('BO', 'Bolivia', true), ('PY', 'Paraguay', true),
  ('CL', 'Chile', true), ('AR', 'Argentina', true), ('UY', 'Uruguay', true),
  ('BR', 'Brasil', true), ('DO', 'República Dominicana', true), ('PR', 'Puerto Rico', true),
  ('ES', 'España', false), ('GB', 'Reino Unido', false), ('IT', 'Italia', false), ('FR', 'Francia', false);

insert into public.deportes (clave, nombre, marcador_max) values
  ('futbol', 'Futbol', 20), ('americano', 'Futbol americano', 100);

insert into public.ligas (clave, deporte_id, nombre, pais_codigo, activa, por_defecto, modalidades, agrupacion, orden)
select v.clave, d.id, v.nombre, v.pais, true, v.por_defecto, v.modalidades::public.modalidad[], v.agrupacion, v.orden
from (values
  ('nfl', 'americano', 'NFL', 'US', true, '{quiniela,ultimo_en_pie}', 'proveedor', 1),
  ('liga-mx', 'futbol', 'Liga MX', 'MX', true, '{quiniela,ultimo_en_pie}', 'conteo', 2),
  ('laliga', 'futbol', 'LaLiga', 'ES', false, '{quiniela,ultimo_en_pie}', 'semana', 3),
  ('premier', 'futbol', 'Premier League', 'GB', false, '{quiniela,ultimo_en_pie}', 'conteo', 4),
  ('serie-a', 'futbol', 'Serie A', 'IT', false, '{quiniela,ultimo_en_pie}', 'conteo', 5),
  ('champions', 'futbol', 'Champions League', null, false, '{quiniela}', 'semana', 6)
) as v (clave, deporte, nombre, pais, por_defecto, modalidades, agrupacion, orden)
join public.deportes d on d.clave = v.deporte;
