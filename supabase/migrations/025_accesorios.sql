-- 025 · Los accesorios que faltan
-- Decidido por Braulio el 30 de noviembre de 2026 (docs/etapa-4/20-accesorios.html):
--   · Entran 37 piezas de las 42 propuestas (fuera: casco, silbato, bufanda, guantes
--     y marco de cancha).
--   · Tres ranuras nuevas: cuello, mano y fondo. Con las de antes son siete.
--   · El jersey con tus colores espera a que existan los equipos favoritos.
--   · Los épicos se compran a 500 Chispas (común 60, raro 250).
--   · Una pieza por ranura: hasta siete a la vez.
-- Ocho piezas no se compran: se ganan (`otorgar_logros`, que corre después de los
-- retos en cada pasada de la ingesta). El dibujo vive en packages/reglas/src/accesorios.ts.

do $$ begin
  if to_regprocedure('public.otorgar_coronas()') is null then
    raise exception 'Proyecto equivocado: falta otorgar_coronas (022). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- `tipo` se queda como estaba (lo usa la compra para excluir la vida); `ranura`
-- es lo que decide qué se combina con qué.
alter table public.articulos drop constraint if exists articulos_tipo_check;
alter table public.articulos add constraint articulos_tipo_check check (tipo in ('corona', 'gorra', 'lentes', 'jersey', 'marco', 'efecto', 'vida', 'cabeza', 'cara', 'cuello', 'mano', 'fondo'));
alter table public.articulos add column if not exists ranura text check (ranura in ('cabeza', 'cara', 'cuello', 'mano', 'marco', 'efecto', 'fondo'));
update public.articulos set ranura = case clave when 'gorra' then 'cabeza' when 'corona' then 'cabeza' when 'lentes' then 'cara' when 'marco' then 'marco' when 'efecto' then 'efecto' end
 where ranura is null and clave in ('gorra', 'corona', 'lentes', 'marco', 'efecto');

insert into public.articulos (clave, tipo, rareza, precio, obtencion) values
  ('banda', 'cabeza', 'comun', 60, 'tienda'),
  ('visera', 'cabeza', 'comun', 60, 'tienda'),
  ('gorro_fiesta', 'cabeza', 'comun', 60, 'tienda'),
  ('cuernitos', 'cabeza', 'comun', 60, 'tienda'),
  ('sombrero_copa', 'cabeza', 'raro', 250, 'tienda'),
  ('audifonos', 'cabeza', 'raro', 250, 'tienda'),
  ('aureola', 'cabeza', 'raro', 250, 'tienda'),
  ('antena', 'cabeza', 'raro', 250, 'tienda'),
  ('laureles', 'cabeza', 'legendario', null, 'logro'),
  ('estrella', 'cabeza', 'legendario', null, 'logro'),
  ('antifaz', 'cara', 'comun', 60, 'tienda'),
  ('bigote', 'cara', 'comun', 60, 'tienda'),
  ('lentes_estrella', 'cara', 'raro', 250, 'tienda'),
  ('mono', 'cuello', 'comun', 60, 'tienda'),
  ('corbata', 'cuello', 'comun', 60, 'tienda'),
  ('medalla', 'cuello', 'raro', 250, 'tienda'),
  ('capa', 'cuello', 'epico', 500, 'tienda'),
  ('corazon', 'cuello', 'legendario', null, 'logro'),
  ('balon', 'mano', 'comun', 60, 'tienda'),
  ('ovoide', 'mano', 'comun', 60, 'tienda'),
  ('banderin', 'mano', 'comun', 60, 'tienda'),
  ('globo', 'mano', 'comun', 60, 'tienda'),
  ('manopla', 'mano', 'raro', 250, 'tienda'),
  ('megafono', 'mano', 'raro', 250, 'tienda'),
  ('trofeo', 'mano', 'legendario', null, 'logro'),
  ('anillo', 'mano', 'legendario', null, 'logro'),
  ('marco_luces', 'marco', 'raro', 250, 'tienda'),
  ('marco_dorado', 'marco', 'epico', 500, 'tienda'),
  ('veterano', 'marco', 'legendario', null, 'logro'),
  ('confeti', 'efecto', 'raro', 250, 'tienda'),
  ('fuegos', 'efecto', 'epico', 500, 'tienda'),
  ('rayo', 'efecto', 'epico', 500, 'tienda'),
  ('aura', 'efecto', 'epico', 500, 'tienda'),
  ('llamas', 'efecto', 'legendario', null, 'logro'),
  ('chispas_doradas', 'efecto', 'legendario', null, 'logro'),
  ('serpentinas', 'fondo', 'comun', 60, 'tienda'),
  ('estadio', 'fondo', 'epico', 500, 'tienda')
