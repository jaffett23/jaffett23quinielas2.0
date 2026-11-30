-- 021 · Yo (primera entrega: resumen, Chispas, mis ligas y ajustes)
-- Decidido por Braulio el 30 de noviembre de 2026 (docs/etapa-4/16-yo.html):
--   · La pestaña es la variante B (Resumen | Tienda | Ajustes) con el Blobatar y
--     el saldo de la A, en tamaño intermedio.
--   · Coin no se enseña en la fase 1.
--   · La vida extra de Último en pie se compra SOLO con la moneda de pago: mientras
--     Coin no se venda, no hay vida extra a la venta.
--   · Primero salen cuatro números: puntos de la temporada, mejor puesto en tu país,
--     exactos y el duelo con Pronos.
--   · Cuatro interruptores de avisos: cierre, resultado, retos y grupos.
-- La tienda, el Blobatar grande y la cuenta (cambiar usuario, descargar, borrar)
-- van en la segunda entrega.

do $$ begin
  if to_regprocedure('public.pronos_id()') is null then
    raise exception 'Proyecto equivocado: falta pronos_id (020). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- Qué avisos quiere cada quien. Encenderlos aquí no es consentimiento para
-- mandar nada: eso lo dicen acepta_push_en y acepta_email_en, con su fecha.
alter table public.perfiles_privado add column if not exists avisos jsonb not null
  default '{"cierre": true, "resultado": true, "retos": true, "grupos": true}'::jsonb;

-- ── La pestaña ──────────────────────────────────────────────────────────────
create or replace function public.yo_abierto()
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id, public.pronos_id() as ia),
  pf as (select p.*, pa.nombre as pais from public.perfiles p left join public.paises pa on pa.codigo = p.pais_codigo where p.id = (select id from yo)),
  ligas as (
    select l.id, l.clave, l.nombre, l.orden, l.por_defecto, l.modalidades, t.id as temporada_id,
           exists (select 1 from public.ligas_usuario lu where lu.liga_id = l.id and lu.usuario_id = (select id from yo)) as juego
    from public.ligas l left join public.temporadas t on t.liga_id = l.id and t.vigente
    where l.activa
  ),
  tabla as (
    select pt.temporada_id, pt.usuario_id, pt.puntos, pt.exactos,
           rank() over (partition by pt.temporada_id order by pt.puntos desc, pt.exactos desc, pt.resultados desc)::int as puesto,
           count(*) over (partition by pt.temporada_id)::int as jugadores
    from public.puntajes_temporada pt
    join public.perfiles x on x.id = pt.usuario_id and x.pais_codigo = (select pais_codigo from pf)
    where pt.temporada_id in (select temporada_id from ligas where juego)
  ),
  -- El duelo con Pronos, entre todas mis ligas: jornadas cerradas que jugamos los dos.
  duelo as (
    select l.clave, j.numero, mio.puntos as mios, suyo.puntos as suyos
    from ligas l join public.jornadas j on j.temporada_id = l.temporada_id and j.cuenta_para_tabla
    join public.puntajes_jornada mio on mio.jornada_id = j.id and mio.usuario_id = (select id from yo)
    join public.puntajes_jornada suyo on suyo.jornada_id = j.id and suyo.usuario_id = (select ia from yo)
    where l.juego and public.jornada_cerrada(j.id)
  )
  select case when exists (select 1 from pf) then jsonb_build_object(
    'usuario', (select usuario from pf), 'pais', (select pais from pf), 'pais_codigo', (select pais_codigo from pf),
    'semilla', (select b.semilla from public.blobatares b where b.usuario_id = (select id from yo)),
    'desde', (select creado_en from pf),
    'chispas', coalesce((select s.ganadas from public.monedas_saldo s where s.usuario_id = (select id from yo)), 0),
    'movimientos', coalesce((
      select jsonb_agg(jsonb_build_object('monto', m.monto, 'motivo', m.motivo, 'fecha', m.creado_en,
        'reto', case when m.motivo = 'reto' then (select r.tipo from public.retos r where r.id::text = m.referencia) end,
        'articulo', case when m.motivo like 'compra_articulo%' then (select a.clave from public.articulos a where a.id::text = m.referencia) end) order by m.creado_en desc)
      from (select * from public.monedas_libro x where x.usuario_id = (select id from yo) and x.origen = 'ganada' order by x.creado_en desc limit 12) m), '[]'::jsonb),
    'ligas', (select jsonb_agg(jsonb_build_object(
        'clave', l.clave, 'nombre', l.nombre, 'juego', l.juego, 'por_defecto', l.por_defecto,
        'puntos', tb.puntos, 'puesto', tb.puesto, 'jugadores', tb.jugadores, 'exactos', tb.exactos,
        -- En cuántos grupos de esta liga estoy: quitarla no me saca de ellos.
        'grupos', (select count(*) from public.grupo_miembros gm join public.grupos g on g.id = gm.grupo_id where gm.usuario_id = (select id from yo) and g.liga_id = l.id)
      ) order by l.orden)
      from ligas l left join tabla tb on tb.temporada_id = l.temporada_id and tb.usuario_id = (select id from yo) and l.juego),
    'duelo', coalesce((select jsonb_agg(jsonb_build_array(numero, mios, suyos)) from duelo), '[]'::jsonb),
    'reconocimientos', (select count(*) from public.reconocimientos r where r.usuario_id = (select id from yo)),
    'ajustes', (select jsonb_build_object('idioma', pp.idioma, 'zona', pp.zona_horaria, 'avisos', pp.avisos, 'es_admin', pp.es_admin)
                from public.perfiles_privado pp where pp.id = (select id from yo))
  ) end;
