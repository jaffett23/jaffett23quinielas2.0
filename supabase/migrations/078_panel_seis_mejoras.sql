-- 078 · Seis mejoras del panel: campana, Cuentas, cajón del tablero, correo diario,
--       piezas nuevas en la Tienda y lo que gasta Pronos
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 18 de diciembre de 2026; artefacto 69 elegido ese día a las
-- 16:46 de Ciudad de México (docs/etapa-6/decisiones.md §13):
--
--   · Campana (B, el globo) · D1: junta los casos de la Bandeja y las incidencias de
--     Salud, más el aviso de Pronos al 80 % de su presupuesto. `admin_campana()`.
--   · Cuentas (B, tarjetas) y el cajón de cada tarjeta del tablero (A) · D3/D4: una sola
--     lista con filtros, `admin_lista_cuentas()`. Las activas se cuentan igual que en el
--     tablero (076), así la tarjeta y su cajón dicen el mismo número.
--   · Correo de las 8:00 (B, el tablero chico) · D5: SOLO a la dirección que diga
--     `config.resumen_correo` (hoy braulio.rl@jaffett23.com). `resumen_diario()` lo arma
--     el servidor; `resumen_marcar()` impide mandar dos el mismo día.
--   · Tienda (A, ficha con vista previa) · D6/D7: una pieza nueva nace como recolor de
--     una del código o con un dibujo SVG subido (saneado en el panel y otra vez al
--     dibujarse; aquí, además, una restricción que rechaza lo obvio). Nace apagada. Se
--     editan nombre (es/en), rareza, orden; precio y encendido siguen en
--     admin_articulo_cambiar. Colores y dibujo solo mientras nadie la tenga.
--   · Pronos (A, en Salud) · D9/D10: una fila por llamada al modelo con sus tokens; el
--     precio por millón vive en config; tope de 20 dólares al mes: al llegar, la voz se
--     calla (la ingesta escribe con plantilla) hasta el día 1 (mes UTC, como factura
--     Anthropic).
--
-- Idempotente. Se aplica en el SQL Editor.

do $$ begin
  if to_regprocedure('public.admin_ok()') is null
     or to_regclass('public.visitas') is null
     or to_regclass('public.articulos') is null
     or to_regprocedure('public.incidencias()') is null then
    raise exception 'Proyecto equivocado: faltan admin_ok, visitas (076), articulos o incidencias. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- 1 · Lo que se enciende con una fila ----------------------------------------
insert into public.config (clave, valor, nota) values
  ('pronos_consumo', jsonb_build_object(
     'presupuesto_usd', 20,
     'precios', jsonb_build_object('claude-opus-5-5', jsonb_build_object('entrada', 4, 'salida', 20, 'cache_lectura', 0.2, 'cache_escritura', 5))),
   'Dólares por millón de tokens de cada modelo y el tope al mes (078, decidido el 18 dic 2026). Al llegar al tope, la voz de Pronos se calla hasta el día 1.'),
  ('resumen_correo', jsonb_build_object('activo', true, 'a', jsonb_build_array('braulio.rl@jaffett23.com')),
   'El correo de las 8:00 de Ciudad de México con el tablero de ayer (078). Solo a estas direcciones.')
on conflict (clave) do nothing;

-- 2 · Lo que gasta Pronos ----------------------------------------------------
create table if not exists public.ia_consumo (
  id bigint generated always as identity primary key,
  creado_en timestamptz not null default now(),
  uso text not null check (uso in ('razones', 'resumen')),
  modelo text not null check (char_length(modelo) <= 60),
  entrada integer not null check (entrada >= 0),
  salida integer not null check (salida >= 0),
  cache_lectura integer not null default 0 check (cache_lectura >= 0),
  cache_escritura integer not null default 0 check (cache_escritura >= 0),
  costo_usd numeric(12, 6) not null check (costo_usd >= 0),
  detalle text check (char_length(detalle) <= 200)
);
create index if not exists ia_consumo_creado on public.ia_consumo (creado_en);
alter table public.ia_consumo enable row level security;
revoke all on table public.ia_consumo from public, anon, authenticated;

-- El mes de la factura: el de UTC.
create or replace function public.pronos_gastado_mes()
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(sum(costo_usd), 0) from public.ia_consumo
  where creado_en >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
$$;

create or replace function public.pronos_presupuesto()
returns jsonb language sql stable security definer set search_path = '' as $$
  with c as (select coalesce((valor->>'presupuesto_usd')::numeric, 0) as tope from public.config where clave = 'pronos_consumo'),
       g as (select public.pronos_gastado_mes() as gastado)
  select jsonb_build_object('gastado', round((select gastado from g), 4), 'tope', coalesce((select tope from c), 0),
    'puede', coalesce((select tope from c), 0) > 0 and (select gastado from g) < coalesce((select tope from c), 0),
    'pct', case when coalesce((select tope from c), 0) > 0 then round(100 * (select gastado from g) / (select tope from c), 1) end);
