-- 085 · Quien llega: los pasos de una cuenta nueva, el contador sin nombres y el embudo del panel
-- ---------------------------------------------------------------------------
-- docs/etapa-6/decisiones.md §20. Validado por Braulio el 22 de diciembre de 2026 (12:34, 12:52,
-- 12:55 y 12:56 CDMX):
--   · «Inicio que crece»: una cuenta nueva ve una cosa a la vez y se abre por lo que YA HIZO, no por
--     días. Cuatro pasos: tus primeros tres, completa tu jornada, tu gente y Último en pie. El primer
--     resultado NO es un paso (depende de cuándo se juegue): sale aparte cuando termina su partido.
--   · La liga sale del primer partido que toca, en lugar de dar NFL y Liga MX a todos.
--   · Embudo por semana de llegada en el panel y contador sin nombres (el mismo principio que la 080).
--
-- Piezas:
--   1. funciones_activas 'ritmo' · nace APAGADO. Encender = update; con él apagado, una cuenta nueva
--      recibe lo de siempre y nadie ve pasos.
--   2. perfiles_privado: ritmo_desde (null = no aplica: todas las cuentas de hoy), ritmo_todo_en,
--      ritmo_recibo_en y ritmo_saltos.
--   3. ritmo_empezar, ritmo_partidos, mi_ritmo, ritmo_saltar, ritmo_recibo, ritmo_todo · authenticated.
--      La base da los HECHOS; en qué paso va lo decide packages/reglas/src/ritmo.ts.
--   4. conteo_pasos + contar_paso(paso, plataforma) · anon y authenticated. Día, paso, plataforma y
--      número: ni usuario, ni IP, ni aparato.
--   5. admin_embudo() · detrás de admin_ok(). Solo lee.
--
-- crear_perfil no cambia: las versiones viejas de la app siguen recibiendo sus ligas por omisión.
-- Idempotente. No toca datos de nadie.

do $$ begin
  if to_regclass('public.conteo_origen') is null or to_regclass('public.visitas') is null
     or to_regprocedure('public.uep_edicion_actual(integer)') is null or to_regprocedure('public.admin_ok()') is null then
    raise exception 'Proyecto equivocado: faltan conteo_origen (080), visitas (076), uep_edicion_actual o admin_ok. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. El interruptor ────────────────────────────────────────────────────────
insert into public.funciones_activas (clave, pais_codigo, activa) values ('ritmo', null, false)
on conflict (clave, pais_codigo) do nothing;

-- ── 2. Lo que se recuerda de cada cuenta ─────────────────────────────────────
alter table public.perfiles_privado
  add column if not exists ritmo_desde timestamptz,
  add column if not exists ritmo_todo_en timestamptz,
  add column if not exists ritmo_recibo_en timestamptz,
  add column if not exists ritmo_saltos smallint[] not null default '{}';
comment on column public.perfiles_privado.ritmo_desde is '085 · Cuándo empezó los pasos de quien llega. null: no aplica y ve todo.';
comment on column public.perfiles_privado.ritmo_todo_en is '085 · Cuándo se le abrió todo (terminó los pasos o tocó «Ver todo»).';
comment on column public.perfiles_privado.ritmo_recibo_en is '085 · Cuándo abrió el recibo de su primer resultado.';
comment on column public.perfiles_privado.ritmo_saltos is '085 · Los pasos que dijo «Ahora no» (3 y 4).';

-- ── 3. Los pasos ─────────────────────────────────────────────────────────────
-- La llama la app justo después de crear_perfil. Solo una cuenta recién creada y sin jugar: le quita
-- las ligas por omisión, porque la suya sale del primer partido que toque.
create or replace function public.ritmo_empezar()
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  if not public.funcion_activa('ritmo') then return false; end if;
  update public.perfiles_privado pp set ritmo_desde = now()
  from public.perfiles p
  where pp.id = v_yo and p.id = pp.id and pp.ritmo_desde is null and not p.es_ia
    and p.creado_en > now() - interval '1 hour'
    and not exists (select 1 from public.predicciones x where x.usuario_id = v_yo)
    and not exists (select 1 from public.grupo_miembros x where x.usuario_id = v_yo);
  if not found then return false; end if;
  delete from public.ligas_usuario where usuario_id = v_yo;
  return true;
