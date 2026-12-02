-- Migración de la v1 · 1 · Copiar
-- Trae a la v2 una foto de la v1, tabla por tabla, al esquema migracion_v1 (no expuesto por la API).
-- La conexión vive en el Vault de la v2 ('v1_conexion') y se abre en SOLO LECTURA: cada sesión
-- empieza con «set session characteristics as transaction read only», así que la v1 no se puede
-- tocar desde aquí aunque se quiera. Se puede correr las veces que haga falta: borra y vuelve a copiar.
do $$ begin
  if (select count(*) from public.ligas where clave = 'serie-a') = 0 then raise exception 'Este no es el proyecto de la v2'; end if;
end $$;

create extension if not exists dblink with schema extensions;
create schema if not exists migracion_v1;
revoke all on schema migracion_v1 from public, anon, authenticated;

create table if not exists migracion_v1.copia (
  tabla text not null,
  fila jsonb not null
);
create index if not exists copia_tabla on migracion_v1.copia (tabla);
create table if not exists migracion_v1.copias (tabla text primary key, filas int not null, copiada_en timestamptz not null default now());

create or replace function migracion_v1.copiar() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t text;
  n int;
  r jsonb := '{}';
  tablas text[] := array[
    'auth.users', 'auth.identities',
    'public.perfiles', 'public.paises', 'public.deportes', 'public.temporadas', 'public.periodos', 'public.equipos',
    'public.partidos', 'public.predicciones', 'public.puntajes_partido', 'public.puntajes_temporada', 'public.reconocimientos',
    'public.coronas_eliminatoria', 'public.ligas_usuario', 'public.equipos_favoritos', 'public.amistades', 'public.bloqueos',
    'public.grupos', 'public.grupo_miembros', 'public.uep_elecciones', 'public.uep_estado', 'public.reportes'];
begin
  perform extensions.dblink_connect('v1ro', (select decrypted_secret from vault.decrypted_secrets where name = 'v1_conexion'));
  perform extensions.dblink_exec('v1ro', 'set session characteristics as transaction read only');
  if (select ro from extensions.dblink('v1ro', 'select current_setting(''transaction_read_only'')') x(ro text)) <> 'on' then
    perform extensions.dblink_disconnect('v1ro');
    raise exception 'La conexión a la v1 no quedó en solo lectura';
  end if;
  delete from migracion_v1.copia;
  delete from migracion_v1.copias;
  foreach t in array tablas loop
    insert into migracion_v1.copia (tabla, fila)
    select t, j::jsonb from extensions.dblink('v1ro', format('select row_to_json(x)::text from %s x', t)) d(j text);
    get diagnostics n = row_count;
    insert into migracion_v1.copias (tabla, filas) values (t, n);
    r := r || jsonb_build_object(t, n);
  end loop;
  perform extensions.dblink_disconnect('v1ro');
  return r;
exception when others then
  begin perform extensions.dblink_disconnect('v1ro'); exception when others then null; end;
  raise;
end;
$$;
revoke all on function migracion_v1.copiar() from public, anon, authenticated;

select migracion_v1.copiar();