$$;

-- La anota la ingesta después de cada llamada (con la llave del servidor).
create or replace function public.pronos_anotar_consumo(p_uso text, p_modelo text, p_entrada integer, p_salida integer,
  p_cache_lectura integer default 0, p_cache_escritura integer default 0, p_detalle text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  pr jsonb := (select coalesce(valor->'precios'->p_modelo, valor->'precios'->'claude-opus-5-5') from public.config where clave = 'pronos_consumo');
  v numeric;
begin
  if pr is null then raise exception 'sin_precio'; end if;
  v := (coalesce(p_entrada, 0) * (pr->>'entrada')::numeric + coalesce(p_salida, 0) * (pr->>'salida')::numeric
       + coalesce(p_cache_lectura, 0) * coalesce((pr->>'cache_lectura')::numeric, 0) + coalesce(p_cache_escritura, 0) * coalesce((pr->>'cache_escritura')::numeric, 0)) / 1000000;
  insert into public.ia_consumo (uso, modelo, entrada, salida, cache_lectura, cache_escritura, costo_usd, detalle)
  values (p_uso, left(p_modelo, 60), greatest(coalesce(p_entrada, 0), 0), greatest(coalesce(p_salida, 0), 0),
          greatest(coalesce(p_cache_lectura, 0), 0), greatest(coalesce(p_cache_escritura, 0), 0), round(v, 6), left(p_detalle, 200));
  delete from public.ia_consumo where creado_en < now() - interval '400 days';
  return public.pronos_presupuesto() || jsonb_build_object('costo', round(v, 6));
end;
$$;

create or replace function public.admin_pronos_consumo()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoy date := (now() at time zone 'utc')::date;
  v_mes timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
begin
  perform public.admin_ok();
  return public.pronos_presupuesto() || jsonb_build_object(
    'mes', (select jsonb_build_object('llamadas', count(*), 'entrada', coalesce(sum(entrada), 0), 'salida', coalesce(sum(salida), 0),
                    'cache_lectura', coalesce(sum(cache_lectura), 0), 'cache_escritura', coalesce(sum(cache_escritura), 0))
            from public.ia_consumo where creado_en >= v_mes),
    'por_uso', coalesce((select jsonb_object_agg(uso, jsonb_build_object('llamadas', n, 'costo', costo))
                         from (select uso, count(*) as n, round(sum(costo_usd), 4) as costo from public.ia_consumo where creado_en >= v_mes group by uso) x), '{}'::jsonb),
    'serie', (select jsonb_agg(jsonb_build_object('dia', d, 'costo', coalesce((select round(sum(costo_usd), 4) from public.ia_consumo c where (c.creado_en at time zone 'utc')::date = d), 0)) order by d)
              from generate_series(v_hoy - 29, v_hoy, interval '1 day') g(x), lateral (select g.x::date as d) dd),
    'ultimas', coalesce((select jsonb_agg(jsonb_build_object('fecha', creado_en, 'uso', uso, 'modelo', modelo, 'entrada', entrada, 'salida', salida,
                                  'cache', cache_lectura + cache_escritura, 'costo', costo_usd, 'detalle', detalle) order by creado_en desc)
                         from (select * from public.ia_consumo order by creado_en desc limit 12) u), '[]'::jsonb),
    'precios', (select valor->'precios' from public.config where clave = 'pronos_consumo'),
    'desde', (select min(creado_en) from public.ia_consumo));
end;
$$;

-- 3 · El tablero, también para el correo --------------------------------------
-- Lo mismo que admin_tablero (076), sin la puerta: lo llaman admin_tablero (tras
-- admin_ok) y resumen_diario (solo el servidor). Nadie más lo puede ejecutar.
create or replace function public.tablero_datos()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_zona constant text := 'America/Mexico_City';
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_desde timestamptz := ((now() at time zone 'America/Mexico_City')::date - 31)::timestamp at time zone 'America/Mexico_City';
  r jsonb;
begin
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

create or replace function public.admin_tablero()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return public.tablero_datos();
end;
$$;

-- 4 · Cuentas: la lista y el cajón de las tarjetas ----------------------------
-- p_filtro: todas · nuevas_7 · activas_hoy · activas_7 · activas_30 · no_volvieron ·
-- sin_llenar · uep · fantasy · sin_avisos · suspendidas · borrandose.
-- p_orden: ultima · alta · predicciones · usuario. 48 por página.
-- Los números (conteos) no cuentan a Pronos, a las cuentas internas, a la de revisión
-- ni a las que esperan su borrado (como el tablero). Pronos sale en «todas» con su
-- etiqueta IA (D3).
create or replace function public.admin_lista_cuentas(p_filtro text default 'todas', p_orden text default 'ultima', p_pagina integer default 1, p_buscar text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_zona constant text := 'America/Mexico_City';
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_desde timestamptz := ((now() at time zone 'America/Mexico_City')::date - 31)::timestamp at time zone 'America/Mexico_City';
  v_filtro text := coalesce(nullif(trim(p_filtro), ''), 'todas');
  v_orden text := coalesce(nullif(trim(p_orden), ''), 'ultima');
  v_pagina integer := greatest(coalesce(p_pagina, 1), 1);
  v_buscar text := lower(trim(coalesce(p_buscar, '')));
  r jsonb;
begin
  perform public.admin_ok();
  if v_filtro not in ('todas', 'nuevas_7', 'activas_hoy', 'activas_7', 'activas_30', 'no_volvieron', 'sin_llenar', 'uep', 'fantasy', 'sin_avisos', 'suspendidas', 'borrandose') then
    raise exception 'filtro_invalido';
  end if;
  if v_orden not in ('ultima', 'alta', 'predicciones', 'usuario') then raise exception 'orden_invalido'; end if;
  if char_length(v_buscar) = 1 then v_buscar := ''; end if;

  with todos as (
    select p.id, p.usuario::text as usuario, p.pais_codigo as pais, p.creado_en as alta, p.es_ia, pp.cuenta_interna, pp.es_revision,
           pp.borrado_solicitado_en is not null as borrado, coalesce(pp.suspendida_hasta > now(), false) as suspendida, u.email as correo, u.last_sign_in_at,
           (not p.es_ia and not pp.cuenta_interna and not pp.es_revision and pp.borrado_solicitado_en is null) as cuenta
    from public.perfiles p join public.perfiles_privado pp on pp.id = p.id join auth.users u on u.id = p.id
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
  act as (select distinct s.u, s.dia from senales s where s.dia between v_hoy - 29 and v_hoy),
  pred7 as (select distinct x.usuario_id as u from public.predicciones x where (x.creado_en at time zone v_zona)::date > v_hoy - 7),
  uep as (select distinct e.usuario_id as u from public.uep_estado e join public.temporadas t on t.id = e.temporada_id and t.vigente where e.oficial),
  fan as (select distinct x.usuario_id as u from public.fantasy_plantillas x join public.temporadas t on t.id = x.temporada_id and t.vigente),
  apa as (select distinct a.usuario_id as u from public.aparatos a),
  marcas as (
    select t.*,
      (t.alta at time zone v_zona)::date > v_hoy - 7 as nueva,
      exists (select 1 from act where act.u = t.id and act.dia = v_hoy) as hoy,
      exists (select 1 from act where act.u = t.id and act.dia > v_hoy - 7) as semana,
      exists (select 1 from act where act.u = t.id) as mes,
      exists (select 1 from act where act.u = t.id and act.dia <= v_hoy - 7 and act.dia > v_hoy - 14) as antes,
      exists (select 1 from pred7 where pred7.u = t.id) as lleno,
      exists (select 1 from uep where uep.u = t.id) as en_uep,
      exists (select 1 from fan where fan.u = t.id) as en_fantasy,
      exists (select 1 from apa where apa.u = t.id) as con_avisos
    from todos t
  ),
  cumple as (
    select m.*, case v_filtro
      when 'todas' then m.cuenta or m.es_ia
      when 'nuevas_7' then m.cuenta and m.nueva
      when 'activas_hoy' then m.cuenta and m.hoy
      when 'activas_7' then m.cuenta and m.semana
      when 'activas_30' then m.cuenta and m.mes
      when 'no_volvieron' then m.cuenta and m.antes and not m.semana
      when 'sin_llenar' then m.cuenta and m.semana and not m.lleno
      when 'uep' then m.cuenta and m.en_uep
      when 'fantasy' then m.cuenta and m.en_fantasy
      when 'sin_avisos' then m.cuenta and not m.con_avisos
      when 'suspendidas' then m.suspendida and not m.es_ia
      when 'borrandose' then m.borrado and not m.es_ia
    end as entra
    from marcas m
  ),
  elegidas as (
    select c.* from cumple c
    where c.entra and (v_buscar = '' or lower(c.usuario) like '%' || v_buscar || '%' or lower(coalesce(c.correo, '')) like '%' || v_buscar || '%')
  ),
  con_datos as (
    select e.*,
      greatest((select max(v.dia) from public.visitas v where v.usuario_id = e.id)::timestamp at time zone v_zona,
               (select max(greatest(x.creado_en, x.actualizado_en)) from public.predicciones x where x.usuario_id = e.id),
               (select max(x.creado_en) from public.uep_elecciones x where x.usuario_id = e.id),
               (select max(x.actualizada_en) from public.fantasy_plantillas x where x.usuario_id = e.id),
               (select max(x.visto_en) from public.aparatos x where x.usuario_id = e.id),
               e.last_sign_in_at) as ultima,
      (select count(*) from public.predicciones x where x.usuario_id = e.id and x.creado_en > now() - interval '30 days') as pred_30,
      (select count(*) from public.grupo_miembros gm join public.grupos g on g.id = gm.grupo_id and g.archivado_en is null where gm.usuario_id = e.id) as grupos
    from elegidas e
  ),
  pagina as (
    select * from con_datos
    order by case when v_orden = 'usuario' then lower(usuario) end,
             case when v_orden = 'alta' then alta end desc,
             case when v_orden = 'predicciones' then pred_30 end desc,
             ultima desc nulls last, lower(usuario)
    limit 48 offset (v_pagina - 1) * 48
  )
  select jsonb_build_object(
    'filtro', v_filtro, 'orden', v_orden, 'pagina', v_pagina, 'por_pagina', 48, 'buscar', nullif(v_buscar, ''),
    'total', (select count(*) from elegidas),
    'conteos', (select jsonb_build_object(
        'todas', count(*) filter (where cuenta), 'nuevas_7', count(*) filter (where cuenta and nueva),
        'activas_hoy', count(*) filter (where cuenta and hoy), 'activas_7', count(*) filter (where cuenta and semana),
        'activas_30', count(*) filter (where cuenta and mes), 'no_volvieron', count(*) filter (where cuenta and antes and not semana),
        'sin_llenar', count(*) filter (where cuenta and semana and not lleno), 'uep', count(*) filter (where cuenta and en_uep),
        'fantasy', count(*) filter (where cuenta and en_fantasy), 'sin_avisos', count(*) filter (where cuenta and not con_avisos),
        'suspendidas', count(*) filter (where suspendida and not es_ia), 'borrandose', count(*) filter (where borrado and not es_ia)) from marcas),
    'filas', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'usuario', x.usuario, 'pais', x.pais, 'alta', x.alta, 'ultima', x.ultima, 'predicciones_30', x.pred_30, 'grupos', x.grupos,
        'avisos', x.con_avisos, 'es_ia', x.es_ia, 'interna', x.cuenta_interna, 'suspendida', x.suspendida, 'borrado', x.borrado,
        'semilla', b.semilla, 'puestos', coalesce(b.equipados->'puestos', '[]'::jsonb))
        order by case when v_orden = 'usuario' then lower(x.usuario) end,
                 case when v_orden = 'alta' then x.alta end desc,
                 case when v_orden = 'predicciones' then x.pred_30 end desc,
                 x.ultima desc nulls last, lower(x.usuario))
      from pagina x left join public.blobatares b on b.usuario_id = x.id), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;

-- 5 · La campana ---------------------------------------------------------------
create or replace function public.admin_campana()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_p jsonb := public.pronos_presupuesto();
begin
  perform public.admin_ok();
  return jsonb_build_object(
    'casos_total', (select count(*) from public.reportes where atendido_en is null),
    'casos', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'tipo', case when r.motivo = 'expulsion_injusta' then 'reclamo' else 'reporte' end,
          'motivo', r.motivo, 'creado_en', r.creado_en, 'vence_en', r.creado_en + interval '48 hours', 'de', de.usuario, 'contra', con.usuario, 'grupo', g.nombre)
        order by r.creado_en)
      from (select * from public.reportes where atendido_en is null order by creado_en limit 6) r
      left join public.perfiles de on de.id = r.reportante_id
      left join public.perfiles con on con.id = r.usuario_id
      left join public.grupos g on g.id = r.grupo_id), '[]'::jsonb),
    'incidencias_total', (select count(*) from public.incidencias()),
    'incidencias', coalesce((select jsonb_agg(jsonb_build_object('clave', i.clave, 'tipo', i.tipo, 'titulo', i.titulo, 'detalle', i.detalle, 'desde', i.desde) order by i.desde)
      from (select * from public.incidencias() order by desde limit 6) i), '[]'::jsonb),
    'pronos', case when coalesce((v_p->>'pct')::numeric, 0) >= 80 then v_p end);
