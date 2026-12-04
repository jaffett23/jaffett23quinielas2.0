-- 043 · Último en pie: arrancar en cero el día del relevo
-- Decidido por Braulio el 4 de diciembre de 2026 (opción B): al abrir Último en pie, todos entran
-- como oficiales y con sus 5 vidas desde la próxima jornada que no haya empezado, no como
-- espectadores de una edición ya empezada. Sin tocar el reparto de ediciones (`primera`/`ultima`,
-- que `uep_asegurar_ediciones` recalcula solo): cada edición gana una columna `arranca`, la
-- jornada desde la que cuenta como oficial quien elige. Null = la primera, como siempre.
-- La regla sigue siendo la de siempre dentro de una edición: quien elige por primera vez después
-- de su jornada de arranque es espectador hasta la siguiente edición.
-- `uep_arrancar('uep en cero')` se corre UNA vez, el día del relevo, después de migrar: borra las
-- elecciones y los estados de las pruebas, fija `arranca` y abre el interruptor, todo junto.
-- Los grupos no cambian: ya tienen su propia jornada de arranque (`grupos.arranca_jornada_id`).

do $$ begin
  if to_regclass('public.uep_ediciones') is null or to_regclass('public.funciones_activas') is null
     or to_regprocedure('public.elegir_ultimo_en_pie(bigint, integer)') is null then
    raise exception 'Proyecto equivocado: faltan uep_ediciones, funciones_activas o elegir_ultimo_en_pie. Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.uep_ediciones add column if not exists arranca smallint;

-- Quien elige en la jornada de arranque (o en la primera, si no hay arranque) es oficial.
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.elegir_ultimo_en_pie(bigint, integer)'::regprocedure);
  if position('coalesce(v_edicion.arranca, v_edicion.primera)' in d) = 0 then
    n := replace(d, 'v_numero = v_edicion.primera', 'v_numero = coalesce(v_edicion.arranca, v_edicion.primera)');
    if n = d then raise exception 'No se pudo parchar elegir_ultimo_en_pie'; end if;
    execute n;
  end if;
end $$;

create or replace function public.uep_arrancar(p_confirmo text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if p_confirmo is distinct from 'uep en cero' then
    raise exception 'Para correrla: select public.uep_arrancar(''uep en cero'');';
  end if;
  r := jsonb_build_object('elecciones_borradas', (select count(*) from public.uep_elecciones),
                          'estados_borrados', (select count(*) from public.uep_estado));
  delete from public.uep_elecciones;
  delete from public.uep_estado;
  perform public.uep_asegurar_todas();
  -- La primera jornada de la edición en la que todavía no ha empezado ningún partido.
  update public.uep_ediciones ed set arranca = (
    select min(j.numero) from public.jornadas j
    where j.temporada_id = ed.temporada_id and j.tipo = 'regular' and j.numero between ed.primera and ed.ultima
      and exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus = 'programado' and p.inicia_en > now())
      and not exists (select 1 from public.partidos p where p.jornada_id = j.id and p.estatus <> 'cancelado' and (p.estatus in ('en_curso', 'final') or p.inicia_en <= now())))
  where ed.temporada_id in (select t.id from public.temporadas t where t.vigente);
  update public.funciones_activas set activa = true where clave = 'ultimo_en_pie' and pais_codigo is null;
  return r || jsonb_build_object(
    'abierto', public.funcion_activa('ultimo_en_pie'),
    'ediciones', (select coalesce(jsonb_agg(jsonb_build_object('liga', l.clave, 'edicion', ed.numero, 'primera', ed.primera, 'ultima', ed.ultima, 'arranca', ed.arranca) order by l.clave, ed.numero), '[]'::jsonb)
                  from public.uep_ediciones ed join public.temporadas t on t.id = ed.temporada_id join public.ligas l on l.id = t.liga_id where t.vigente));
end;
$$;
revoke all on function public.uep_arrancar(text) from public, anon, authenticated;
