-- 076 · El tablero del panel: diez datos y las visitas por día
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 14 de diciembre de 2026; artefacto 67 «A · Diez tarjetas»
-- elegido el 15 de diciembre de 2026, con D1–D6 como se recomendaron
-- (docs/etapa-6/decisiones.md §12).
--
-- D1 · Qué cuenta como «activa». Hasta hoy la base no sabía cuándo alguien abre la
--      app. Desde esta migración la app anota UNA fila por persona y día al abrirse
--      (`registrar_visita`). Para el pasado, y como respaldo, cuentan también las
--      señales que ya había: guardar o cambiar una predicción, elegir en Último en
--      pie (país o grupo), tocar la plantilla de Fantasy, abrir con avisos (el
--      teléfono se vuelve a dar de alta: `aparatos.visto_en`) e iniciar sesión.
--      Las visitas se guardan 90 días: cada persona borra las suyas viejas al anotar
--      la de hoy, sin tarea aparte. Solo el día, la plataforma y la hora de la
--      primera apertura: nada de lo que se ve ni de cuánto tiempo.
-- D2 · A quién se cuenta: sin Pronos (es_ia), sin cuentas internas (063), sin la de
--      revisión de Apple (037) y sin las que esperan su borrado.
-- D4 · Cada cifra lleva la de antes: los 7 días previos; para «hoy», el mismo día de
--      la semana pasada.
-- D5 · Los días son de Ciudad de México, como el resto del panel. Se guarda en UTC.
-- D6 · Una sola lectura, `admin_tablero()`, detrás de `admin_ok()` (rol y segundo
--      factor), calculada en vivo. No escribe nada.
--
-- Idempotente. Se aplica en el SQL Editor.

do $$ begin
  if to_regprocedure('public.admin_ok()') is null
     or to_regclass('public.fantasy_plantillas') is null
     or to_regclass('public.uep_elecciones_grupo') is null then
    raise exception 'Proyecto equivocado: faltan admin_ok, fantasy_plantillas o uep_elecciones_grupo. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- 1 · Las visitas -----------------------------------------------------------
create table if not exists public.visitas (
  usuario_id uuid not null references public.perfiles on delete cascade,
  dia date not null,                       -- el día de Ciudad de México
  plataforma text not null check (plataforma in ('ios', 'android', 'web')),
  primera_en timestamptz not null default now(),
  primary key (usuario_id, dia)
);
create index if not exists visitas_dia on public.visitas (dia);
alter table public.visitas enable row level security;
-- Sin políticas: nadie la lee ni la escribe directo. Solo las dos funciones de abajo.
revoke all on table public.visitas from public, anon, authenticated;