end;
$$;

-- La insignia ámbar del menú cuenta también el aviso de Pronos.
create or replace function public.admin_estado()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('usuario', (select usuario from public.perfiles where id = (select auth.uid())),
    'es_admin', public.es_admin(), 'aal', coalesce((select auth.jwt()) ->> 'aal', 'aal1'),
    'pendientes', case when public.es_admin() and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' then (select count(*) from public.reportes where atendido_en is null) end,
    'incidencias', case when public.es_admin() and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' then (select count(*) from public.incidencias())
      + case when coalesce((public.pronos_presupuesto()->>'pct')::numeric, 0) >= 80 then 1 else 0 end end);
$$;

-- 6 · Piezas nuevas en la Tienda -------------------------------------------------
alter table public.articulos add column if not exists nombre_es text;
alter table public.articulos add column if not exists nombre_en text;
alter table public.articulos add column if not exists base text;
alter table public.articulos add column if not exists colores jsonb;
alter table public.articulos add column if not exists dibujo jsonb;
alter table public.articulos add column if not exists orden smallint;
alter table public.articulos add column if not exists creada_en timestamptz;
alter table public.articulos add column if not exists creada_por uuid references public.perfiles on delete set null;

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.articulos'::regclass and conname = 'articulos_nombres') then
    alter table public.articulos add constraint articulos_nombres check (
      (nombre_es is null or char_length(trim(nombre_es)) between 2 and 40) and (nombre_en is null or char_length(trim(nombre_en)) between 2 and 40));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.articulos'::regclass and conname = 'articulos_un_dibujo') then
    alter table public.articulos add constraint articulos_un_dibujo check (base is null or dibujo is null);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.articulos'::regclass and conname = 'articulos_colores') then
    alter table public.articulos add constraint articulos_colores check (colores is null or (base is not null and jsonb_typeof(colores) = 'object'));
  end if;
  -- El saneador de verdad está en packages/reglas (sanearSvg), en el panel y en la app.
  -- Esto es la última red: forma, tamaño y nada que huela a código o a enlace.
  if not exists (select 1 from pg_constraint where conrelid = 'public.articulos'::regclass and conname = 'articulos_dibujo') then
    alter table public.articulos add constraint articulos_dibujo check (dibujo is null or (
      jsonb_typeof(dibujo) = 'object' and dibujo->>'capa' in ('del', 'det', 'fon') and dibujo->>'ancla' in ('cabeza', 'mano_der', 'mano_izq', 'fijo')
      and char_length(dibujo->>'svg') between 10 and 8192
      and (dibujo->>'svg') !~* '(<\s*/?\s*(script|style|image|use|a|foreignobject|iframe|object|embed|text|animate|set)\y|\son[a-z]+\s*=|href|javascript:|data:|url\(\s*[^#\s])'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.articulos'::regclass and conname = 'articulos_orden') then
    alter table public.articulos add constraint articulos_orden check (orden is null or orden between 0 and 999);
  end if;
end $$;

-- Lo que la app necesita para dibujar las piezas que no están en su código. Público:
-- también se dibujan en las tablas de quien no ha entrado. Sin precio ni quién las tiene.
create or replace function public.piezas_extra()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('clave', a.clave, 'ranura', a.ranura, 'base', a.base, 'colores', a.colores, 'dibujo', a.dibujo,
                                               'nombre', jsonb_build_object('es', a.nombre_es, 'en', coalesce(a.nombre_en, a.nombre_es))) order by a.id), '[]'::jsonb)
  from public.articulos a where a.base is not null or a.dibujo is not null;
