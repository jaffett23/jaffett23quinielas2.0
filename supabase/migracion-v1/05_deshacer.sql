-- Migración de la v1 · 5 · Deshacer
-- Devuelve la v2 a como estaba antes de 03_migrar: borra los grupos y las cuentas nuevas (lo
-- demás cuelga de ellas en cascada) y, para las cuentas fusionadas, recorre la bitácora al revés:
-- quita lo insertado y restaura lo cambiado. Después vuelve a calificar los partidos tocados.
-- Se corre en el ensayo para limpiar, y el día del relevo antes de migrar con los datos frescos.
create or replace function migracion_v1.deshacer() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b record;
  pk text;
  n_cuentas int; n_grupos int; n_bitacora int := 0;
  tocados bigint[];
begin
  if not exists (select 1 from migracion_v1.estado where migrado_en is not null) then
    return jsonb_build_object('nada', 'no hay migración aplicada');
  end if;
  select array_agg(distinct mp.v2) into tocados from migracion_v1.mapa_partidos mp;

  -- Antes de borrar: lo que se hizo con los grupos durante el ensayo se anota para la siguiente migración.
  insert into migracion_v1.ajustes_grupo (v1, accion, nombre)
  select mg.v1, case when g.id is null then 'borrar' else 'nombre' end, g.nombre
  from migracion_v1.mapa_grupos mg
  join migracion_v1.copia c on c.tabla = 'public.grupos' and (c.fila->>'id')::bigint = mg.v1
  left join public.grupos g on g.id = mg.v2
  where g.id is null or g.nombre <> left(c.fila->>'nombre', 40)
  on conflict (v1) do update set accion = excluded.accion, nombre = excluded.nombre, anotado_en = now();

  delete from public.grupos g using migracion_v1.mapa_grupos mg where g.id = mg.v2;
  get diagnostics n_grupos = row_count;

  -- Sin las cuentas nuevas no quedan amistades suyas; las de fusionados con fusionados van por bitácora.
  delete from auth.users u using migracion_v1.mapa_usuarios m where u.id = m.v2 and m.modo = 'nueva';
  get diagnostics n_cuentas = row_count;

  for b in select * from migracion_v1.bitacora order by id desc loop
    select string_agg(format('t.%I = r.%I', k, k), ' and ') into pk from jsonb_object_keys(b.clave) k;
    if b.accion = 'insertado' then
      execute format('delete from %s t using jsonb_populate_record(null::%s, $1) r where %s', b.tabla, b.tabla, pk) using b.clave;
    else
      execute format('update %s t set (%s) = (select %s from jsonb_populate_record(null::%s, $2) x) from jsonb_populate_record(null::%s, $1) r where %s',
        b.tabla,
        (select string_agg(quote_ident(k), ', ') from jsonb_object_keys(b.antes) k),
        (select string_agg('x.' || quote_ident(k), ', ') from jsonb_object_keys(b.antes) k),
        b.tabla, b.tabla, pk) using b.clave, b.antes;
    end if;
    n_bitacora := n_bitacora + 1;
  end loop;

  delete from migracion_v1.bitacora;
  delete from migracion_v1.mapa_grupos;
  update migracion_v1.estado set migrado_en = null, resumen = null;

  update public.partidos set calificado_en = null where id = any (tocados) and estatus in ('final', 'cancelado');
  return jsonb_build_object('grupos', n_grupos, 'cuentas', n_cuentas, 'bitacora', n_bitacora, 'calificar', public.calificar());
end;
$$;
revoke all on function migracion_v1.deshacer() from public, anon, authenticated;
