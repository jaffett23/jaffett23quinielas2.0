-- 070 · El aviso de coronación
--
-- Se escribió y se aplicó en producción como «067» (14 dic 2026, ~20:05 UTC) y se renumeró a 070
-- el mismo día porque la 067 de main es «los grupos recuperan su imagen». La marca dentro de
-- avisos_generar sigue diciendo «067: la coronación» a propósito: es la que hace idempotente el
-- parche, y cambiarla lo volvería a meter.
--
-- Campeones de temporada (decisiones.md §10). D9, elegido por Braulio el 14 de diciembre de 2026
-- (11:17 de CDMX): el aviso de coronación NO se detiene en el tope de 3 al día. Visto bueno para
-- construirlo el 14 dic 2026 (13:58 de CDMX, «Empieza con lo siguiente»).
--   · Le llega a cada persona que sumó puntos en la temporada coronada, una vez (clave
--     'corona:<temporada>'), en los dos días siguientes a la coronación.
--   · Sale como los urgentes (aunque se haya llegado al tope), pero respeta el horario de 8:00 a
--     22:00: fuera de horario espera a las 8:00 de su zona.
--   · Familia 'resultado': lo apaga el mismo interruptor que «Tu jornada».
--   · Solo cifras: quién fue campeón de tu país, con cuántos puntos, y tu lugar. Si el título es
--     tuyo (de tu país o de un grupo), lo dice. Sin la voz de Pronos.
-- Parche de una línea sobre `avisos_generar` (TRAMPAS: anclas de una sola línea). Idempotente.

do $$ begin
  if to_regprocedure('public.avisos_generar()') is null or to_regclass('public.coronaciones') is null
     or to_regclass('public.campeones') is null then
    raise exception 'Proyecto equivocado o falta la 063: faltan avisos_generar o campeones. Esta migración es de jaffett23-v2.';
  end if;
end $$;

do $$
declare d text; n integer;
  ancla constant text := '  delete from public.puntos_previos where en < now() - interval ''1 hour'';';
  bloque constant text := $b$  -- 8 · 067: la coronación. Sale aunque se haya llegado al tope (D9), dentro del horario.
  with cor as (
    select c.temporada_id, t.nombre as temporada, l.clave as liga, l.nombre as liga_nombre
    from public.coronaciones c join public.temporadas t on t.id = c.temporada_id join public.ligas l on l.id = t.liga_id
    where c.juego = 'quiniela' and c.coronada_en > now() - interval '2 days'
  ), gente as (
    select g.id, g.z, g.i, g.pais, g.pais_codigo, c.*, pt.puntos,
           (select count(*) + 1 from public.puntajes_temporada o join public.perfiles op on op.id = o.usuario_id
             where o.temporada_id = c.temporada_id and op.pais_codigo = g.pais_codigo and o.puntos > 0
               and (o.puntos, o.exactos, o.resultados) > (pt.puntos, pt.exactos, pt.resultados)) as puesto,
           (select count(*) from public.puntajes_temporada o join public.perfiles op on op.id = o.usuario_id
             where o.temporada_id = c.temporada_id and op.pais_codigo = g.pais_codigo and o.puntos > 0) as de,
           (select cp.puntos from public.campeones cp where cp.temporada_id = c.temporada_id and cp.juego = 'quiniela'
             and cp.ambito = 'pais' and cp.pais_codigo = g.pais_codigo and cp.titulo and cp.usuario_id = g.id) as mio_pais,
           (select gr.nombre from public.campeones cp join public.grupos gr on gr.id = cp.grupo_id where cp.temporada_id = c.temporada_id
             and cp.juego = 'quiniela' and cp.ambito = 'grupo' and cp.titulo and cp.usuario_id = g.id order by cp.participantes desc limit 1) as mio_grupo,
           (select pf.usuario || ' · ' || cp.puntos from public.campeones cp join public.perfiles pf on pf.id = cp.usuario_id
             where cp.temporada_id = c.temporada_id and cp.juego = 'quiniela' and cp.ambito = 'pais' and cp.pais_codigo = g.pais_codigo and cp.titulo) as campeon
    from cor c join public.puntajes_temporada pt on pt.temporada_id = c.temporada_id and pt.puntos > 0
    join _gente g on g.id = pt.usuario_id
  )
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, urgente, programado_para)
  select x.id, 'resultado', 'corona:' || x.temporada_id, 'push',
         case when x.mio_pais is not null or x.mio_grupo is not null then (case when x.i = 'en' then 'You''re the champion' else 'Eres campeón' end)
              else x.liga_nombre || ' · ' || x.temporada end,
         case when x.mio_pais is not null then x.liga_nombre || ' · ' || x.temporada || ': '
                   || case when x.i = 'en' then '1st in ' || coalesce(x.pais, x.pais_codigo) || ', ' || x.mio_pais || ' pts.'
                           else '1.º en ' || coalesce(x.pais, x.pais_codigo) || ', ' || x.mio_pais || ' pts.' end
              when x.mio_grupo is not null then x.liga_nombre || ' · ' || x.temporada || ': '
                   || case when x.i = 'en' then 'champion of ' else 'campeón de ' end || x.mio_grupo || '.'
              else coalesce(case when x.i = 'en' then 'Champion in ' || coalesce(x.pais, x.pais_codigo) || ': ' || x.campeon || ' pts. '
                                 else 'Campeón en ' || coalesce(x.pais, x.pais_codigo) || ': ' || x.campeon || ' pts. ' end, '')
                   || case when x.i = 'en' then 'You: ' || x.puesto || ' of ' || x.de || '.' else 'Tú: ' || x.puesto || '.º de ' || x.de || '.' end end,
         '/liga/' || x.liga, true, public.avisos_ajustar(now(), x.z, false)
  from gente x
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

$b$;
begin
  d := pg_get_functiondef('public.avisos_generar()'::regprocedure);
  if position('067: la coronación' in d) = 0 then
    n := (length(d) - length(replace(d, ancla, ''))) / length(ancla);
    if n <> 1 then raise exception '070: el ancla de avisos_generar aparece % veces', n; end if;
    d := replace(d, ancla, bloque || ancla);
    execute d;
  end if;
end $$;

-- ── Verificación ──
select position('067: la coronación' in pg_get_functiondef('public.avisos_generar()'::regprocedure)) > 0 as avisos_parchado,
       not has_function_privilege('authenticated', 'public.avisos_generar()', 'execute') as avisos_cerrado;