$$;

-- La tienda de la app: con el nombre de la base cuando lo hay y el orden del panel.
create or replace function public.tienda_abierta()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'chispas', coalesce((select s.ganadas from public.monedas_saldo s where s.usuario_id = (select auth.uid())), 0),
    'articulos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'clave', a.clave, 'tipo', a.tipo, 'ranura', a.ranura, 'rareza', a.rareza, 'precio', a.precio, 'obtencion', a.obtencion,
        'nombre', case when a.nombre_es is not null then jsonb_build_object('es', a.nombre_es, 'en', coalesce(a.nombre_en, a.nombre_es)) end,
        'tengo', i.articulo_id is not null,
        'puesto', coalesce((select b.equipados->'puestos' ? a.clave from public.blobatares b where b.usuario_id = (select auth.uid())), false))
        order by array_position(array['cabeza', 'cara', 'cuello', 'mano', 'marco', 'efecto', 'fondo'], a.ranura), a.obtencion desc, coalesce(a.orden, 500), a.precio nulls last, a.id)
      from public.articulos a
      left join public.inventario i on i.articulo_id = a.id and i.usuario_id = (select auth.uid())
      where a.activo and a.tipo <> 'vida' and a.moneda = 'chispas'), '[]'::jsonb));
$$;

create or replace function public.admin_catalogo()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'clave', a.clave, 'tipo', a.tipo, 'ranura', a.ranura, 'rareza', a.rareza, 'precio', a.precio,
      'obtencion', a.obtencion, 'activo', a.activo, 'nombre_es', a.nombre_es, 'nombre_en', a.nombre_en, 'base', a.base, 'colores', a.colores, 'dibujo', a.dibujo,
      'orden', a.orden, 'nueva', a.creada_en is not null,
      'tienen', (select count(*) from public.inventario i where i.articulo_id = a.id),
      'regaladas', (select count(*) from public.inventario i where i.articulo_id = a.id and i.regalada_por is not null),
      'puestos', (select count(*) from public.blobatares b where b.equipados->'puestos' ? a.clave),
      'compras_30', (select count(distinct l.usuario_id) from public.monedas_libro l where l.motivo like 'compra_articulo%' and l.referencia = a.id::text and l.creado_en > now() - interval '30 days'))
    order by a.tipo = 'vida', array_position(array['cabeza', 'cara', 'cuello', 'mano', 'marco', 'efecto', 'fondo'], a.ranura),
             coalesce(a.orden, 500), array_position(array['comun', 'raro', 'epico', 'legendario'], a.rareza), a.clave)
    from public.articulos a), '[]'::jsonb);
