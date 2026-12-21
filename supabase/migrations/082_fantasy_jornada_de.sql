-- 082 · La jornada de otro, desde la tabla de Fantasy (la Mini cancha)
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 21 de diciembre de 2026 (13:40 CDMX); elegida la variante A · Mini cancha del
-- artefacto 81 el mismo día (13:58 CDMX); D1–D9 validadas a las 14:00 CDMX (docs/etapa-6/decisiones.md §17).
-- En Fantasy › una liga › Tabla, tocar a alguien abre su once en una cancha chica: los puntos de cada
-- ficha en su línea y cuáles le faltan. NUNCA el jugador ni su equipo.
--
-- fantasy_jornada_de(p_usuario, p_temporada, p_jornada) · authenticated, solo lectura.
--   · Sin ids, nombres, equipos, horas ni precios: solo posición, puntos y estado de cada ficha (D2).
--     fantasy_plantilla_de (055) sigue igual y la app no la usa.
--   · estado: 'jugo' (ya no le queda partido), 'juega' (su partido va: puntos parciales), 'falta' (aún
--     no cierra: sin puntos, nada más que su posición) y 'sin' (su equipo quedó fuera o descansa en una
--     eliminatoria: 0, en gris). Con la jornada cerrada, todo es 'jugo'.
--   · El gafete «C» va con quien dobla (el capitán, o el vice si el capitán no jugó) y solo cuando ya
--     cerró (D3). Sus puntos ya van al doble, como en el total.
--   · El once es el de la cuenta (fantasy_jornadas.once, con quien entró de la banca); la banca, el
--     resto (D5). Dentro de cada línea, de más a menos puntos y lo que falta al final (D6): nunca el
--     orden en que se acomodó.
--   · D1 (Braulio: «la jornada en curso»): con p_jornada null, la en curso (fantasy_jornada_en_curso)
--     si ya empezó para esa persona; entre jornadas, la última que se jugó. La app siempre manda null,
--     con el chip en «Edición» o en la jornada.
--
-- Idempotente. No escribe nada.

do $$ begin
  if to_regprocedure('public.fantasy_jugado(bigint, integer)') is null
     or to_regprocedure('public.fantasy_estado_equipo(integer, integer)') is null
     or to_regprocedure('public.fantasy_plantilla_en(uuid, integer)') is null
     or to_regprocedure('public.fantasy_jornada_en_curso(integer)') is null then
    raise exception 'Proyecto equivocado: faltan las funciones de Fantasy (055/066). Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.fantasy_jornada_de(p_usuario uuid, p_temporada integer, p_jornada integer default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_jornada integer := p_jornada;
  v_pl public.fantasy_plantillas;
  v_fj public.fantasy_jornadas;
  v_once bigint[]; v_banca bigint[]; v_gafete bigint;
begin
  if (select auth.uid()) is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('fantasy') then raise exception 'fantasy_apagado'; end if;

  if v_jornada is null then
    v_jornada := public.fantasy_jornada_en_curso(p_temporada);
    if not exists (select 1 from public.fantasy_jornadas where usuario_id = p_usuario and jornada_id = v_jornada) then
      select fj.jornada_id into v_jornada from public.fantasy_jornadas fj join public.jornadas j on j.id = fj.jornada_id
      where fj.usuario_id = p_usuario and fj.temporada_id = p_temporada
      order by j.numero desc limit 1;
    end if;
  elsif not exists (select 1 from public.jornadas where id = v_jornada and temporada_id = p_temporada) then
    raise exception 'jornada_invalida';
  end if;
  if v_jornada is null then return null; end if;

  v_pl := public.fantasy_plantilla_en(p_usuario, v_jornada);
  if v_pl.usuario_id is null then return null; end if;
  select * into v_fj from public.fantasy_jornadas where usuario_id = p_usuario and jornada_id = v_jornada;

  v_once := case when cardinality(v_fj.once) = 11 then v_fj.once else v_pl.titulares end;
  v_banca := array(select x from unnest(v_pl.titulares || v_pl.banca) x where not x = any (v_once));
  v_gafete := coalesce(v_fj.capitan_dobla, v_pl.capitan);

  return (
    with f as (
      select x, x = any (v_once) as en_once, j.posicion as pos,
             public.fantasy_cerrado(x, v_jornada) as cerrado,
             public.fantasy_estado_equipo(public.fantasy_equipo(x, p_temporada), v_jornada) as sello
      from unnest(v_once || v_banca) x join public.fantasy_jugadores j on j.id = x
    ), e as (
      select f.*, case
          when coalesce(v_fj.cerrada, false) then 'jugo'
          when f.cerrado then case when (public.fantasy_jugado(f.x, v_jornada)->>'termino')::boolean then 'jugo' else 'juega' end
          when f.sello is not null then 'sin'
          else 'falta' end as estado
      from f
    ), p as (
      select e.*, case when e.estado = 'falta' then null
                       else coalesce((public.fantasy_jugado(e.x, v_jornada)->>'puntos')::int, 0)
                            * case when e.en_once and e.x = v_fj.capitan_dobla then 2 else 1 end end as puntos,
             e.estado <> 'falta' and e.en_once and e.x = v_gafete as capitan,
             array_position(array['POR', 'DEF', 'MED', 'DEL'], e.pos) as orden
      from e
    )
    select jsonb_build_object(
      'jornada', (select jsonb_build_object('id', j.id, 'numero', j.numero, 'nombre', j.nombre, 'tipo', j.tipo) from public.jornadas j where j.id = v_jornada),
      'puntos', coalesce(v_fj.puntos, 0),
      'cerrada', coalesce(v_fj.cerrada, false),
      'once', coalesce((select jsonb_agg(jsonb_build_object('pos', pos, 'puntos', puntos, 'estado', estado, 'capitan', capitan)
                                 order by orden, puntos desc nulls last, estado) from p where en_once), '[]'::jsonb),
      'banca', coalesce((select jsonb_agg(jsonb_build_object('pos', pos, 'puntos', puntos, 'estado', estado)
                                  order by orden, puntos desc nulls last, estado) from p where not en_once), '[]'::jsonb))
  );
end;
$$;

revoke all on function public.fantasy_jornada_de(uuid, integer, integer) from public, anon;
grant execute on function public.fantasy_jornada_de(uuid, integer, integer) to authenticated, service_role;
