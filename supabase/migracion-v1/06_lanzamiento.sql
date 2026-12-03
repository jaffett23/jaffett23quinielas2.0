-- Migración de la v1 · 6 · El día del lanzamiento: todos sin Chispas
-- Decidido por Braulio el 3 de diciembre de 2026: todos arrancan sin Chispas el día del
-- lanzamiento. Se corre UNA vez, después de migrar y antes de abrir: borra el libro (las pruebas
-- de la tienda y de los retos), los saldos y lo comprado con ellas, y desviste los blobatares.
-- El libro es inmutable por diseño (disparador `inmutable`); aquí, y solo aquí, se apaga ese
-- disparador dentro de la misma transacción para vaciarlo.
create or replace function migracion_v1.sin_chispas(p_confirmo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if p_confirmo is distinct from 'todos sin chispas' then
    raise exception 'Para correrla: select migracion_v1.sin_chispas(''todos sin chispas'');';
  end if;
  r := jsonb_build_object(
    'libro', (select count(*) from public.monedas_libro),
    'saldos', (select count(*) from public.monedas_saldo),
    'inventario', (select count(*) from public.inventario),
    'vestidos', (select count(*) from public.blobatares where equipados <> '{}'::jsonb));
  alter table public.monedas_libro disable trigger inmutable;
  delete from public.monedas_libro;
  alter table public.monedas_libro enable trigger inmutable;
  delete from public.monedas_saldo;
  delete from public.inventario;
  update public.blobatares set equipados = '{}'::jsonb where equipados <> '{}'::jsonb;
  return r;
end;
$$;
revoke all on function migracion_v1.sin_chispas(text) from public, anon, authenticated;