end;
$$;

create or replace function public.admin_articulo(p_articulo integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return (select jsonb_build_object('id', a.id, 'clave', a.clave, 'tipo', a.tipo, 'ranura', a.ranura, 'rareza', a.rareza, 'precio', a.precio, 'obtencion', a.obtencion, 'activo', a.activo,
      'nombre_es', a.nombre_es, 'nombre_en', a.nombre_en, 'base', a.base, 'colores', a.colores, 'dibujo', a.dibujo, 'orden', a.orden,
      'nueva', a.creada_en is not null, 'creada_en', a.creada_en, 'creada_por', (select usuario from public.perfiles where id = a.creada_por),
      'tienen', (select count(*) from public.inventario i where i.articulo_id = a.id),
      'quienes', coalesce((select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'desde', i.obtenido_en, 'regalada_por', pr.usuario,
            'puesta', coalesce(b.equipados->'puestos' ? a.clave, false),
            'comprada', exists (select 1 from public.monedas_libro l where l.usuario_id = i.usuario_id and l.motivo like 'compra_articulo%' and l.referencia = a.id::text))
          order by i.obtenido_en desc)
        from (select * from public.inventario where articulo_id = a.id order by obtenido_en desc limit 40) i
        join public.perfiles p on p.id = i.usuario_id left join public.perfiles pr on pr.id = i.regalada_por
        left join public.blobatares b on b.usuario_id = i.usuario_id), '[]'::jsonb),
      'historial', coalesce((select jsonb_agg(jsonb_build_object('accion', au.accion, 'fecha', au.creado_en, 'por', pa.usuario, 'motivo', au.detalle->>'motivo',
            'usuario', (select usuario from public.perfiles where id::text = au.detalle->>'usuario'),
            'precio_antes', au.detalle->'precio_antes', 'precio', au.detalle->'precio') order by au.creado_en desc)
        from (select * from public.auditoria where detalle->>'articulo' = a.clave order by creado_en desc limit 20) au left join public.perfiles pa on pa.id = au.actor_id), '[]'::jsonb))
    from public.articulos a where a.id = p_articulo);