end;
$$;

-- «¿Quién gana?»: de cada liga activa, su próximo partido abierto y los dos que siguen en la misma
-- jornada. Primero la liga que juega antes.
create or replace function public.ritmo_partidos()
returns jsonb language sql stable security definer set search_path = '' as $$
  with abiertos as (
    select p.id, p.liga_id, p.jornada_id, p.inicia_en, p.local_id, p.visitante_id,
           first_value(p.jornada_id) over (partition by p.liga_id order by p.inicia_en, p.id) as primera
    from public.partidos p
    join public.jornadas j on j.id = p.jornada_id
    join public.temporadas t on t.id = j.temporada_id and t.vigente
    join public.ligas l on l.id = p.liga_id and l.activa
    where p.estatus = 'programado' and p.inicia_en > now() and not p.fuera_de_ventana
  ),
  tres as (
    select a.*, row_number() over (partition by a.liga_id order by a.inicia_en, a.id) as n
    from abiertos a where a.jornada_id = a.primera
  ),
  por_liga as (
    select x.liga_id, min(x.inicia_en) as empieza, x.jornada_id,
      jsonb_agg(jsonb_build_object('partido_id', x.id, 'inicia_en', x.inicia_en,
        'local', el.abreviatura, 'local_nombre', el.nombre_corto, 'local_color1', el.color_primario, 'local_color2', el.color_secundario, 'local_patron', el.patron,
        'visitante', ev.abreviatura, 'visitante_nombre', ev.nombre_corto, 'visitante_color1', ev.color_primario, 'visitante_color2', ev.color_secundario, 'visitante_patron', ev.patron,
        'mi_local', pr.local, 'mi_visitante', pr.visitante) order by x.n) as partidos
    from tres x
    join public.equipos el on el.id = x.local_id
    join public.equipos ev on ev.id = x.visitante_id
    left join public.predicciones pr on pr.partido_id = x.id and pr.usuario_id = (select auth.uid())
    where x.n <= 3
    group by x.liga_id, x.jornada_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('liga_id', l.id, 'clave', l.clave, 'nombre', l.nombre, 'deporte', d.clave,
           'marcador_max', d.marcador_max, 'jornada', j.nombre, 'partidos', x.partidos) order by x.empieza, l.orden), '[]'::jsonb)
  from por_liga x
  join public.ligas l on l.id = x.liga_id
  join public.deportes d on d.id = l.deporte_id
  join public.jornadas j on j.id = x.jornada_id;
$$;

-- Los hechos de quien pregunta. `activo`: sigue en los pasos. `resultado` va aparte: sale aunque ya
-- tenga todo abierto, hasta que abra el recibo.
create or replace function public.mi_ritmo()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_pp record;
  v_jornada integer;
  v_liga smallint;
  v_resultado jsonb;
  v_uep jsonb;
