-- 058 · El aviso de «elegir» también mira los grupos con elección propia
--
-- Decidido por Braulio el 11 de diciembre de 2026 (docs/etapa-6/decisiones.md §7, artefacto 55):
-- quien está en grupos de Último en pie con elección propia recibe UN solo aviso por jornada
-- para elegir, que agrupa todos sus tableros pendientes y cuenta una vez en el tope de 3 al día
-- (como el de hoy, sale aunque se haya llegado al tope).
--   · Usa la misma clave que el aviso de la elección general ('uep:' || jornada): si ya salió
--     el general, este no sale (la pantalla de Último en pie enseña todos los tableros).
--   · Solo cuenta un tablero si su grupo ya arrancó, la jornada es del grupo, sigues vivo ahí y
--     no has elegido. En la notificación van solo cifras: cuántos grupos y cuándo empieza.
--   · Los avisos de «cómo te fue» NO salen de los grupos propios: en Difícil delatarían un
--     repetido (Memoria).
-- Parche de una línea sobre `avisos_generar` (TRAMPAS: anclas de una sola línea). Idempotente.

do $$ begin
  if to_regprocedure('public.avisos_generar()') is null or to_regclass('public.uep_elecciones_grupo') is null
     or to_regprocedure('public.uep_grupo_rango(uuid)') is null then
    raise exception 'Proyecto equivocado: faltan avisos_generar (030) o la 057. Esta migración es de jaffett23-v2.';
  end if;
end $$;

do $$
declare d text; n integer;
  ancla constant text := '  -- 3 · Último en pie: cómo te fue.';
  bloque constant text := $b$  -- 2b · 058: Último en pie en grupos con elección propia. Misma clave que el 2: un solo aviso por jornada.
  with pend as (
    select g.id, g.z, g.i, gr.id as grupo, j.id as jornada, j.nombre, l.clave as liga, l.nombre as liga_nombre,
           (select min(pa.inicia_en) from public.partidos pa where pa.jornada_id = j.id and pa.estatus = 'programado' and pa.inicia_en > now()) as primero
    from _gente g
    join public.grupo_miembros m on m.usuario_id = g.id
    join public.grupos gr on gr.id = m.grupo_id and gr.modalidad = 'ultimo_en_pie' and gr.uep_eleccion = 'propia' and gr.arranca_jornada_id is not null
    join public.ligas l on l.id = gr.liga_id and l.activa
    cross join lateral public.uep_grupo_rango(gr.id) r
    join public.jornadas j on j.id = public.uep_jornada(r.temporada_id) and j.numero between r.desde and r.hasta
    cross join lateral public.uep_desde_en_grupo(gr.id, g.id) dd
    where public.funcion_activa('ultimo_en_pie') and j.numero >= dd.desde
      and not exists (select 1 from public.uep_elecciones_grupo e where e.grupo_id = gr.id and e.usuario_id = g.id and e.jornada_id = j.id and not e.anulada)
      and (select v.vidas from public.uep_vidas_grupo(gr.id, g.id, dd.desde) v) > 0
  ), por as (
    select p.id, p.z, p.i, p.jornada, p.nombre, p.liga, p.liga_nombre, min(p.primero) as primero, count(*) as n
    from pend p where p.primero is not null and p.primero < now() + interval '26 hours'
    group by p.id, p.z, p.i, p.jornada, p.nombre, p.liga, p.liga_nombre
  )
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, urgente, programado_para)
  select u.id, 'uep', 'uep:' || u.jornada, 'push',
         case when u.i = 'en' then 'Pick your Last One Standing team' else 'Elige tu equipo de Último en pie' end,
         u.liga_nombre || ' · ' || u.nombre || ': '
           || case when u.i = 'en' then u.n || case when u.n = 1 then ' group' else ' groups' end || ' to go. The first match starts '
                   else (case when u.n = 1 then 'te falta 1 grupo' else 'te faltan ' || u.n || ' grupos' end) || '. El primer partido empieza ' end
           || public.avisos_cuando(u.primero, u.z, u.i) || '.',
         '/uep/' || u.liga, true, now()
  from por u where now() >= public.avisos_ajustar(u.primero - interval '3 hours', u.z, true)
  on conflict (usuario_id, clave, canal) do nothing;
  get diagnostics k = row_count; n := n + k;

$b$;
begin
  d := pg_get_functiondef('public.avisos_generar()'::regprocedure);
  if position('058: Último en pie en grupos' in d) = 0 then
    n := (length(d) - length(replace(d, ancla, ''))) / length(ancla);
    if n <> 1 then raise exception '058: el ancla de avisos_generar aparece % veces', n; end if;
    d := replace(d, ancla, bloque || ancla);
    execute d;
  end if;
end $$;

-- ── Verificación ──
select position('058: Último en pie en grupos' in pg_get_functiondef('public.avisos_generar()'::regprocedure)) > 0 as avisos_parchado,
       not has_function_privilege('authenticated', 'public.avisos_generar()', 'execute') as avisos_cerrado;
