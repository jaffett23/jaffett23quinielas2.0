-- 004 · Grupos, moneda virtual, tienda y Blobatar
-- La moneda es un libro de asientos que nunca se modifican. El saldo se deriva de él.

-- ── Moneda ──────────────────────────────────────────────────────────────────

create table public.monedas_libro (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfiles on delete cascade,
  monto integer not null check (monto <> 0),
  origen text not null default 'ganada' check (origen in ('ganada', 'comprada')),
  motivo text not null,
  referencia text not null,
  creado_en timestamptz not null default now(),
  unique (usuario_id, motivo, referencia)
);
create index monedas_libro_usuario on public.monedas_libro (usuario_id, creado_en desc);

create table public.monedas_saldo (
  usuario_id uuid primary key references public.perfiles on delete cascade,
  ganadas integer not null default 0 check (ganadas >= 0),
  compradas integer not null default 0 check (compradas >= 0)
);

create function public.monedas_libro_inmutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'el_libro_no_se_modifica';
end;
$$;
create trigger inmutable before update or delete on public.monedas_libro
  for each row when (pg_trigger_depth() = 0) execute function public.monedas_libro_inmutable();

create function public.monedas_libro_a_saldo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.monedas_saldo (usuario_id) values (new.usuario_id) on conflict do nothing;
  if new.origen = 'ganada' then
    update public.monedas_saldo set ganadas = ganadas + new.monto where usuario_id = new.usuario_id;
  else
    update public.monedas_saldo set compradas = compradas + new.monto where usuario_id = new.usuario_id;
  end if;
  return new;
end;
$$;
create trigger a_saldo after insert on public.monedas_libro
  for each row execute function public.monedas_libro_a_saldo();

-- Asentar: solo el servidor. Devuelve false si esa recompensa ya se había pagado.
create function public.monedas_asentar(p_usuario uuid, p_monto integer, p_motivo text, p_referencia text, p_origen text default 'ganada')
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.monedas_libro (usuario_id, monto, origen, motivo, referencia)
  values (p_usuario, p_monto, p_origen, p_motivo, p_referencia)
  on conflict (usuario_id, motivo, referencia) do nothing;
  return found;
end;
$$;
revoke execute on function public.monedas_asentar from public, anon, authenticated;

-- ── Tienda y Blobatar ───────────────────────────────────────────────────────

create table public.articulos (
  id integer generated always as identity primary key,
  clave text not null unique,
  tipo text not null check (tipo in ('corona', 'gorra', 'lentes', 'jersey', 'marco', 'efecto', 'vida')),
  rareza text not null default 'comun' check (rareza in ('comun', 'raro', 'epico', 'legendario')),
  precio integer check (precio > 0),
  obtencion text not null default 'tienda' check (obtencion in ('tienda', 'logro', 'racha')),
  activo boolean not null default true
);

create table public.inventario (
  usuario_id uuid not null references public.perfiles on delete cascade,
  articulo_id integer not null references public.articulos,
  obtenido_en timestamptz not null default now(),
  primary key (usuario_id, articulo_id)
);

create table public.blobatares (
  usuario_id uuid primary key references public.perfiles on delete cascade,
  semilla bigint not null,
  equipados jsonb not null default '{}'
);