begin
  select pp.ritmo_desde, pp.ritmo_todo_en, pp.ritmo_recibo_en, pp.ritmo_saltos into v_pp
  from public.perfiles_privado pp where pp.id = v_yo;
  if not found or v_pp.ritmo_desde is null or not public.funcion_activa('ritmo')
     or (v_pp.ritmo_todo_en is not null and v_pp.ritmo_recibo_en is not null) then
    return jsonb_build_object('activo', false, 'resultado', null);
  end if;

  if v_pp.ritmo_recibo_en is null then
    select jsonb_build_object('partido_id', p.id, 'liga', l.clave, 'liga_nombre', l.nombre, 'deporte', d.clave, 'jornada_id', p.jornada_id, 'jornada', (select j.nombre from public.jornadas j where j.id = p.jornada_id),
      'local', el.nombre_corto, 'local_color1', el.color_primario, 'local_color2', el.color_secundario, 'local_patron', el.patron,
      'visitante', ev.nombre_corto, 'visitante_color1', ev.color_primario, 'visitante_color2', ev.color_secundario, 'visitante_patron', ev.patron,
      'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante,
      'penales', case when p.ganador_penales_id = p.local_id then 'local' when p.ganador_penales_id = p.visitante_id then 'visitante' end,
      'mi_local', pr.local, 'mi_visitante', pr.visitante,
      'pts_local', pp.pts_local, 'pts_visitante', pp.pts_visitante, 'pts_resultado', pp.pts_resultado, 'total', pp.total,
      'pronos', (select ia.total from public.puntajes_partido ia where ia.partido_id = p.id and ia.usuario_id = public.pronos_id()))
    into v_resultado
    from public.puntajes_partido pp
    join public.partidos p on p.id = pp.partido_id and p.estatus = 'final'
    join public.predicciones pr on pr.partido_id = p.id and pr.usuario_id = pp.usuario_id
    join public.ligas l on l.id = p.liga_id
    join public.deportes d on d.id = l.deporte_id
    join public.equipos el on el.id = p.local_id
    join public.equipos ev on ev.id = p.visitante_id
    where pp.usuario_id = v_yo
    order by p.inicia_en, p.id limit 1;
  end if;

  if v_pp.ritmo_todo_en is not null then
    return jsonb_build_object('activo', false, 'resultado', v_resultado);
  end if;

  -- Su jornada es la del primer partido que llenó.
  select p.jornada_id, p.liga_id into v_jornada, v_liga
  from public.predicciones pr join public.partidos p on p.id = pr.partido_id
  where pr.usuario_id = v_yo order by pr.creado_en, p.inicia_en, p.id limit 1;

  -- Último en pie, solo donde entraría compitiendo: la jornada que se elige es la de arranque de su
  -- edición (la misma cuenta que hace uep_elegir_por). Primero su liga; si no, la que juega antes.
  if public.funcion_activa('ultimo_en_pie') then
    select jsonb_build_object('liga_id', x.id, 'clave', x.clave, 'nombre', x.nombre) into v_uep
    from (
      select l.id, l.clave, l.nombre,
             (select min(p.inicia_en) from public.partidos p where p.jornada_id = j.id and p.estatus = 'programado' and p.inicia_en > now()) as empieza
      from public.ligas l
      join public.temporadas t on t.liga_id = l.id and t.vigente
      join public.jornadas j on j.id = public.uep_jornada(t.id)
      join public.uep_ediciones ed on ed.id = public.uep_edicion_actual(t.id)
      where l.activa and 'ultimo_en_pie' = any (l.modalidades) and j.numero = coalesce(ed.arranca, ed.primera)
    ) x
    where x.empieza is not null
    order by (x.id = v_liga) desc nulls last, x.empieza limit 1;
  end if;

  return jsonb_build_object(
    'activo', true,
    'marcadores', (select count(*) from public.predicciones where usuario_id = v_yo),
    'liga', (select l.clave from public.ligas l where l.id = v_liga),
    'faltan', (select count(*) from public.partidos p
               where p.jornada_id = v_jornada and p.estatus = 'programado' and p.inicia_en > now() and not p.fuera_de_ventana
                 and not exists (select 1 from public.predicciones pr where pr.partido_id = p.id and pr.usuario_id = v_yo)),
    'primero', (select jsonb_build_object('local', el.nombre_corto, 'visitante', ev.nombre_corto, 'inicia_en', p.inicia_en)
                from public.predicciones pr join public.partidos p on p.id = pr.partido_id
                join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
                where pr.usuario_id = v_yo and p.estatus in ('programado', 'en_curso') order by p.inicia_en, p.id limit 1),
    'en_grupo', exists (select 1 from public.grupo_miembros gm join public.grupos g on g.id = gm.grupo_id where gm.usuario_id = v_yo and g.archivado_en is null),
    'eligio_uep', exists (select 1 from public.uep_elecciones where usuario_id = v_yo) or exists (select 1 from public.uep_elecciones_grupo where usuario_id = v_yo),
    'uep', v_uep,
    'saltos', to_jsonb(v_pp.ritmo_saltos),
    'resultado', v_resultado);
end;
$$;

