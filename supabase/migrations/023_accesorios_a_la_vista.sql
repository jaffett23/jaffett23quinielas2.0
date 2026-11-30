-- 023 · Los accesorios, a la vista de todos
-- Decidido por Braulio el 30 de noviembre de 2026: los demás ven tu Blobatar con
-- lo que llevas puesto, en tablas, grupos y donde salga tu cara.
-- En vez de cambiar cada función que devuelve gente, la app pregunta UNA vez por
-- los usuarios que tiene en pantalla. Solo se contesta lo que cualquiera ve:
-- qué accesorios lleva puestos cada quien. Quien no lleva nada no viene.

do $$ begin
  if to_regprocedure('public.equipar(text, boolean)') is null then
    raise exception 'Proyecto equivocado: falta equipar (022). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.accesorios_de(p_usuarios text[])
returns table (usuario text, puestos jsonb)
language sql stable security definer set search_path = '' as $$
  select p.usuario::text, b.equipados->'puestos'
  from public.perfiles p join public.blobatares b on b.usuario_id = p.id
  where p.usuario = any (select x::extensions.citext from unnest(p_usuarios[1:200]) x)
    and jsonb_array_length(coalesce(b.equipados->'puestos', '[]'::jsonb)) > 0;
$$;

revoke execute on function public.accesorios_de(text[]) from public, anon, authenticated;
grant execute on function public.accesorios_de(text[]) to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'accesorios_de';