-- Comprar un accesorio: descuenta y entrega en una sola transacción.
-- Gasta primero la moneda comprada; la ganada se reserva para pozos.
create function public.comprar_articulo(p_articulo integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_precio integer;
  v_saldo public.monedas_saldo%rowtype;
  v_de_compradas integer;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select precio into v_precio from public.articulos
  where id = p_articulo and activo and obtencion = 'tienda' and tipo <> 'vida';
  if v_precio is null then raise exception 'articulo_no_disponible'; end if;
  if exists (select 1 from public.inventario where usuario_id = v_yo and articulo_id = p_articulo) then
    raise exception 'ya_lo_tienes';
  end if;

  select * into v_saldo from public.monedas_saldo where usuario_id = v_yo for update;
  if not found or v_saldo.ganadas + v_saldo.compradas < v_precio then raise exception 'saldo_insuficiente'; end if;

  v_de_compradas := least(v_saldo.compradas, v_precio);
  if v_de_compradas > 0 then
    insert into public.monedas_libro (usuario_id, monto, origen, motivo, referencia)
    values (v_yo, -v_de_compradas, 'comprada', 'compra_articulo', p_articulo::text);
  end if;
  if v_precio - v_de_compradas > 0 then
    insert into public.monedas_libro (usuario_id, monto, origen, motivo, referencia)
    values (v_yo, -(v_precio - v_de_compradas), 'ganada', 'compra_articulo_g', p_articulo::text);
  end if;
  insert into public.inventario (usuario_id, articulo_id) values (v_yo, p_articulo);
end;
$$;
revoke execute on function public.comprar_articulo from public, anon;
grant execute on function public.comprar_articulo to authenticated;

-- ── Grupos ──────────────────────────────────────────────────────────────────

create table public.grupos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 3 and 40),
  imagen_url text,
  imagen_estado text not null default 'sin_imagen' check (imagen_estado in ('sin_imagen', 'en_revision', 'aprobada', 'rechazada')),
  liga_id smallint not null references public.ligas,
  modalidad public.modalidad not null default 'quiniela',
  publico boolean not null default false,
  codigo text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  admin_id uuid not null references public.perfiles,
  creado_en timestamptz not null default now()
);
create index grupos_catalogo on public.grupos (liga_id, modalidad) where publico;

create table public.grupo_miembros (
  grupo_id uuid not null references public.grupos on delete cascade,
  usuario_id uuid not null references public.perfiles on delete cascade,
  favorito boolean not null default false,
  unido_en timestamptz not null default now(),
  primary key (grupo_id, usuario_id)
);
create index grupo_miembros_usuario on public.grupo_miembros (usuario_id);

alter table public.reportes add constraint reportes_grupo_fk foreign key (grupo_id) references public.grupos on delete set null;

create table public.grupo_invitaciones (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos on delete cascade,
  de_id uuid not null references public.perfiles on delete cascade,
  para_id uuid not null references public.perfiles on delete cascade,
  estatus text not null default 'pendiente' check (estatus in ('pendiente', 'aceptada', 'rechazada')),
  creado_en timestamptz not null default now(),
  unique (grupo_id, para_id)
);

create table public.pozos (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos on delete cascade,
  temporada_id integer not null references public.temporadas,
  jornada_id integer references public.jornadas,
  cuota integer not null check (cuota > 0),
  reparto smallint[] not null check (cardinality(reparto) between 1 and 5),
  estado text not null default 'abierto' check (estado in ('abierto', 'cerrado', 'repartido', 'cancelado')),
  creado_en timestamptz not null default now()
);

create table public.pozo_aportes (
  pozo_id bigint not null references public.pozos on delete cascade,
  usuario_id uuid not null references public.perfiles on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (pozo_id, usuario_id)
);

create function public.es_miembro(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.grupo_miembros where grupo_id = p_grupo and usuario_id = (select auth.uid()));
$$;

create function public.crear_grupo(p_nombre text, p_liga smallint, p_modalidad public.modalidad, p_publico boolean)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_id uuid;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not exists (select 1 from public.ligas where id = p_liga and activa and p_modalidad = any (modalidades)) then
    raise exception 'modalidad_no_disponible';
  end if;
  insert into public.grupos (nombre, liga_id, modalidad, publico, admin_id)
  values (trim(p_nombre), p_liga, p_modalidad, p_publico, v_yo) returning id into v_id;
  insert into public.grupo_miembros (grupo_id, usuario_id) values (v_id, v_yo);
  insert into public.ligas_usuario (usuario_id, liga_id) values (v_yo, p_liga) on conflict do nothing;
  return v_id;
end;
$$;

