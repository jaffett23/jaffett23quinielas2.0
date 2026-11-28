-- 010 · La ingesta programada
-- Cada pocos minutos el servidor pregunta qué ligas tienen algo vivo y solo esas
-- se piden a API-Sports; el calendario entero se repasa cada seis horas.
-- Postgres decide qué está vivo, con su reloj. Solo lo llama service_role.

-- Guardián: este archivo es de la base v2, nunca de la producción de v1.
do $$ begin
  if not exists (select 1 from pg_proc where proname = 'ingesta_liga' and pronamespace = 'public'::regnamespace) then
    raise exception 'Proyecto equivocado: falta ingesta_liga (009). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- Bitácora: una fila por liga y corrida. Es lo que mira quien administra cuando
-- un marcador no llega, y lo que dice cuánto gastamos de API-Sports.
create table if not exists public.ingesta_corridas (
  id bigint generated always as identity primary key,
  liga_id smallint references public.ligas,
  modo text not null check (modo in ('vivo', 'completo', 'manual')),
  empezo_en timestamptz not null default now(),
  duro_ms integer,
  partidos integer,
  cambios integer,
  error text
);
create index if not exists ingesta_corridas_reciente on public.ingesta_corridas (liga_id, empezo_en desc);
alter table public.ingesta_corridas enable row level security;
-- Sin políticas: nadie la lee desde la app; solo service_role.

-- Qué ligas tienen un partido vivo: en curso, o que debió empezar hace menos de
-- cuatro horas y el proveedor aún no lo da por terminado, o que empieza en los
-- próximos quince minutos (para tener la alineación y el horario al día).
create or replace function public.ligas_por_ingerir()
returns table (clave text, partidos integer)
language sql stable security definer set search_path = '' as $$
  select l.clave, count(*)::int
  from public.partidos p join public.ligas l on l.id = p.liga_id and l.activa
  where p.estatus = 'en_curso'
     or (p.estatus in ('programado', 'pospuesto')
         and p.inicia_en between now() - interval '4 hours' and now() + interval '15 minutes')
  group by l.clave, l.orden
  order by l.orden;
$$;

create or replace function public.registrar_ingesta(p_liga text, p_modo text, p_duro_ms integer, p_partidos integer, p_cambios integer, p_error text)
returns void
language sql security definer set search_path = '' as $$
  insert into public.ingesta_corridas (liga_id, modo, duro_ms, partidos, cambios, error)
  values ((select id from public.ligas where clave = p_liga), p_modo, p_duro_ms, p_partidos, p_cambios, left(p_error, 2000));
  -- Lo de más de treinta días ya no le sirve a nadie.
  delete from public.ingesta_corridas where empezo_en < now() - interval '30 days';
$$;

revoke all on table public.ingesta_corridas from public, anon, authenticated;
revoke execute on function public.ligas_por_ingerir, public.registrar_ingesta from public, anon, authenticated;

select 'ingesta_corridas' as objeto, to_regclass('public.ingesta_corridas') is not null as existe
union all select 'ligas_por_ingerir', to_regprocedure('public.ligas_por_ingerir()') is not null
union all select 'registrar_ingesta', to_regprocedure('public.registrar_ingesta(text,text,integer,integer,integer,text)') is not null;
