-- 002 · Personas
-- `perfiles` es lo que cualquiera con sesión puede ver de otra persona.
-- `perfiles_privado` solo lo lee su dueño. Ninguna de las dos se escribe directo.

create table public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  usuario extensions.citext not null unique check (usuario ~ '^[a-zA-Z0-9_]{3,20}$'),
  pais_codigo char(2) not null references public.paises,
  foto_url text,
  es_ia boolean not null default false,
  creado_en timestamptz not null default now()
);
create index perfiles_pais on public.perfiles (pais_codigo);

create table public.perfiles_privado (
  id uuid primary key references public.perfiles on delete cascade,
  fecha_nacimiento date not null,
  zona_horaria text not null default 'America/Mexico_City',
  idioma text not null default 'es' check (idioma in ('es', 'en')),
  es_admin boolean not null default false,
  acepto_terminos_en timestamptz not null,
  acepta_email_en timestamptz,
  acepta_push_en timestamptz,
  origen_v1 boolean not null default false
);

create table public.ligas_usuario (
  usuario_id uuid not null references public.perfiles on delete cascade,
  liga_id smallint not null references public.ligas,
  creado_en timestamptz not null default now(),
  primary key (usuario_id, liga_id)
);

create table public.equipos_favoritos (
  usuario_id uuid not null references public.perfiles on delete cascade,
  equipo_id integer not null references public.equipos,
  creado_en timestamptz not null default now(),
  primary key (usuario_id, equipo_id)
);

create table public.amistades (
  solicitante_id uuid not null references public.perfiles on delete cascade,
  receptor_id uuid not null references public.perfiles on delete cascade,
  estatus text not null default 'pendiente' check (estatus in ('pendiente', 'aceptada')),
  creado_en timestamptz not null default now(),
  primary key (solicitante_id, receptor_id),
  check (solicitante_id <> receptor_id)
);
create index amistades_receptor on public.amistades (receptor_id);

create table public.bloqueos (
  bloqueador_id uuid not null references public.perfiles on delete cascade,
  bloqueado_id uuid not null references public.perfiles on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (bloqueador_id, bloqueado_id),
  check (bloqueador_id <> bloqueado_id)
);

create table public.reportes (
  id bigint generated always as identity primary key,
  reportante_id uuid not null references public.perfiles on delete cascade,
  usuario_id uuid references public.perfiles on delete set null,
  grupo_id uuid,
  motivo text not null,
  detalle text check (char_length(detalle) <= 500),
  retrato jsonb,
  atendido_en timestamptz,
  creado_en timestamptz not null default now()
);

create table public.aparatos (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfiles on delete cascade,
  token text not null unique,
  plataforma text not null check (plataforma in ('ios', 'android', 'web')),
  visto_en timestamptz not null default now()
);
create index aparatos_usuario on public.aparatos (usuario_id);

create table public.preferencias_avisos (
  usuario_id uuid primary key references public.perfiles on delete cascade,
  cierre boolean not null default true,
  resultado boolean not null default true,
  social boolean not null default true,
  exacto boolean not null default true,
  inicio_favoritos boolean not null default true,
  rival_ia boolean not null default true
);

alter table public.perfiles enable row level security;
alter table public.perfiles_privado enable row level security;
alter table public.ligas_usuario enable row level security;
alter table public.equipos_favoritos enable row level security;
alter table public.amistades enable row level security;
alter table public.bloqueos enable row level security;
alter table public.reportes enable row level security;
alter table public.aparatos enable row level security;
alter table public.preferencias_avisos enable row level security;

create policy lectura_con_sesion on public.perfiles for select to authenticated using (true);
create policy lectura_propia on public.perfiles_privado for select to authenticated using (id = (select auth.uid()));

create policy propias on public.ligas_usuario for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy propias on public.equipos_favoritos for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy propias on public.preferencias_avisos for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy propias on public.aparatos for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

create policy lectura_del_par on public.amistades for select to authenticated
  using ((select auth.uid()) in (solicitante_id, receptor_id));
create policy lectura_propia on public.bloqueos for select to authenticated
  using (bloqueador_id = (select auth.uid()));
create policy lectura_propia on public.reportes for select to authenticated
  using (reportante_id = (select auth.uid()));

-- ¿Quien pregunta administra? Se usa en políticas y funciones.
create function public.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select es_admin from public.perfiles_privado where id = (select auth.uid())), false);
$$;

-- Alta del perfil: el único camino. Valida la mayoría de edad con el reloj de la base.
create function public.crear_perfil(
  p_usuario text,
  p_pais char(2),
  p_fecha_nacimiento date,
  p_zona_horaria text default 'America/Mexico_City',
  p_idioma text default 'es',
  p_acepta_email boolean default false,
  p_acepta_push boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_fecha_nacimiento > (current_date - interval '18 years') then raise exception 'menor_de_edad'; end if;
  if not exists (select 1 from public.paises where codigo = p_pais and activo) then raise exception 'pais_no_disponible'; end if;

  insert into public.perfiles (id, usuario, pais_codigo) values (v_yo, p_usuario, p_pais);
  insert into public.perfiles_privado (id, fecha_nacimiento, zona_horaria, idioma, acepto_terminos_en, acepta_email_en, acepta_push_en)
  values (v_yo, p_fecha_nacimiento, p_zona_horaria, p_idioma, now(),
          case when p_acepta_email then now() end, case when p_acepta_push then now() end);
  insert into public.preferencias_avisos (usuario_id) values (v_yo);
  insert into public.ligas_usuario (usuario_id, liga_id)
  select v_yo, id from public.ligas where activa and por_defecto;
end;
$$;

-- Edición del perfil: solo los campos que la persona puede tocar.
create function public.editar_perfil(
  p_usuario text default null,
  p_foto_url text default null,
  p_zona_horaria text default null,
  p_idioma text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  update public.perfiles set
    usuario = coalesce(p_usuario, usuario),
    foto_url = coalesce(p_foto_url, foto_url)
  where id = v_yo;
  update public.perfiles_privado set
    zona_horaria = coalesce(p_zona_horaria, zona_horaria),
    idioma = coalesce(p_idioma, idioma)
  where id = v_yo;
end;
$$;

revoke execute on function public.crear_perfil, public.editar_perfil, public.es_admin from public, anon;
grant execute on function public.crear_perfil, public.editar_perfil, public.es_admin to authenticated;
