-- 069 · En una eliminatoria, la vuelta no va «aparte»: la quiniela de la Champions.
--
-- Decidido por Braulio el 14 de diciembre de 2026 (13:58 CDMX, tarjeta «¿Arreglo la vuelta de la
-- Champions en la quiniela antes del Playoff?» → «Sí, en su propia migración»; decisiones.md §5).
--
-- El problema (hallado al ensayar la 066): marcar_ventanas (033) marca «fuera de ventana» a todo
-- partido a más de 4 días de la mediana de su jornada. En la Champions la ida y la vuelta de una
-- ronda van a una semana y la mediana cae en la ida, así que la vuelta quedaba como aplazada:
-- entre la ida y la vuelta, jornada_en_curso (y con ella Inicio, la liga y Último en pie de otras
-- ligas no; solo la Champions) saltaba a la ronda siguiente, y la vuelta salía «aparte».
--
-- El arreglo: en una jornada de eliminatoria ningún partido va aparte. Una ronda ES sus dos
-- partidos. La regla de los adelantados y aplazados sigue igual en las jornadas regulares.
-- Lectura mía: un partido de eliminatoria aplazado de verdad (a más de 4 días) se queda en su ronda,
-- que sigue en curso hasta que se juegue; en la Liga MX la ida y la vuelta van a 3 o 4 días y hoy
-- no se marcaban, así que no cambia nada ahí.
--
-- Fantasy ya lo esquivaba por su cuenta (066); esto no lo toca. Idempotente.

do $$ begin
  if to_regprocedure('public.marcar_ventanas(smallint)') is null or to_regclass('public.jornadas') is null
     or not exists (select 1 from public.ligas where clave = 'champions') then
    raise exception 'Proyecto equivocado o falta la 033: no hay marcar_ventanas. Esta migración es de jaffett23-v2.';
  end if;
end $$;

create or replace function public.marcar_ventanas(p_liga smallint)
returns void language sql security definer set search_path = '' as $$
  update public.partidos p set fuera_de_ventana = x.fuera
  from (select q.id,
               coalesce(j.tipo <> 'eliminatoria' and abs(extract(epoch from q.inicia_en - m.mediana)) > 4 * 86400, false) as fuera
        from public.partidos q
        join public.jornadas j on j.id = q.jornada_id
        cross join lateral (select percentile_disc(0.5) within group (order by z.inicia_en) as mediana
                            from public.partidos z where z.jornada_id = q.jornada_id and z.estatus <> 'cancelado') m
        where q.liga_id = p_liga) x
  where p.id = x.id and p.fuera_de_ventana is distinct from x.fuera;
$$;

-- Lo que ya estuviera marcado en una eliminatoria se desmarca (hoy, 14 dic, no hay ninguno).
update public.partidos p set fuera_de_ventana = false
from public.jornadas j
where j.id = p.jornada_id and j.tipo = 'eliminatoria' and p.fuera_de_ventana;

revoke execute on function public.marcar_ventanas(smallint) from public, anon, authenticated;
