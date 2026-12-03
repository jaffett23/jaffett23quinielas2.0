-- 040 · Pozo Social
-- Decidido por Braulio el 3 de diciembre de 2026 (docs/etapa-5/34-pozo-social.html):
--   · Variante B (la franja y el premio dentro de la jornada) con la píldora de la C en la cabecera.
--   · Solo por jornada. Cuota de 10 a 200 Chispas, de 10 en 10.
--   · Un solo reparto: 60 · 30 · 10 con tres o más dentro; con dos, todo al primero.
--     Con menos de dos se cancela y se devuelve la cuota.
--   · Solo en grupos de quiniela, públicos o privados. Lo arma quien administra; entrar es opcional.
--   · Cierra con el primer partido de la jornada. Los empates se reparten por partes iguales y
--     lo que sobre del redondeo va al mejor colocado. Pronos no entra.
--   · Nadie arranca con saldo de regalo.
-- Lo que no se negocia (etapas 1 y 3): solo Chispas GANADAS. Nunca Coin, nunca un equivalente en
-- dinero. Por eso todo asiento va con origen 'ganada' y entrar mira `monedas_saldo.ganadas`.
-- Se apaga para todos con:
--   insert into public.funciones_activas (clave, pais_codigo, activa) values ('pozo', null, false)
--   on conflict (clave, pais_codigo) do update set activa = false;
-- Apagado no se arman ni se entra a pozos; los que ya existen se resuelven igual.
--
-- La misma regla de reparto vive en packages/reglas/src/pozo.ts (la app la usa para enseñar
-- «si terminara ahora»). Si cambia una, cambia la otra.

do $$ begin
  if to_regclass('public.pozos') is null or to_regprocedure('public.jornada_cerrada(integer)') is null
     or to_regprocedure('public.funcion_activa(text)') is null or to_regprocedure('public.grupo_visible(uuid)') is null then
    raise exception 'Proyecto equivocado: faltan pozos (004), jornada_cerrada (020), funcion_activa (036) o grupo_visible (017). Esta migración es de jaffett23-v2.';
  end if;
end $$;

alter table public.pozos add column if not exists creado_por uuid references public.perfiles on delete set null;
alter table public.pozos add column if not exists resuelto_en timestamptz;
alter table public.pozos add column if not exists motivo_cancelado text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'pozos_motivo_cancelado') then
    alter table public.pozos add constraint pozos_motivo_cancelado check (motivo_cancelado is null or motivo_cancelado in ('admin', 'pocos', 'grupo'));
  end if;
end $$;
-- Un pozo vivo por grupo y jornada. Uno cancelado no estorba al siguiente.
create unique index if not exists pozos_uno_por_jornada on public.pozos (grupo_id, jornada_id) where estado <> 'cancelado';
create index if not exists pozos_vivos on public.pozos (jornada_id) where estado in ('abierto', 'cerrado');
create index if not exists pozo_aportes_usuario on public.pozo_aportes (usuario_id);

-- ── Cuándo cierra ───────────────────────────────────────────────────────────
-- El primer partido de la jornada; lo cancelado y lo pospuesto no cuentan.
create or replace function public.pozo_primero(p_jornada integer)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select min(p.inicia_en) from public.partidos p where p.jornada_id = p_jornada and p.estatus not in ('cancelado', 'pospuesto');
$$;
create or replace function public.pozo_empezo(p_jornada integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.partidos p where p.jornada_id = p_jornada and p.estatus not in ('cancelado', 'pospuesto')
                 and (p.estatus <> 'programado' or p.inicia_en <= now()));
$$;

-- ── Piezas internas ─────────────────────────────────────────────────────────
-- La referencia del asiento lleva el instante del aporte: quien sale y vuelve a entrar deja dos
-- asientos distintos, y la devolución de cada aporte solo puede asentarse una vez.
create or replace function public.pozo_referencia(p_pozo bigint, p_creado timestamptz)
returns text language sql immutable set search_path = '' as $$
  select p_pozo::text || ':' || floor(extract(epoch from p_creado) * 1000)::bigint::text;
$$;