-- Entrar por código (privado o público) o por id (solo público). Tope de 100.
create function public.unirse_a_grupo(p_codigo text default null, p_grupo uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_grupo public.grupos%rowtype;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_codigo is not null then
    select * into v_grupo from public.grupos where codigo = upper(trim(p_codigo)) for update;
  else
    select * into v_grupo from public.grupos where id = p_grupo and publico for update;
  end if;
  if not found then raise exception 'grupo_no_encontrado'; end if;
  if (select count(*) from public.grupo_miembros where grupo_id = v_grupo.id) >= 100 then raise exception 'grupo_lleno'; end if;

  insert into public.grupo_miembros (grupo_id, usuario_id) values (v_grupo.id, v_yo) on conflict do nothing;
  insert into public.ligas_usuario (usuario_id, liga_id) values (v_yo, v_grupo.liga_id) on conflict do nothing;
  return v_grupo.id;
end;
$$;

-- Salir. Si sale quien administra, pasa al miembro más antiguo; el último en salir borra el grupo.
create function public.salir_de_grupo(p_grupo uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_siguiente uuid;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  delete from public.grupo_miembros where grupo_id = p_grupo and usuario_id = v_yo;
  if not found then return; end if;

  select usuario_id into v_siguiente from public.grupo_miembros where grupo_id = p_grupo order by unido_en limit 1;
  if v_siguiente is null then
    delete from public.grupos where id = p_grupo;
  else
    update public.grupos set admin_id = v_siguiente where id = p_grupo and admin_id = v_yo;
  end if;
end;
$$;

revoke execute on function public.es_miembro, public.crear_grupo, public.unirse_a_grupo, public.salir_de_grupo from public, anon;
grant execute on function public.es_miembro, public.crear_grupo, public.unirse_a_grupo, public.salir_de_grupo to authenticated;

alter table public.monedas_libro enable row level security;
alter table public.monedas_saldo enable row level security;
alter table public.articulos enable row level security;
alter table public.inventario enable row level security;
alter table public.blobatares enable row level security;
alter table public.grupos enable row level security;
alter table public.grupo_miembros enable row level security;
alter table public.grupo_invitaciones enable row level security;
alter table public.pozos enable row level security;
alter table public.pozo_aportes enable row level security;

create policy lectura_propia on public.monedas_libro for select to authenticated using (usuario_id = (select auth.uid()));
create policy lectura_propia on public.monedas_saldo for select to authenticated using (usuario_id = (select auth.uid()));
create policy lectura_con_sesion on public.articulos for select to authenticated using (activo);
create policy lectura_con_sesion on public.inventario for select to authenticated using (true);
create policy lectura_con_sesion on public.blobatares for select to authenticated using (true);

create policy publicos_o_propios on public.grupos for select to authenticated
  using (publico or (select public.es_miembro(id)));
create policy edita_quien_administra on public.grupos for update to authenticated
  using (admin_id = (select auth.uid())) with check (admin_id = (select auth.uid()));
create policy del_grupo_visible on public.grupo_miembros for select to authenticated
  using ((select public.es_miembro(grupo_id)) or exists (select 1 from public.grupos g where g.id = grupo_id and g.publico));
create policy marca_su_favorito on public.grupo_miembros for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy del_par on public.grupo_invitaciones for select to authenticated
  using ((select auth.uid()) in (de_id, para_id));
create policy del_grupo on public.pozos for select to authenticated using ((select public.es_miembro(grupo_id)));
create policy del_grupo on public.pozo_aportes for select to authenticated
  using (exists (select 1 from public.pozos z where z.id = pozo_id and (select public.es_miembro(z.grupo_id))));

-- Quien administra edita nombre, imagen y visibilidad; nada más.
revoke update on public.grupos from authenticated;
grant update (nombre, publico) on public.grupos to authenticated;
revoke update on public.grupo_miembros from authenticated;
grant update (favorito) on public.grupo_miembros to authenticated;