end;
$$;

-- Validaciones compartidas por crear y editar.
create or replace function public.pieza_colores_validos(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select p is not null and jsonb_typeof(p) = 'object'
    and (select count(*) from jsonb_each(p)) between 1 and 8
    and not exists (select 1 from jsonb_each(p) e where upper(e.key) !~ '^#[0-9A-F]{6}$' or jsonb_typeof(e.value) <> 'string' or upper(e.value #>> '{}') !~ '^#[0-9A-F]{6}$');
$$;

create or replace function public.admin_pieza_crear(p_clave text, p_ranura text, p_rareza text, p_precio integer, p_nombre_es text, p_nombre_en text,
  p_base text, p_colores jsonb, p_dibujo jsonb, p_motivo text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := public.admin_ok();
  v_motivo text := public.admin_motivo(p_motivo);
  b public.articulos%rowtype;
  v_id integer;
begin
  if p_clave is null or p_clave !~ '^[a-z][a-z0-9_]{2,29}$' then raise exception 'clave_invalida'; end if;
  if exists (select 1 from public.articulos where clave = p_clave) then raise exception 'clave_repetida'; end if;
  if p_ranura is null or p_ranura not in ('cabeza', 'cara', 'cuello', 'mano', 'marco', 'efecto', 'fondo') then raise exception 'ranura_invalida'; end if;
  if p_rareza is null or p_rareza not in ('comun', 'raro', 'epico') then raise exception 'rareza_invalida'; end if;
  if p_precio is null or p_precio < 1 or p_precio > 5000 then raise exception 'precio_invalido'; end if;
  if p_nombre_es is null or char_length(trim(p_nombre_es)) not between 2 and 40 or p_nombre_en is null or char_length(trim(p_nombre_en)) not between 2 and 40 then
    raise exception 'nombre_invalido';
  end if;
  if (p_base is null) = (p_dibujo is null) then raise exception 'base_o_dibujo'; end if;
  if p_base is not null then
    select * into b from public.articulos where clave = p_base;
    -- Solo se recolorea una pieza del código: ni la vida, ni otra pieza del panel.
    if not found or b.tipo = 'vida' or b.base is not null or b.dibujo is not null or b.creada_en is not null then raise exception 'base_invalida'; end if;
    if b.ranura is distinct from p_ranura then raise exception 'ranura_de_la_base'; end if;
    if not public.pieza_colores_validos(p_colores) then raise exception 'colores_invalidos'; end if;
  elsif p_colores is not null then raise exception 'colores_sin_base';
  end if;
  insert into public.articulos (clave, tipo, ranura, rareza, precio, obtencion, activo, moneda, nombre_es, nombre_en, base, colores, dibujo, creada_en, creada_por)
  values (p_clave, p_ranura, p_ranura, p_rareza, p_precio, 'tienda', false, 'chispas', trim(p_nombre_es), trim(p_nombre_en), p_base,
          case when p_colores is not null then (select jsonb_object_agg(upper(e.key), upper(e.value #>> '{}')) from jsonb_each(p_colores) e) end,
          p_dibujo, now(), v_yo)
  returning id into v_id;
  perform public.admin_anotar(v_yo, 'pieza_creada', v_motivo, jsonb_build_object('articulo', p_clave, 'ranura', p_ranura, 'rareza', p_rareza,
    'precio', p_precio, 'base', p_base, 'dibujo', p_dibujo is not null));
  return v_id;
end;
$$;

-- Nombre, rareza y orden de cualquier pieza de la tienda; colores y dibujo de una pieza
-- del panel mientras nadie la tenga (después cambiaría lo que alguien ya compró).
create or replace function public.admin_pieza_editar(p_articulo integer, p_motivo text, p_nombre_es text default null, p_nombre_en text default null,
  p_rareza text default null, p_orden integer default null, p_colores jsonb default null, p_dibujo jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := public.admin_ok();
  v_motivo text := public.admin_motivo(p_motivo);
  a public.articulos%rowtype;
  v_colores jsonb;
begin
  select * into a from public.articulos where id = p_articulo for update;
  if not found then raise exception 'articulo_no_encontrado'; end if;
  if a.tipo = 'vida' then raise exception 'vida_sin_coin'; end if;
  if p_nombre_es is not null and char_length(trim(p_nombre_es)) not between 2 and 40 then raise exception 'nombre_invalido'; end if;
  if p_nombre_en is not null and char_length(trim(p_nombre_en)) not between 2 and 40 then raise exception 'nombre_invalido'; end if;
  if p_rareza is not null and (a.obtencion <> 'tienda' or p_rareza not in ('comun', 'raro', 'epico')) then raise exception 'rareza_invalida'; end if;
  if p_orden is not null and p_orden not between 0 and 999 then raise exception 'orden_invalido'; end if;
  if (p_colores is not null or p_dibujo is not null) and exists (select 1 from public.inventario where articulo_id = a.id) then raise exception 'ya_la_tienen'; end if;
  if p_colores is not null then
    if a.base is null then raise exception 'colores_sin_base'; end if;
    if not public.pieza_colores_validos(p_colores) then raise exception 'colores_invalidos'; end if;
    v_colores := (select jsonb_object_agg(upper(e.key), upper(e.value #>> '{}')) from jsonb_each(p_colores) e);
  end if;
  if p_dibujo is not null and a.dibujo is null then raise exception 'sin_dibujo'; end if;
  if coalesce(trim(p_nombre_es), a.nombre_es) is not distinct from a.nombre_es and coalesce(trim(p_nombre_en), a.nombre_en) is not distinct from a.nombre_en
     and coalesce(p_rareza, a.rareza) = a.rareza and coalesce(p_orden, a.orden) is not distinct from a.orden
     and coalesce(v_colores, a.colores) is not distinct from a.colores and coalesce(p_dibujo, a.dibujo) is not distinct from a.dibujo then
    raise exception 'sin_cambio';
  end if;
  update public.articulos set nombre_es = coalesce(trim(p_nombre_es), nombre_es), nombre_en = coalesce(trim(p_nombre_en), nombre_en),
    rareza = coalesce(p_rareza, rareza), orden = coalesce(p_orden, orden), colores = coalesce(v_colores, colores), dibujo = coalesce(p_dibujo, dibujo)
  where id = a.id;
  perform public.admin_anotar(v_yo, 'pieza_editada', v_motivo, jsonb_build_object('articulo', a.clave,
    'nombre_antes', a.nombre_es, 'nombre', coalesce(trim(p_nombre_es), a.nombre_es), 'rareza_antes', a.rareza, 'rareza', coalesce(p_rareza, a.rareza),
    'orden', coalesce(p_orden, a.orden), 'colores', v_colores is not null, 'dibujo', p_dibujo is not null));
end;
$$;

-- 7 · El correo de las 8:00 ------------------------------------------------------
create table if not exists public.resumenes_enviados (
  dia date primary key,                 -- el día de Ciudad de México en que salió
  enviado_en timestamptz not null default now(),
  a integer not null default 0
);
alter table public.resumenes_enviados enable row level security;
revoke all on table public.resumenes_enviados from public, anon, authenticated;

-- true si este día todavía no salía (y lo aparta): dos corridas no mandan dos correos.
create or replace function public.resumen_marcar(p_a integer)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into public.resumenes_enviados (dia, a) values ((now() at time zone 'America/Mexico_City')::date, coalesce(p_a, 0)) on conflict (dia) do nothing;
  if not found then return false; end if;
  delete from public.resumenes_enviados where dia < (now() at time zone 'America/Mexico_City')::date - 400;
  return true;
end;
$$;

-- Lo devuelve todo de una vez. Sin datos de personas salvo el usuario de un caso abierto.
create or replace function public.resumen_diario()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'config', (select valor from public.config where clave = 'resumen_correo'),
    'tablero', public.tablero_datos(),
    'casos_total', (select count(*) from public.reportes where atendido_en is null),
    'casos', coalesce((select jsonb_agg(jsonb_build_object('tipo', case when r.motivo = 'expulsion_injusta' then 'reclamo' else 'reporte' end, 'motivo', r.motivo,
          'creado_en', r.creado_en, 'vence_en', r.creado_en + interval '48 hours', 'grupo', g.nombre, 'contra', con.usuario) order by r.creado_en)
        from (select * from public.reportes where atendido_en is null order by creado_en limit 5) r
        left join public.perfiles con on con.id = r.usuario_id left join public.grupos g on g.id = r.grupo_id), '[]'::jsonb),
    'incidencias', coalesce((select jsonb_agg(jsonb_build_object('titulo', i.titulo, 'desde', i.desde) order by i.desde) from public.incidencias() i), '[]'::jsonb),
    'cupo', coalesce((select jsonb_agg(jsonb_build_object('api', c.api, 'usadas', c.usadas, 'limite', c.limite) order by c.api)
        from public.consumo_api c where c.dia = (now() at time zone 'utc')::date - 1), '[]'::jsonb),
    'pronos', public.pronos_presupuesto() || jsonb_build_object('llamadas_mes',
        (select count(*) from public.ia_consumo where creado_en >= date_trunc('month', now() at time zone 'utc') at time zone 'utc')));
$$;

-- 8 · Permisos ---------------------------------------------------------------------
revoke execute on function public.pronos_gastado_mes(), public.pronos_presupuesto(), public.pronos_anotar_consumo(text, text, integer, integer, integer, integer, text),
  public.admin_pronos_consumo(), public.tablero_datos(), public.admin_tablero(), public.admin_lista_cuentas(text, text, integer, text), public.admin_campana(),
  public.admin_estado(), public.piezas_extra(), public.tienda_abierta(), public.admin_catalogo(), public.admin_articulo(integer), public.pieza_colores_validos(jsonb),
  public.admin_pieza_crear(text, text, text, integer, text, text, text, jsonb, jsonb, text),
  public.admin_pieza_editar(integer, text, text, text, text, integer, jsonb, jsonb),
  public.resumen_marcar(integer), public.resumen_diario() from public, anon, authenticated;
grant execute on function public.pronos_presupuesto(), public.pronos_anotar_consumo(text, text, integer, integer, integer, integer, text),
  public.resumen_marcar(integer), public.resumen_diario() to service_role;
grant execute on function public.admin_pronos_consumo(), public.admin_tablero(), public.admin_lista_cuentas(text, text, integer, text), public.admin_campana(),
  public.admin_estado(), public.tienda_abierta(), public.admin_catalogo(), public.admin_articulo(integer),
  public.admin_pieza_crear(text, text, text, integer, text, text, text, jsonb, jsonb, text),
  public.admin_pieza_editar(integer, text, text, text, text, integer, jsonb, jsonb) to authenticated;
grant execute on function public.piezas_extra() to anon, authenticated;

-- Comprobación: quién puede ejecutar qué (lo de «solo servidor» debe salir false/false).
select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('pronos_presupuesto', 'pronos_anotar_consumo', 'admin_pronos_consumo', 'tablero_datos', 'admin_tablero', 'admin_lista_cuentas', 'admin_campana',
                    'admin_estado', 'piezas_extra', 'tienda_abierta', 'admin_catalogo', 'admin_articulo', 'admin_pieza_crear', 'admin_pieza_editar',
                    'resumen_marcar', 'resumen_diario')
order by 1;