on conflict (clave) do nothing;
update public.articulos set ranura = tipo where ranura is null and tipo in ('cabeza', 'cara', 'cuello', 'mano', 'marco', 'efecto', 'fondo');

-- ── Ponerse una pieza: una por ranura ───────────────────────────────────────
create or replace function public.equipar(p_clave text, p_puesto boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_ranura text; v_puestos jsonb;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select a.ranura into v_ranura from public.articulos a join public.inventario i on i.articulo_id = a.id and i.usuario_id = v_yo where a.clave = p_clave;
  if v_ranura is null then raise exception 'no_lo_tienes'; end if;
  select coalesce(b.equipados->'puestos', '[]'::jsonb) into v_puestos from public.blobatares b where b.usuario_id = v_yo for update;
  -- Fuera la misma pieza y, si se la pone, lo que ocupaba su ranura.
  select coalesce(jsonb_agg(x), '[]'::jsonb) into v_puestos
  from jsonb_array_elements_text(coalesce(v_puestos, '[]'::jsonb)) x
  where x <> p_clave and not (p_puesto and x in (select a.clave from public.articulos a where a.ranura = v_ranura));
  if p_puesto then v_puestos := v_puestos || to_jsonb(p_clave); end if;
  update public.blobatares set equipados = jsonb_build_object('puestos', v_puestos) where usuario_id = v_yo;
end;
$$;

create or replace function public.tienda_abierta()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'chispas', coalesce((select s.ganadas from public.monedas_saldo s where s.usuario_id = (select auth.uid())), 0),
    'articulos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'clave', a.clave, 'tipo', a.tipo, 'ranura', a.ranura, 'rareza', a.rareza, 'precio', a.precio, 'obtencion', a.obtencion,
        'tengo', i.articulo_id is not null,
        'puesto', coalesce((select b.equipados->'puestos' ? a.clave from public.blobatares b where b.usuario_id = (select auth.uid())), false))
        order by array_position(array['cabeza', 'cara', 'cuello', 'mano', 'marco', 'efecto', 'fondo'], a.ranura), a.obtencion desc, a.precio nulls last, a.id)
      from public.articulos a
      left join public.inventario i on i.articulo_id = a.id and i.usuario_id = (select auth.uid())
      where a.activo and a.tipo <> 'vida'), '[]'::jsonb));
$$;

