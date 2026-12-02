-- 035 · Términos de la v2 y reaceptación
-- Aprobados por Braulio el 2 de diciembre de 2026 (@jaffett23/legal, versión 2026-12-v1).
-- Un cambio MATERIAL obliga a aceptar de nuevo; lo decide una FECHA, no un número de versión
-- ('v10' va antes que 'v9' en orden alfabético y el fallo no avisa). Quien aceptó antes de
-- `config.terminos_material_desde` ve la pantalla de términos nuevos al entrar. Es el caso de
-- toda cuenta que llegue de la v1 con la migración (decisión 7).

do $$ begin
  if to_regclass('public.config') is null or to_regclass('public.perfiles_privado') is null then
    raise exception 'Proyecto equivocado: faltan config (005) o perfiles_privado (002). Esta migración es de jaffett23-v2.';
  end if;
end $$;

insert into public.config (clave, valor, nota)
values ('terminos_material_desde', to_jsonb('2026-12-03T00:00:00-06:00'::text),
        'Último cambio material de términos, privacidad o reglas. Quien aceptó antes, acepta de nuevo. La misma fecha que MATERIAL_DESDE en @jaffett23/legal.')
on conflict (clave) do nothing;

create or replace function public.terminos_pendientes()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(pp.acepto_terminos_en < (select (c.valor #>> '{}')::timestamptz from public.config c where c.clave = 'terminos_material_desde'), false)
  from public.perfiles_privado pp where pp.id = (select auth.uid());
$$;

create or replace function public.aceptar_terminos()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'sin_sesion'; end if;
  update public.perfiles_privado set acepto_terminos_en = now() where id = (select auth.uid());
end;
$$;

revoke execute on function public.terminos_pendientes, public.aceptar_terminos from public, anon, authenticated;
grant execute on function public.terminos_pendientes, public.aceptar_terminos to authenticated;

select (select valor from public.config where clave = 'terminos_material_desde') as corte,
       (select count(*) from public.perfiles_privado where acepto_terminos_en < '2026-12-03T00:00:00-06:00') as deben_aceptar;