$$;

-- ── Mis ligas ───────────────────────────────────────────────────────────────
-- Quitar una liga no borra nada: los puntos y las predicciones siguen ahí y sigo
-- en sus grupos. Lo que se apaga es verla en Home, En vivo y Pronos. Siempre
-- queda al menos una.
create or replace function public.poner_liga(p_liga text, p_juego boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_liga smallint;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select id into v_liga from public.ligas where clave = p_liga and activa;
  if v_liga is null then raise exception 'liga_no_encontrada'; end if;
  if p_juego then
    insert into public.ligas_usuario (usuario_id, liga_id) values (v_yo, v_liga) on conflict do nothing;
  else
    if (select count(*) from public.ligas_usuario lu join public.ligas l on l.id = lu.liga_id and l.activa where lu.usuario_id = v_yo and lu.liga_id <> v_liga) = 0 then
      raise exception 'ultima_liga';
    end if;
    delete from public.ligas_usuario where usuario_id = v_yo and liga_id = v_liga;
  end if;
end;
$$;

-- ── Ajustes ─────────────────────────────────────────────────────────────────
-- Solo cambia lo que llega. De `avisos` solo se aceptan las cuatro familias y
-- solo valores sí/no; la zona tiene que existir para Postgres.
create or replace function public.cambiar_ajustes(p_idioma text default null, p_zona text default null, p_avisos jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_avisos jsonb;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_idioma is not null and p_idioma not in ('es', 'en') then raise exception 'idioma_invalido'; end if;
  if p_zona is not null and not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_zona) then raise exception 'zona_invalida'; end if;
  if p_avisos is not null then
    select jsonb_object_agg(k, v) into v_avisos from jsonb_each(p_avisos) as x(k, v)
     where k in ('cierre', 'resultado', 'retos', 'grupos') and jsonb_typeof(v) = 'boolean';
  end if;
  update public.perfiles_privado set
    idioma = coalesce(p_idioma, idioma),
    zona_horaria = coalesce(p_zona, zona_horaria),
    avisos = avisos || coalesce(v_avisos, '{}'::jsonb)
  where id = v_yo;
end;
$$;

revoke execute on function public.yo_abierto, public.poner_liga, public.cambiar_ajustes from public, anon, authenticated;
grant execute on function public.yo_abierto, public.poner_liga, public.cambiar_ajustes to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('yo_abierto', 'poner_liga', 'cambiar_ajustes') order by 1;