create or replace function public.ritmo_saltar(p_paso integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_paso is null or p_paso not in (3, 4) then raise exception 'paso_invalido' using errcode = '22023'; end if;
  update public.perfiles_privado set ritmo_saltos = ritmo_saltos || p_paso::smallint
  where id = (select auth.uid()) and ritmo_desde is not null and not p_paso::smallint = any (ritmo_saltos);
end;
$$;

create or replace function public.ritmo_recibo()
returns void language sql security definer set search_path = '' as $$
  update public.perfiles_privado set ritmo_recibo_en = now()
  where id = (select auth.uid()) and ritmo_desde is not null and ritmo_recibo_en is null;
$$;

-- «Ver todo», terminar los pasos o entrar por Último en pie o Fantasy. Sin ninguna liga todavía,
-- recibe las de siempre: Inicio no puede quedarse vacío.
create or replace function public.ritmo_todo()
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  update public.perfiles_privado set ritmo_todo_en = now() where id = v_yo and ritmo_desde is not null and ritmo_todo_en is null;
  if not found then return; end if;
  if not exists (select 1 from public.ligas_usuario lu join public.ligas l on l.id = lu.liga_id and l.activa where lu.usuario_id = v_yo) then
    insert into public.ligas_usuario (usuario_id, liga_id) select v_yo, id from public.ligas where activa and por_defecto on conflict do nothing;
  end if;
end;
$$;

revoke all on function public.ritmo_empezar(), public.ritmo_partidos(), public.mi_ritmo(), public.ritmo_saltar(integer), public.ritmo_recibo(), public.ritmo_todo()
  from public, anon, authenticated;
grant execute on function public.ritmo_empezar(), public.ritmo_partidos(), public.mi_ritmo(), public.ritmo_saltar(integer), public.ritmo_recibo(), public.ritmo_todo()
  to authenticated;

-- ── 4. El contador sin nombres ───────────────────────────────────────────────
create table if not exists public.conteo_pasos (
  dia        date    not null,
  paso       text    not null,
  plataforma text    not null check (plataforma in ('ios', 'android', 'web')),
  n          integer not null default 0 check (n >= 0),
  primary key (dia, paso, plataforma)
);
comment on table public.conteo_pasos is
  '085 · Cuántos teléfonos llegaron a cada paso, por día (de México) y plataforma. Solo números: no guarda quién. Escribe contar_paso(); lee admin_embudo().';
alter table public.conteo_pasos enable row level security;
revoke all on table public.conteo_pasos from public, anon, authenticated;

create or replace function public.contar_paso(p_paso text, p_plataforma text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_plataforma is null or p_plataforma not in ('ios', 'android', 'web') then raise exception 'plataforma_invalida' using errcode = '22023'; end if;
  if p_paso is null or p_paso not in (
    'registro_abierto', 'correo_enviado', 'codigo_confirmado', 'perfil_creado',
    'puerta_quiniela', 'puerta_uep', 'puerta_fantasy', 'primeros_tres',
    'avisos_abrir_si', 'avisos_abrir_no', 'avisos_jornada_si', 'avisos_jornada_no', 'ver_todo', 'recibo') then
    raise exception 'paso_invalido' using errcode = '22023';
  end if;
  insert into public.conteo_pasos as c (dia, paso, plataforma, n) values ((now() at time zone 'America/Mexico_City')::date, p_paso, p_plataforma, 1)
  on conflict (dia, paso, plataforma) do update set n = c.n + 1;
end;
$$;
revoke all on function public.contar_paso(text, text) from public, anon, authenticated;
grant execute on function public.contar_paso(text, text) to anon, authenticated;

-- ── 5. El embudo ─────────────────────────────────────────────────────────────
-- Una fila por semana de llegada (lunes a domingo, CDMX), ocho como mucho. Mismas exclusiones que el
-- tablero (076) y además sin quien viene de la v1: no llegó, volvió.
--   juega_y_vuelve = jugó en sus primeras 24 horas (tres marcadores, o una elección, o una plantilla)
--   Y abrió la app en alguno de los 7 días siguientes al de su alta.
--   completa = ya pasaron esos 7 días para toda la semana; antes, la cifra todavía puede subir.
create or replace function public.admin_embudo()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_zona constant text := 'America/Mexico_City';
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_desde date := date_trunc('week', (now() at time zone 'America/Mexico_City'))::date - 49;
  r jsonb;
begin
  perform public.admin_ok();
  with gente as (
    select p.id, p.creado_en, (p.creado_en at time zone v_zona)::date as alta,
           date_trunc('week', p.creado_en at time zone v_zona)::date as semana
    from public.perfiles p join public.perfiles_privado pp on pp.id = p.id
    where not p.es_ia and not pp.cuenta_interna and not pp.es_revision and not pp.origen_v1 and pp.borrado_solicitado_en is null
      and (p.creado_en at time zone v_zona)::date >= v_desde
  ),
  elec as (
    select usuario_id, jornada_id, creado_en from public.uep_elecciones
    union all select usuario_id, jornada_id, creado_en from public.uep_elecciones_grupo
  ),
  cada as (
    select g.semana,
      q.n > 0 or u.n > 0 or f.n > 0 as jugo,
      q.pronto >= 3 or u.pronto > 0 or f.pronto > 0 as pronto,
      exists (select 1 from public.visitas v where v.usuario_id = g.id and v.dia > g.alta and v.dia <= g.alta + 7) as volvio,
      (select count(distinct x.j) from (
         select pa.jornada_id as j from public.predicciones pr join public.partidos pa on pa.id = pr.partido_id where pr.usuario_id = g.id
         union select e.jornada_id from elec e where e.usuario_id = g.id
         union select fp.jornada_id from public.fantasy_plantillas fp where fp.usuario_id = g.id) x) >= 2 as segunda,
      exists (select 1 from public.grupo_miembros gm where gm.usuario_id = g.id)
        or exists (select 1 from public.amistades a where a.estatus = 'aceptada' and g.id in (a.solicitante_id, a.receptor_id)) as gente,
      (q.n > 0)::int + (u.n > 0)::int + (f.n > 0)::int >= 2 as otro
    from gente g
    cross join lateral (select count(*) as n, count(*) filter (where pr.creado_en <= g.creado_en + interval '24 hours') as pronto from public.predicciones pr where pr.usuario_id = g.id) q
    cross join lateral (select count(*) as n, count(*) filter (where e.creado_en <= g.creado_en + interval '24 hours') as pronto from elec e where e.usuario_id = g.id) u
    -- La plantilla solo guarda su último cambio: si lo hizo dentro de las 24 horas, cuenta.
    cross join lateral (select count(*) as n, count(*) filter (where fp.actualizada_en <= g.creado_en + interval '24 hours') as pronto from public.fantasy_plantillas fp where fp.usuario_id = g.id) f
  )
  select jsonb_build_object(
    'semanas', coalesce((select jsonb_agg(jsonb_build_object(
        'semana', s.semana, 'completa', s.semana + 13 < v_hoy, 'nuevas', s.nuevas, 'jugaron', s.jugaron, 'pronto', s.pronto, 'volvieron', s.volvieron,
        'juega_y_vuelve', s.jyv, 'segunda', s.segunda, 'gente', s.gente, 'otro', s.otro) order by s.semana desc)
      from (select semana, count(*) as nuevas, count(*) filter (where jugo) as jugaron, count(*) filter (where pronto) as pronto,
                   count(*) filter (where volvio) as volvieron, count(*) filter (where pronto and volvio) as jyv,
                   count(*) filter (where segunda) as segunda, count(*) filter (where gente) as gente, count(*) filter (where otro) as otro
            from cada group by semana) s), '[]'::jsonb),
    'pasos', coalesce((select jsonb_object_agg(x.paso, x.n) from (select paso, sum(n) as n from public.conteo_pasos where dia > v_hoy - 28 group by paso) x), '{}'::jsonb),
    'pasos_desde', (select min(dia) from public.conteo_pasos where dia > v_hoy - 28),
    -- Las visitas se anotan desde la 076: de quien llegó antes no se sabe si volvió.
    'visitas_desde', (select min(dia) from public.visitas)
  ) into r;
  return r;
end;
$$;
revoke all on function public.admin_embudo() from public, anon, authenticated;
grant execute on function public.admin_embudo() to authenticated;

-- ── Verificación: todo en true ──────────────────────────────────────────────
select
  has_function_privilege('anon', 'public.contar_paso(text, text)', 'execute') as anon_cuenta,
  not has_table_privilege('authenticated', 'public.conteo_pasos', 'select') as nadie_lee_directo,
  not has_function_privilege('anon', 'public.mi_ritmo()', 'execute') as anon_sin_ritmo,
  not has_function_privilege('anon', 'public.admin_embudo()', 'execute') as anon_sin_embudo,
  (select relrowsecurity from pg_class where oid = 'public.conteo_pasos'::regclass) as rls_conteo,
  exists (select 1 from public.funciones_activas where clave = 'ritmo') as interruptor;