-- ── Lo que se gana ──────────────────────────────────────────────────────────
-- Cada regla mira datos que ya existen. Entregar dos veces es imposible (la llave
-- del inventario) y nada se quita: lo ganado se queda aunque después cambie el dato.
create or replace function public.otorgar_logros()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ia uuid := public.pronos_id(); r jsonb := '{}'::jsonb; n integer;
begin
  create temp table if not exists _ganan (usuario_id uuid, clave text) on commit drop;
  truncate _ganan;

  -- Corona (3) y llamas (5): jornadas seguidas ganadas a Pronos en una liga, de las que jugaron los dos.
  insert into _ganan
  with duelo as (
    select mio.usuario_id, j.temporada_id, mio.puntos > suyo.puntos as gane,
           row_number() over (partition by mio.usuario_id, j.temporada_id order by j.numero desc) as n
    from public.puntajes_jornada mio
    join public.jornadas j on j.id = mio.jornada_id and j.cuenta_para_tabla
    join public.temporadas t on t.id = j.temporada_id and t.vigente
    join public.puntajes_jornada suyo on suyo.jornada_id = j.id and suyo.usuario_id = v_ia
    where mio.usuario_id <> v_ia and public.jornada_cerrada(j.id)
  ),
  racha as (select usuario_id, temporada_id, coalesce(min(n) filter (where not gane), max(n) + 1) - 1 as seguidas from duelo group by usuario_id, temporada_id)
  select usuario_id, 'corona' from racha where seguidas >= 3
  union select usuario_id, 'llamas' from racha where seguidas >= 5;

  -- Laureles: jornada perfecta, el resultado de todos sus partidos (tres o más).
  insert into _ganan
  select pj.usuario_id, 'laureles' from public.puntajes_jornada pj
  join lateral (select count(*) as n from public.partidos p where p.jornada_id = pj.jornada_id and p.estatus = 'final') x on x.n >= 3
  where pj.usuario_id <> v_ia and pj.resultados = x.n and public.jornada_cerrada(pj.jornada_id);

  -- Estrella del exacto: 10 marcadores exactos en una temporada.
  insert into _ganan select usuario_id, 'estrella' from public.puntajes_temporada where exactos >= 10 and usuario_id <> v_ia;

  -- Chispas doradas: 10 retos cobrados.
  insert into _ganan select usuario_id, 'chispas_doradas' from public.retos_usuario where logrado group by usuario_id having count(*) >= 10;

  -- Marco de veterano: un año jugando.
  insert into _ganan select id, 'veterano' from public.perfiles where not es_ia and creado_en <= now() - interval '1 year';

  -- Trofeo: primero (con empates) en un grupo de quiniela de 5 o más, en una temporada ya cerrada.
  insert into _ganan
  select x.usuario_id, 'trofeo' from (
    select m.usuario_id, rank() over (partition by g.id order by pt.puntos desc, pt.exactos desc) as puesto,
           count(*) over (partition by g.id) as miembros
    from public.grupos g
    join public.temporadas t on t.liga_id = g.liga_id and not t.vigente and t.termina < current_date
    join public.grupo_miembros m on m.grupo_id = g.id
    join public.puntajes_temporada pt on pt.usuario_id = m.usuario_id and pt.temporada_id = t.id
    where g.modalidad = 'quiniela' and g.archivado_en is null and m.unido_en < t.termina
  ) x where x.puesto = 1 and x.miembros >= 5 and x.usuario_id <> v_ia;

  -- Anillo de campeón: primero de tu país en una liga, en una temporada ya cerrada.
  insert into _ganan
  select x.usuario_id, 'anillo' from (
    select pt.usuario_id, rank() over (partition by pt.temporada_id, p.pais_codigo order by pt.puntos desc, pt.exactos desc, pt.resultados desc) as puesto
    from public.puntajes_temporada pt join public.temporadas t on t.id = pt.temporada_id and not t.vigente and t.termina < current_date
    join public.perfiles p on p.id = pt.usuario_id and not p.es_ia
  ) x where x.puesto = 1;

  -- Corazón en pie: terminar una edición de Último en pie con vidas.
  insert into _ganan
  select e.usuario_id, 'corazon' from public.uep_estado e
  join public.uep_ediciones ed on ed.id = e.edicion_id
  where e.vidas > 0 and coalesce(e.oficial, true) and e.usuario_id <> v_ia
    and exists (select 1 from public.jornadas j where j.temporada_id = ed.temporada_id and j.tipo = 'regular' and j.numero = ed.ultima and public.jornada_cerrada(j.id));

  with nuevos as (
    insert into public.inventario (usuario_id, articulo_id)
    select distinct g.usuario_id, a.id from _ganan g join public.articulos a on a.clave = g.clave and a.activo
    on conflict do nothing
    returning articulo_id
  )
  select coalesce(jsonb_object_agg(a.clave, x.n), '{}'::jsonb) into r
  from (select articulo_id, count(*) as n from nuevos group by articulo_id) x join public.articulos a on a.id = x.articulo_id;
  return r;
end;
$$;

-- La ingesta ya desplegada llama a `otorgar_coronas`: hasta que se vuelva a
-- desplegar, esa misma llamada entrega todos los logros.
create or replace function public.otorgar_coronas()
returns integer language sql security definer set search_path = '' as $$
  select coalesce((select sum(value::int) from jsonb_each_text(public.otorgar_logros())), 0)::int;
$$;

revoke execute on function public.equipar, public.tienda_abierta, public.otorgar_logros, public.otorgar_coronas from public, anon, authenticated;
grant execute on function public.equipar, public.tienda_abierta to authenticated;

select a.ranura, count(*) as piezas, count(*) filter (where a.obtencion = 'tienda') as en_tienda, min(a.precio) as desde, max(a.precio) as hasta
from public.articulos a where a.tipo <> 'vida' group by a.ranura order by a.ranura;
