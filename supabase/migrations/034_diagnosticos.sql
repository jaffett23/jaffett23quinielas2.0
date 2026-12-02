-- 034 · Diagnósticos de la app
-- Decidido el 2 de diciembre de 2026: una actualización por OTA se bajaba y no se veía, y no había
-- cómo saber por qué. Yo › Ajustes › «Enviar diagnóstico» manda aquí el registro de expo-updates
-- del teléfono (24 h, como mucho 120 renglones). Solo se lee desde el SQL o el panel.

do $$ begin
  if to_regclass('public.perfiles') is null then
    raise exception 'Proyecto equivocado: falta perfiles. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create table if not exists public.diagnosticos_app (
  id bigint generated always as identity primary key,
  usuario_id uuid references public.perfiles on delete cascade,
  datos jsonb not null,
  creado_en timestamptz not null default now()
);
alter table public.diagnosticos_app enable row level security;

-- Cinco al día por cuenta y 200 KB cada uno.
create or replace function public.enviar_diagnostico(p_datos jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if pg_column_size(p_datos) > 200000 then raise exception 'muy_grande'; end if;
  if (select count(*) from public.diagnosticos_app where usuario_id = v_yo and creado_en > now() - interval '1 day') >= 5 then raise exception 'tope_diario'; end if;
  insert into public.diagnosticos_app (usuario_id, datos) values (v_yo, p_datos);
end;
$$;
revoke execute on function public.enviar_diagnostico from public, anon, authenticated;
grant execute on function public.enviar_diagnostico to authenticated;

select has_function_privilege('authenticated', 'public.enviar_diagnostico(jsonb)', 'execute') as autenticado;