create or replace function public.registrar_visita(p_plataforma text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  if v_yo is null then return; end if;
  if p_plataforma is null or p_plataforma not in ('ios', 'android', 'web') then raise exception 'plataforma_invalida'; end if;
  if not exists (select 1 from public.perfiles where id = v_yo) then return; end if;  -- aún sin completar el registro
  insert into public.visitas (usuario_id, dia, plataforma) values (v_yo, v_hoy, p_plataforma)
  on conflict (usuario_id, dia) do nothing;
  if found then
    delete from public.visitas where usuario_id = v_yo and dia < v_hoy - 90;
  end if;
end;
$$;

revoke execute on function public.registrar_visita(text) from public, anon;
grant execute on function public.registrar_visita(text) to authenticated;

-- 2 · El tablero --------------------------------------------------------------
create or replace function public.admin_tablero()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_zona constant text := 'America/Mexico_City';
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_desde timestamptz := ((now() at time zone 'America/Mexico_City')::date - 31)::timestamp at time zone 'America/Mexico_City';
  r jsonb;
begin
  perform public.admin_ok();

  with gente as (
    select p.id, (p.creado_en at time zone v_zona)::date as alta, p.pais_codigo, pp.origen_v1
    from public.perfiles p join public.perfiles_privado pp on pp.id = p.id
    where not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null
  ),
  senales as (
    select v.usuario_id as u, v.dia from public.visitas v where v.dia >= v_hoy - 30
    union all select x.usuario_id, (x.creado_en at time zone v_zona)::date from public.predicciones x where x.creado_en >= v_desde
    union all select x.usuario_id, (x.actualizado_en at time zone v_zona)::date from public.predicciones x where x.actualizado_en >= v_desde
    union all select x.usuario_id, (x.creado_en at time zone v_zona)::date from public.uep_elecciones x where x.creado_en >= v_desde
    union all select x.usuario_id, (x.creado_en at time zone v_zona)::date from public.uep_elecciones_grupo x where x.creado_en >= v_desde
    union all select x.usuario_id, (x.actualizada_en at time zone v_zona)::date from public.fantasy_plantillas x where x.actualizada_en >= v_desde
    union all select x.usuario_id, (x.visto_en at time zone v_zona)::date from public.aparatos x where x.visto_en >= v_desde
    union all select x.id, (x.last_sign_in_at at time zone v_zona)::date from auth.users x where x.last_sign_in_at >= v_desde
  ),
  act as (
    select distinct s.u, s.dia from senales s join gente g on g.id = s.u
    where s.dia between v_hoy - 29 and v_hoy
  ),
  dias as (select (v_hoy - 29 + i)::date as d from generate_series(0, 29) i),
  pred as (
    select x.usuario_id as u, (x.creado_en at time zone v_zona)::date as dia
    from public.predicciones x join gente g on g.id = x.usuario_id
    where x.creado_en >= v_desde
  ),
  semana as (select distinct u from act where dia > v_hoy - 7),
  antes as (select distinct u from act where dia <= v_hoy - 7 and dia > v_hoy - 14),
  grupos as (
    select gr.id, (gr.creado_en at time zone v_zona)::date as alta,
           (select count(*) from public.grupo_miembros gm join gente g on g.id = gm.usuario_id where gm.grupo_id = gr.id) as miembros
    from public.grupos gr where gr.archivado_en is null
  ),
  uep as (
    select e.usuario_id, bool_or(e.eliminado_en is null) as viva
    from public.uep_estado e join gente g on g.id = e.usuario_id
    join public.temporadas t on t.id = e.temporada_id and t.vigente
    where e.oficial group by e.usuario_id
  ),
  aparatos as (
    select distinct a.usuario_id, a.plataforma from public.aparatos a join gente g on g.id = a.usuario_id
  )
  select jsonb_build_object(
    'ahora', now(),
    'hoy', v_hoy,
    'registradas', jsonb_build_object(
      'total', (select count(*) from gente),
      'antes', (select count(*) from gente where alta <= v_hoy - 7),
      'nuevas_7d', (select count(*) from gente where alta > v_hoy - 7),
      'de_v1', (select count(*) from gente where origen_v1),
      'paises', coalesce((select jsonb_agg(jsonb_build_object('codigo', x.pais_codigo, 'nombre', coalesce(pa.nombre, x.pais_codigo), 'n', x.n) order by x.n desc, pa.nombre)
                          from (select pais_codigo, count(*) as n from gente group by pais_codigo) x
                          left join public.paises pa on pa.codigo = x.pais_codigo), '[]'::jsonb),
      'serie', (select jsonb_agg((select count(*) from gente where alta <= dias.d) order by dias.d) from dias)),
    'activas', jsonb_build_object(
      'hoy', (select count(*) from act where dia = v_hoy),
      'hoy_antes', (select count(*) from act where dia = v_hoy - 7),
      'semana', (select count(*) from semana),
      'semana_antes', (select count(*) from antes),
      'mes', (select count(distinct u) from act),
      'dia_promedio', round((select count(*) from act)::numeric / 30, 2),
      'vuelven', (select count(*) from semana where u in (select u from antes)),
      'serie', (select jsonb_agg((select count(*) from act where act.dia = dias.d) order by dias.d) from dias),
      'con_visitas_desde', (select min(dia) from public.visitas)),
    'predicciones', jsonb_build_object(
      'semana', (select count(*) from pred where dia > v_hoy - 7),
      'semana_antes', (select count(*) from pred where dia <= v_hoy - 7 and dia > v_hoy - 14),
      'llenaron', (select count(distinct u) from pred where dia > v_hoy - 7),
      'llenaron_antes', (select count(distinct u) from pred where dia <= v_hoy - 7 and dia > v_hoy - 14),
      'serie', (select jsonb_agg((select count(*) from pred where pred.dia = dias.d) order by dias.d) from dias)),
    'grupos', jsonb_build_object(
      'total', (select count(*) from grupos),
      'nuevos_7d', (select count(*) from grupos where alta > v_hoy - 7),
      'miembros_promedio', (select round(avg(miembros), 1) from grupos)),
    'juegos', jsonb_build_object(
      'uep', (select count(*) from uep),
      'uep_vivas', (select count(*) from uep where viva),
      'fantasy', (select count(distinct x.usuario_id) from public.fantasy_plantillas x join gente g on g.id = x.usuario_id
                  join public.temporadas t on t.id = x.temporada_id and t.vigente)),
    'avisos', jsonb_build_object(
      'personas', (select count(distinct usuario_id) from aparatos),
      'ios', (select count(*) from aparatos where plataforma = 'ios'),
      'android', (select count(*) from aparatos where plataforma = 'android'))
  ) into r;
  return r;
end;
$$;

revoke execute on function public.admin_tablero() from public, anon, authenticated;
grant execute on function public.admin_tablero() to authenticated;

-- Comprobación: quién puede ejecutar qué.
select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('admin_tablero', 'registrar_visita') order by 1;
