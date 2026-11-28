-- 005 · Gamificación, rival de IA y operación
-- Todo esto lo escribe el servidor (crons y panel). La app solo lee.

-- ── Gamificación ────────────────────────────────────────────────────────────

create table public.reconocimientos (
  jornada_id integer not null references public.jornadas,
  ambito text not null check (ambito in ('pais', 'grupo')),
  ambito_id text not null,
  usuario_id uuid not null references public.perfiles on delete cascade,
  puesto smallint not null check (puesto between 1 and 3),
  primary key (jornada_id, ambito, ambito_id, usuario_id)
);
create index reconocimientos_usuario on public.reconocimientos (usuario_id);

create table public.rachas (
  usuario_id uuid not null references public.perfiles on delete cascade,
  temporada_id integer not null references public.temporadas,
  coronas integer not null default 0,
  fuegos integer not null default 0,
  racha_actual integer not null default 0,
  racha_maxima integer not null default 0,
  primary key (usuario_id, temporada_id)
);

create table public.insignias (
  clave text primary key,
  nombre jsonb not null,
  descripcion jsonb not null,
  rareza text not null default 'comun' check (rareza in ('comun', 'raro', 'epico', 'legendario')),
  monedas integer not null default 0 check (monedas >= 0)
);

create table public.insignias_usuario (
  usuario_id uuid not null references public.perfiles on delete cascade,
  insignia_clave text not null references public.insignias,
  referencia text not null default '',
  obtenida_en timestamptz not null default now(),
  primary key (usuario_id, insignia_clave, referencia)
);

create table public.referidos (
  invitado_id uuid primary key references public.perfiles on delete cascade,
  invitador_id uuid not null references public.perfiles on delete cascade,
  recompensado_en timestamptz,
  creado_en timestamptz not null default now(),
  check (invitado_id <> invitador_id)
);
create index referidos_invitador on public.referidos (invitador_id);

-- ── Rival de IA ─────────────────────────────────────────────────────────────

create table public.ia_pronosticos (
  partido_id bigint primary key references public.partidos on delete cascade,
  local smallint not null,
  visitante smallint not null,
  modelo text not null,
  insumos jsonb,
  razon text,
  creado_en timestamptz not null default now()
);

create table public.retos (
  id integer generated always as identity primary key,
  jornada_id integer not null references public.jornadas,
  tipo text not null,
  monedas integer not null default 0 check (monedas >= 0),
  insignia_clave text references public.insignias,
  unique (jornada_id, tipo)
);

create table public.retos_usuario (
  reto_id integer not null references public.retos on delete cascade,
  usuario_id uuid not null references public.perfiles on delete cascade,
  logrado boolean not null,
  resuelto_en timestamptz not null default now(),
  primary key (reto_id, usuario_id)
);

create table public.ia_resumenes (
  jornada_id integer not null references public.jornadas,
  idioma text not null check (idioma in ('es', 'en')),
  titulo text not null,
  cuerpo text not null,
  datos jsonb,
  publicado_en timestamptz not null default now(),
  primary key (jornada_id, idioma)
);

-- ── Contenido y operación ───────────────────────────────────────────────────

create table public.noticias (
  id bigint generated always as identity primary key,
  liga_id smallint references public.ligas,
  titular text not null,
  resumen text,
  fuente text not null,
  url text not null unique,
  imagen_url text,
  idioma text not null default 'es',
  publicada_en timestamptz not null
);
create index noticias_liga on public.noticias (liga_id, publicada_en desc);

create table public.avisos_log (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfiles on delete cascade,
  familia text not null,
  clave text not null,
  canal text not null check (canal in ('push', 'email')),
  enviado_en timestamptz not null default now(),
  unique (usuario_id, clave, canal)
);

create table public.config (
  clave text primary key,
  valor jsonb not null,
  nota text
);

create table public.funciones_activas (
  clave text not null,
  pais_codigo char(2) references public.paises,
  activa boolean not null default true,
  unique nulls not distinct (clave, pais_codigo)
);