-- Devuelve la cuota de una persona y la saca del pozo. Si la cuenta se está borrando, solo la saca.
create or replace function public.pozo_devolver(p_pozo bigint, p_usuario uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_creado timestamptz; v_cuota integer;
begin
  delete from public.pozo_aportes where pozo_id = p_pozo and usuario_id = p_usuario returning creado_en into v_creado;
  if not found then return false; end if;
  select cuota into v_cuota from public.pozos where id = p_pozo;
  if v_cuota is not null and exists (select 1 from public.perfiles where id = p_usuario) then
    insert into public.monedas_libro (usuario_id, monto, origen, motivo, referencia)
    values (p_usuario, v_cuota, 'ganada', 'pozo_devolucion', public.pozo_referencia(p_pozo, v_creado))
    on conflict (usuario_id, motivo, referencia) do nothing;
  end if;
  return true;
end;
$$;

-- Un aviso a la bandeja, en el idioma y el horario de quien lo recibe.
create or replace function public.pozo_avisar(p_usuario uuid, p_familia text, p_clave text, p_titulo_es text, p_titulo_en text, p_cuerpo_es text, p_cuerpo_en text, p_destino text)
returns void language sql security definer set search_path = '' as $$
  insert into public.avisos_log (usuario_id, familia, clave, canal, titulo, cuerpo, destino, programado_para)
  select pp.id, p_familia, p_clave, 'push',
         left(case when coalesce(pp.idioma, 'es') = 'en' then p_titulo_en else p_titulo_es end, 80),
         left(case when coalesce(pp.idioma, 'es') = 'en' then p_cuerpo_en else p_cuerpo_es end, 170),
         p_destino, public.avisos_ajustar(now(), coalesce(pp.zona_horaria, 'America/Mexico_City'), false)
  from public.perfiles_privado pp join public.perfiles p on p.id = pp.id and not p.es_ia
  where pp.id = p_usuario and pp.borrado_solicitado_en is null
  on conflict (usuario_id, clave, canal) do nothing;
$$;

-- ── Armar ───────────────────────────────────────────────────────────────────
create or replace function public.crear_pozo(p_grupo uuid, p_jornada integer, p_cuota integer)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_g public.grupos%rowtype; v_j record; v_id bigint; v_quien text;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('pozo') then raise exception 'pozo_apagado'; end if;
  select * into v_g from public.grupos where id = p_grupo;
  if not found or v_g.admin_id <> v_yo then raise exception 'no_administras'; end if;
  if v_g.modalidad <> 'quiniela' then raise exception 'solo_quiniela'; end if;
  if p_cuota is null or p_cuota < 10 or p_cuota > 200 or p_cuota % 10 <> 0 then raise exception 'cuota_invalida'; end if;
  select j.id, j.nombre, j.temporada_id into v_j
  from public.jornadas j join public.temporadas t on t.id = j.temporada_id and t.vigente and t.liga_id = v_g.liga_id
  where j.id = p_jornada and j.cuenta_para_tabla;
  if not found or public.pozo_primero(p_jornada) is null then raise exception 'jornada_invalida'; end if;
  if public.pozo_empezo(p_jornada) then raise exception 'ya_empezo'; end if;
  begin
    insert into public.pozos (grupo_id, temporada_id, jornada_id, cuota, reparto, creado_por)
    values (p_grupo, v_j.temporada_id, p_jornada, p_cuota, '{60,30,10}', v_yo) returning id into v_id;
  exception when unique_violation then raise exception 'ya_hay_pozo';
  end;
  select usuario::text into v_quien from public.perfiles where id = v_yo;
  perform public.pozo_avisar(m.usuario_id, 'social', 'pozo:' || v_id,
            'Pozo en ' || v_g.nombre, 'Pot in ' || v_g.nombre,
            v_quien || ' armó un pozo de ' || p_cuota || ' Chispas para ' || v_j.nombre || '. Entra antes del primer partido.',
            v_quien || ' opened a ' || p_cuota || '-Chispa pot for ' || v_j.nombre || '. Join before the first match.',
            '/grupo/' || p_grupo)
  from public.grupo_miembros m where m.grupo_id = p_grupo and m.usuario_id <> v_yo;
  return v_id;
end;
$$;

-- ── Entrar y salir ──────────────────────────────────────────────────────────
create or replace function public.entrar_al_pozo(p_pozo bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_z public.pozos%rowtype; v_saldo integer; v_creado timestamptz;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('pozo') then raise exception 'pozo_apagado'; end if;
  select * into v_z from public.pozos where id = p_pozo for update;
  if not found then raise exception 'no_existe'; end if;
  if not exists (select 1 from public.grupo_miembros where grupo_id = v_z.grupo_id and usuario_id = v_yo) then raise exception 'no_eres_miembro'; end if;
  if v_z.estado <> 'abierto' or public.pozo_empezo(v_z.jornada_id) then raise exception 'ya_cerro'; end if;
  if exists (select 1 from public.pozo_aportes where pozo_id = p_pozo and usuario_id = v_yo) then raise exception 'ya_estas'; end if;
  -- Solo lo ganado jugando: lo comprado no entra a un pozo.
  select ganadas into v_saldo from public.monedas_saldo where usuario_id = v_yo for update;
  if coalesce(v_saldo, 0) < v_z.cuota then raise exception 'saldo_insuficiente'; end if;
  insert into public.pozo_aportes (pozo_id, usuario_id, creado_en) values (p_pozo, v_yo, clock_timestamp()) returning creado_en into v_creado;
  insert into public.monedas_libro (usuario_id, monto, origen, motivo, referencia)
  values (v_yo, -v_z.cuota, 'ganada', 'pozo_aporte', public.pozo_referencia(p_pozo, v_creado));
end;
$$;

create or replace function public.salir_del_pozo(p_pozo bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_z public.pozos%rowtype;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select * into v_z from public.pozos where id = p_pozo for update;
  if not found then raise exception 'no_existe'; end if;
  if v_z.estado <> 'abierto' or public.pozo_empezo(v_z.jornada_id) then raise exception 'ya_cerro'; end if;
  perform public.pozo_devolver(p_pozo, v_yo);
end;
$$;

create or replace function public.cancelar_pozo(p_pozo bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_z public.pozos%rowtype; v_g public.grupos%rowtype; r record;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select * into v_z from public.pozos where id = p_pozo for update;
  if not found then raise exception 'no_existe'; end if;
  select * into v_g from public.grupos where id = v_z.grupo_id;
  if v_g.admin_id <> v_yo then raise exception 'no_administras'; end if;
  if v_z.estado <> 'abierto' or public.pozo_empezo(v_z.jornada_id) then raise exception 'ya_cerro'; end if;
  for r in select usuario_id from public.pozo_aportes where pozo_id = p_pozo loop
    perform public.pozo_devolver(p_pozo, r.usuario_id);
    if r.usuario_id <> v_yo then
      perform public.pozo_avisar(r.usuario_id, 'social', 'pozo_cancelado:' || p_pozo,
                'Pozo cancelado', 'Pot cancelled',
                'Se canceló el pozo de ' || v_g.nombre || '. Ya tienes de vuelta tus ' || v_z.cuota || ' Chispas.',
                'The pot in ' || v_g.nombre || ' was cancelled. Your ' || v_z.cuota || ' Chispas are back.',
                '/grupo/' || v_g.id);
    end if;
  end loop;
  update public.pozos set estado = 'cancelado', motivo_cancelado = 'admin', resuelto_en = now() where id = p_pozo;
end;
$$;

-- ── Cerrar y repartir ───────────────────────────────────────────────────────
-- Corre en cada pasada de la ingesta, después de calificar. Pagar dos veces es imposible: la
-- llave del libro (usuario, motivo, referencia) y el estado del pozo.
create or replace function public.pozos_resolver()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare z record; r record; n integer; n_cerrados integer := 0; n_repartidos integer := 0; n_cancelados integer := 0; v_grupo text; v_jornada text;
begin
  for z in select * from public.pozos where estado in ('abierto', 'cerrado') order by id for update skip locked loop
    if not public.pozo_empezo(z.jornada_id) then continue; end if;
    select count(*) into n from public.pozo_aportes where pozo_id = z.id;
    select g.nombre into v_grupo from public.grupos g where g.id = z.grupo_id;
    select j.nombre into v_jornada from public.jornadas j where j.id = z.jornada_id;

    if n < 2 then
      for r in select usuario_id from public.pozo_aportes where pozo_id = z.id loop
        perform public.pozo_devolver(z.id, r.usuario_id);
        perform public.pozo_avisar(r.usuario_id, 'social', 'pozo_cancelado:' || z.id,
                  'Pozo cancelado', 'Pot cancelled',
                  'Solo entraste tú al pozo de ' || v_grupo || '. Ya tienes de vuelta tus ' || z.cuota || ' Chispas.',
                  'You were the only one in the ' || v_grupo || ' pot. Your ' || z.cuota || ' Chispas are back.',
                  '/grupo/' || z.grupo_id);
      end loop;
      update public.pozos set estado = 'cancelado', motivo_cancelado = 'pocos', resuelto_en = now() where id = z.id;
      n_cancelados := n_cancelados + 1;
      continue;
    end if;

    if z.estado = 'abierto' then
      update public.pozos set estado = 'cerrado' where id = z.id;
      n_cerrados := n_cerrados + 1;
    end if;
    if not public.jornada_cerrada(z.jornada_id) then continue; end if;

    -- El reparto: cada lugar tiene su casilla; quienes empatan juntan las suyas y las parten.
    for r in
      with d as (
        select a.usuario_id, coalesce(pj.puntos, 0) as pts, lower(pf.usuario::text) as u
        from public.pozo_aportes a join public.perfiles pf on pf.id = a.usuario_id
        left join public.puntajes_jornada pj on pj.usuario_id = a.usuario_id and pj.jornada_id = z.jornada_id
        where a.pozo_id = z.id),
      o as (select d.*, row_number() over (order by d.pts desc, d.u) as pos, count(*) over () as total from d),
      s as (select o.*, (case when o.total >= 3 then (case o.pos when 1 then 60 when 2 then 30 when 3 then 10 else 0 end)
                              else (case o.pos when 1 then 100 else 0 end) end) * z.cuota * o.total / 100 as casilla from o),
      g as (select s.*, floor(sum(s.casilla) over (partition by s.pts) / count(*) over (partition by s.pts))::integer as premio from s),
      f as (select g.usuario_id, g.pos, dense_rank() over (order by g.pts desc) as lugar,
                   g.premio + case when g.pos = 1 then (z.cuota * g.total - sum(g.premio) over ())::integer else 0 end as premio from g)
      select * from f where premio > 0
    loop
      insert into public.monedas_libro (usuario_id, monto, origen, motivo, referencia)
      values (r.usuario_id, r.premio, 'ganada', 'pozo_premio', z.id::text)
      on conflict (usuario_id, motivo, referencia) do nothing;
      perform public.pozo_avisar(r.usuario_id, 'resultado', 'pozo_premio:' || z.id,
                '+' || r.premio || ' Chispas del pozo', '+' || r.premio || ' Chispas from the pot',
                v_grupo || ' · ' || v_jornada || ': el pozo fue de ' || (z.cuota * n) || ' y te tocaron ' || r.premio || '.',
                v_grupo || ' · ' || v_jornada || ': the pot was ' || (z.cuota * n) || ' and you got ' || r.premio || '.',
                '/grupo/' || z.grupo_id);
    end loop;
    update public.pozos set estado = 'repartido', resuelto_en = now() where id = z.id;
    n_repartidos := n_repartidos + 1;
  end loop;
  return jsonb_build_object('cerrados', n_cerrados, 'repartidos', n_repartidos, 'cancelados', n_cancelados);
end;
$$;

-- ── Lo que no puede dejar Chispas atoradas ──────────────────────────────────
-- Quien sale del grupo (o es sacado) antes del cierre recupera su cuota. Después del cierre
-- sigue dentro del pozo: ya jugó por él.
create or replace function public.pozo_al_dejar_grupo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select z.id from public.pozos z join public.pozo_aportes a on a.pozo_id = z.id and a.usuario_id = old.usuario_id
           where z.grupo_id = old.grupo_id and z.estado = 'abierto' and not public.pozo_empezo(z.jornada_id) loop
    perform public.pozo_devolver(r.id, old.usuario_id);
  end loop;
  return old;
end;
$$;
drop trigger if exists pozo_al_dejar_grupo on public.grupo_miembros;
create trigger pozo_al_dejar_grupo before delete on public.grupo_miembros
  for each row execute function public.pozo_al_dejar_grupo();

-- Un grupo que se borra devuelve todo lo que no se había repartido.
create or replace function public.pozo_al_borrar_grupo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select a.pozo_id, a.usuario_id from public.pozo_aportes a join public.pozos z on z.id = a.pozo_id
           where z.grupo_id = old.id and z.estado in ('abierto', 'cerrado') loop
    perform public.pozo_devolver(r.pozo_id, r.usuario_id);
  end loop;
  return old;
end;
$$;
drop trigger if exists pozo_al_borrar_grupo on public.grupos;
create trigger pozo_al_borrar_grupo before delete on public.grupos
  for each row execute function public.pozo_al_borrar_grupo();

-- ── Lo que lee la app ───────────────────────────────────────────────────────
create or replace function public.grupo_pozo(p_grupo uuid, p_jornada integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with g as (
    select g.id, g.admin_id, g.modalidad, j.cuenta_para_tabla, public.pozo_empezo(j.id) as empezo, public.pozo_primero(j.id) as cierra
    from public.grupos g join public.temporadas t on t.liga_id = g.liga_id and t.vigente
    join public.jornadas j on j.temporada_id = t.id and j.id = p_jornada
    where g.id = p_grupo and public.grupo_visible(g.id)
  ),
  z as (
    select z.* from public.pozos z where z.grupo_id = p_grupo and z.jornada_id = p_jornada and exists (select 1 from g)
    order by (z.estado = 'cancelado'), z.id desc limit 1
  )
  select (select jsonb_build_object(
    'activo', public.funcion_activa('pozo'),
    'empezo', g.empezo, 'cierra', g.cierra,
    'soy_miembro', public.es_miembro(g.id),
    'puedo_armar', g.admin_id = (select auth.uid()) and g.modalidad = 'quiniela' and g.cuenta_para_tabla and g.cierra is not null and not g.empezo
                   and public.funcion_activa('pozo') and not exists (select 1 from z where z.estado <> 'cancelado'),
    'saldo', coalesce((select s.ganadas from public.monedas_saldo s where s.usuario_id = (select auth.uid())), 0),
    'pozo', (select jsonb_build_object(
        'id', z.id, 'cuota', z.cuota, 'motivo', z.motivo_cancelado,
        'estado', case when z.estado = 'abierto' and g.empezo then 'cerrado' else z.estado end,
        'soy_admin', g.admin_id = (select auth.uid()),
        'estoy', exists (select 1 from public.pozo_aportes a where a.pozo_id = z.id and a.usuario_id = (select auth.uid())),
        'dentro', coalesce((select jsonb_agg(jsonb_build_object('usuario', pf.usuario::text, 'semilla', b.semilla, 'soy_yo', pf.id = (select auth.uid()),
                                               'puntos', coalesce(pj.puntos, 0)) order by a.creado_en)
                            from public.pozo_aportes a join public.perfiles pf on pf.id = a.usuario_id
                            left join public.blobatares b on b.usuario_id = pf.id
                            left join public.puntajes_jornada pj on pj.usuario_id = pf.id and pj.jornada_id = p_jornada
                            where a.pozo_id = z.id), '[]'::jsonb),
        'premios', coalesce((select jsonb_object_agg(pf.usuario::text, l.monto)
                             from public.monedas_libro l join public.perfiles pf on pf.id = l.usuario_id
                             where l.motivo = 'pozo_premio' and l.referencia = z.id::text), '{}'::jsonb))
      from z)
  ) from g);
$$;

revoke all on function public.pozo_primero(integer), public.pozo_empezo(integer), public.pozo_referencia(bigint, timestamptz), public.pozo_devolver(bigint, uuid),
  public.pozo_avisar(uuid, text, text, text, text, text, text, text), public.crear_pozo(uuid, integer, integer), public.entrar_al_pozo(bigint),
  public.salir_del_pozo(bigint), public.cancelar_pozo(bigint), public.pozos_resolver(), public.pozo_al_dejar_grupo(), public.pozo_al_borrar_grupo(),
  public.grupo_pozo(uuid, integer) from public, anon, authenticated;
grant execute on function public.crear_pozo(uuid, integer, integer), public.entrar_al_pozo(bigint), public.salir_del_pozo(bigint), public.cancelar_pozo(bigint),
  public.grupo_pozo(uuid, integer) to authenticated;
grant execute on function public.pozos_resolver() to service_role;

select (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
          and proname in ('crear_pozo', 'entrar_al_pozo', 'salir_del_pozo', 'cancelar_pozo', 'pozos_resolver', 'grupo_pozo')) as funciones,
       (select count(*) from pg_trigger where tgname in ('pozo_al_dejar_grupo', 'pozo_al_borrar_grupo') and not tgisinternal) as disparadores,
       public.funcion_activa('pozo') as encendido;
