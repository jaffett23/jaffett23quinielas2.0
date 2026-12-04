-- 042 · Las noticias de la Serie A
-- Era la única liga sin fuente (docs/etapa-4/decisiones.md, «Pendiente»): Marca solo publica
-- su sección italiana cada varias semanas y AS no tiene feed de la Serie A. Mundo Deportivo sí:
-- el 4 de diciembre de 2026 su feed traía 100 notas, todas con imagen, la última del día
-- anterior, y el lector de la casa (packages/ingesta/src/noticias.ts) las entiende sin cambios.
-- Como cualquier fuente, se apaga o se cambia desde el panel (Noticias).

do $$ begin
  if to_regclass('public.noticias_fuentes') is null or to_regprocedure('public.noticias_fuentes_activas()') is null then
    raise exception 'Proyecto equivocado: falta noticias_fuentes (027). Esta migración es de jaffett23-v2.';
  end if;
end $$;

insert into public.noticias_fuentes (liga_id, fuente, url)
select l.id, 'Mundo Deportivo', 'https://www.mundodeportivo.com/feed/rss/futbol/serie-a'
from public.ligas l where l.clave = 'serie-a'
on conflict (url) do nothing;

select l.clave, f.fuente, f.url, f.activa
from public.noticias_fuentes f join public.ligas l on l.id = f.liga_id
order by l.orden, f.id;