create table public.terminos_versiones (
  id integer generated always as identity primary key,
  documento text not null check (documento in ('terminos', 'privacidad', 'reglas')),
  idioma text not null check (idioma in ('es', 'en')),
  contenido text not null,
  cambio_material boolean not null default false,
  vigente_desde timestamptz not null default now()
);

create table public.auditoria (
  id bigint generated always as identity primary key,
  actor_id uuid references public.perfiles on delete set null,
  accion text not null,
  detalle jsonb,
  creado_en timestamptz not null default now()
);

-- Límite de frecuencia por usuario y acción.
create table public.usos (
  usuario_id uuid not null references public.perfiles on delete cascade,
  accion text not null,
  ventana timestamptz not null,
  cuenta integer not null default 1,
  primary key (usuario_id, accion, ventana)
);

alter table public.reconocimientos enable row level security;
alter table public.rachas enable row level security;
alter table public.insignias enable row level security;
alter table public.insignias_usuario enable row level security;
alter table public.referidos enable row level security;
alter table public.ia_pronosticos enable row level security;
alter table public.retos enable row level security;
alter table public.retos_usuario enable row level security;
alter table public.ia_resumenes enable row level security;
alter table public.noticias enable row level security;
alter table public.avisos_log enable row level security;
alter table public.config enable row level security;
alter table public.funciones_activas enable row level security;
alter table public.terminos_versiones enable row level security;
alter table public.auditoria enable row level security;
alter table public.usos enable row level security;

create policy lectura_con_sesion on public.reconocimientos for select to authenticated using (true);
create policy lectura_con_sesion on public.rachas for select to authenticated using (true);
create policy lectura_con_sesion on public.insignias for select to authenticated using (true);
create policy lectura_con_sesion on public.insignias_usuario for select to authenticated using (true);
create policy lectura_del_par on public.referidos for select to authenticated
  using ((select auth.uid()) in (invitado_id, invitador_id));
-- El pronóstico de la IA se ve cuando el partido ya empezó.
create policy tras_el_cierre on public.ia_pronosticos for select to authenticated
  using (exists (select 1 from public.partidos p where p.id = partido_id and p.inicia_en <= now()));
create policy lectura_con_sesion on public.retos for select to authenticated using (true);
create policy lectura_propia on public.retos_usuario for select to authenticated using (usuario_id = (select auth.uid()));
create policy lectura_con_sesion on public.ia_resumenes for select to authenticated using (true);
create policy lectura_publica on public.noticias for select to anon, authenticated using (true);
create policy lectura_publica on public.funciones_activas for select to anon, authenticated using (true);
create policy lectura_publica on public.terminos_versiones for select to anon, authenticated using (true);
create policy lectura_admin on public.auditoria for select to authenticated using ((select public.es_admin()));
-- avisos_log, config y usos: sin políticas, solo el servidor.

-- Semilla
insert into public.config (clave, valor, nota) values
  ('uep_vidas_iniciales', '5', 'Vidas por temporada en Último en pie'),
  ('grupo_tope_miembros', '100', 'Máximo de jugadores por grupo'),
  ('favoritos_por_liga', '3', 'Equipos favoritos por liga'),
  ('podio', '3', 'Puestos que reconoce cada jornada');

insert into public.insignias (clave, nombre, descripcion, rareza, monedas) values
  ('fundador', '{"es":"Fundador","en":"Founder"}', '{"es":"Jugó la primera versión","en":"Played the first version"}', 'legendario', 0),
  ('exacto_nfl', '{"es":"Marcador perfecto NFL","en":"NFL perfect score"}', '{"es":"Clavó el marcador exacto de un partido de NFL","en":"Nailed the exact score of an NFL game"}', 'legendario', 500),
  ('le_gano_a_la_ia', '{"es":"Le ganó a la IA","en":"Beat the AI"}', '{"es":"Superó a la IA en una jornada","en":"Outscored the AI in a matchweek"}', 'raro', 50);
