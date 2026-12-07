-- 046 · Inicio: una liga sin jornada de Último en pie no sale en la pestaña de Último en pie
-- Decidido por Braulio el 6 de diciembre de 2026 (hora de México): «si la Liga MX no se puede
-- porque está en liguilla, que no aparezca, solo es ruido visual». Lo mismo vale para cualquier
-- liga cuya fase regular ya terminó (o no ha empezado): `uep_jornada` devuelve null.
-- Cómo: `resumen_home` entrega `modalidades` sin 'ultimo_en_pie' cuando la liga no tiene jornada
-- de Último en pie. La app ya filtra por esa columna (Inicio, pestaña «Último en pie»), así que no
-- hace falta actualización de la app. La quiniela de esa liga sigue saliendo igual.
-- Se parcha sobre la definición viva (como 036 y 043): la consulta tiene parches de 033 y 039.

do $$ begin
  if to_regprocedure('public.resumen_home()') is null or to_regprocedure('public.uep_jornada(integer)') is null then
    raise exception 'Proyecto equivocado: faltan resumen_home (008) o uep_jornada (014). Esta migración es de jaffett23-v2.';
  end if;
end $$;

do $$
declare d text; n text;
  ancla constant text := 'm.id, m.clave, m.nombre, m.deporte_clave, m.orden, m.modalidades,';
begin
  d := pg_get_functiondef('public.resumen_home()'::regprocedure);
  if position('046: sin jornada de Último en pie' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo parchar resumen_home: el ancla no aparece exactamente una vez';
  end if;
  n := replace(d, ancla, $p$m.id, m.clave, m.nombre, m.deporte_clave, m.orden,
    -- 046: sin jornada de Último en pie (liguilla, fase regular terminada), la liga no sale en esa pestaña.
    case when m.uep_jornada_id is null then array_remove(m.modalidades, 'ultimo_en_pie'::public.modalidad) else m.modalidades end,$p$);
  execute n;
end $$;

select position('046: sin jornada de Último en pie' in pg_get_functiondef('public.resumen_home()'::regprocedure)) > 0 as parchada,
       (select jsonb_agg(jsonb_build_object('liga', l.clave, 'uep_jornada', (select j.nombre from public.jornadas j where j.id = public.uep_jornada(t.id))) order by l.orden)
          from public.ligas l join public.temporadas t on t.liga_id = l.id and t.vigente
         where l.activa and 'ultimo_en_pie' = any (l.modalidades)) as ligas_uep;
