-- 022 · Yo, segunda entrega: Blobatar con accesorios, tienda y cuenta
-- Decidido por Braulio el 30 de noviembre de 2026 (docs/etapa-4/16-yo.html):
--   · Precios: común 60, raro 250, épico 500 Chispas. La corona no se compra: se
--     gana con tres jornadas seguidas ganadas a Pronos en una liga.
--   · El usuario se cambia una vez cada 30 días; el país no se cambia desde la app.
--   · Borrar la cuenta tiene 14 días de gracia: se puede cancelar hasta entonces.
-- Y dos correcciones a lo que ya había:
--   · La 021 guardó los avisos en una columna nueva (`perfiles_privado.avisos`)
--     cuando la 002 ya tenía `preferencias_avisos`. Dos sitios para la misma
--     preferencia es una segunda regla escondida: aquí se quita la columna y los
--     cuatro interruptores escriben en la tabla (retos → rival_ia, grupos → social).
--   · `editar_perfil` (002) dejaba cambiar el usuario cuantas veces se quisiera.
--     Nadie la llamaba; se borra, y el cambio pasa por `cambiar_usuario`.

do $$ begin
  if to_regprocedure('public.yo_abierto()') is null then
    raise exception 'Proyecto equivocado: falta yo_abierto (021). Esta migración es de jaffett23-v2.';
  end if;
end $$;

drop function if exists public.editar_perfil(text, text, text, text);
alter table public.perfiles_privado drop column if exists avisos;
alter table public.perfiles_privado add column if not exists usuario_cambiado_en timestamptz;
alter table public.perfiles_privado add column if not exists borrado_solicitado_en timestamptz;
insert into public.preferencias_avisos (usuario_id) select id from public.perfiles on conflict do nothing;

-- ── El ADN del Blobatar ─────────────────────────────────────────────────────
-- Un número por persona que no cambia nunca, aunque cambie de usuario. Es el
-- mismo FNV-1a que la app usaba como respaldo (`semillaDe` en ui/Blobatar.tsx):
-- nadie cambia de cara al guardarlo.
create or replace function public.semilla_de(p text)
returns bigint language plpgsql immutable set search_path = '' as $$
declare h bigint := 2166136261;
begin
  for i in 1..length(p) loop
    h := ((h # ascii(substr(p, i, 1))::bigint) * 16777619) % 4294967296;
  end loop;
  return h;
end;
$$;

insert into public.blobatares (usuario_id, semilla)
select id, public.semilla_de(usuario::text) from public.perfiles on conflict (usuario_id) do nothing;

create or replace function public.blobatar_al_nacer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.blobatares (usuario_id, semilla) values (new.id, public.semilla_de(new.usuario::text)) on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists blobatar_al_nacer on public.perfiles;
create trigger blobatar_al_nacer after insert on public.perfiles for each row execute function public.blobatar_al_nacer();

-- ── El catálogo ─────────────────────────────────────────────────────────────
insert into public.articulos (clave, tipo, rareza, precio, obtencion) values
  ('gorra', 'gorra', 'comun', 60, 'tienda'),
  ('lentes', 'lentes', 'comun', 60, 'tienda'),
  ('marco', 'marco', 'raro', 250, 'tienda'),
  ('efecto', 'efecto', 'epico', 500, 'tienda'),
  ('corona', 'corona', 'legendario', null, 'racha')
on conflict (clave) do nothing;

-- La tienda: cada accesorio, si lo tengo y si lo llevo puesto.
create or replace function public.tienda_abierta()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'chispas', coalesce((select s.ganadas from public.monedas_saldo s where s.usuario_id = (select auth.uid())), 0),
    'articulos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'clave', a.clave, 'tipo', a.tipo, 'rareza', a.rareza, 'precio', a.precio, 'obtencion', a.obtencion,
        'tengo', i.articulo_id is not null,
        'puesto', coalesce((select b.equipados->'puestos' ? a.clave from public.blobatares b where b.usuario_id = (select auth.uid())), false))
        order by a.obtencion desc, a.precio nulls last, a.id)
      from public.articulos a
      left join public.inventario i on i.articulo_id = a.id and i.usuario_id = (select auth.uid())
      where a.activo and a.tipo <> 'vida'), '[]'::jsonb));
$$;

-- Ponerse o quitarse algo que ya es mío. En la cabeza va una sola cosa: la
-- corona quita la gorra y al revés.
create or replace function public.equipar(p_clave text, p_puesto boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_tipo text; v_puestos jsonb;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  select a.tipo into v_tipo from public.articulos a join public.inventario i on i.articulo_id = a.id and i.usuario_id = v_yo where a.clave = p_clave;
  if v_tipo is null then raise exception 'no_lo_tienes'; end if;
  select coalesce(b.equipados->'puestos', '[]'::jsonb) into v_puestos from public.blobatares b where b.usuario_id = v_yo for update;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into v_puestos
  from jsonb_array_elements_text(coalesce(v_puestos, '[]'::jsonb)) x
  where x <> p_clave
    and not (p_puesto and v_tipo in ('corona', 'gorra') and x in (select a.clave from public.articulos a where a.tipo in ('corona', 'gorra')));
  if p_puesto then v_puestos := v_puestos || to_jsonb(p_clave); end if;
  update public.blobatares set equipados = jsonb_build_object('puestos', v_puestos) where usuario_id = v_yo;
end;
$$;

-- La corona: tres jornadas seguidas ganadas a Pronos en una liga, de las que
-- jugaron los dos. Se llama después de resolver los retos; entregarla dos veces
-- es imposible (la llave del inventario).
create or replace function public.otorgar_coronas()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; v_ia uuid := public.pronos_id();
begin
  with duelo as (
    select mio.usuario_id, j.temporada_id, mio.puntos > suyo.puntos as gane,
           row_number() over (partition by mio.usuario_id, j.temporada_id order by j.numero desc) as n
    from public.puntajes_jornada mio
    join public.jornadas j on j.id = mio.jornada_id and j.cuenta_para_tabla
    join public.temporadas t on t.id = j.temporada_id and t.vigente
    join public.puntajes_jornada suyo on suyo.jornada_id = j.id and suyo.usuario_id = v_ia
    where mio.usuario_id <> v_ia and public.jornada_cerrada(j.id)
  )
  insert into public.inventario (usuario_id, articulo_id)
  select distinct d.usuario_id, (select id from public.articulos where clave = 'corona')
  from duelo d where d.n <= 3
  group by d.usuario_id, d.temporada_id having count(*) = 3 and bool_and(d.gane)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ── La cuenta ───────────────────────────────────────────────────────────────

-- Cambiar de usuario: una vez cada 30 días. El Blobatar no cambia: su ADN ya está guardado.
create or replace function public.cambiar_usuario(p_usuario text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_ultimo timestamptz;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_usuario is null or p_usuario !~ '^[a-zA-Z0-9_]{3,20}$' then raise exception 'usuario_invalido'; end if;
  if lower(p_usuario) ~ '^(pronos|jaffett|admin|soporte|ayuda)' then raise exception 'usuario_reservado'; end if;
  select usuario_cambiado_en into v_ultimo from public.perfiles_privado where id = v_yo for update;
  if v_ultimo is not null and v_ultimo > now() - interval '30 days' then raise exception 'muy_pronto'; end if;
  if exists (select 1 from public.perfiles where id = v_yo and usuario::text = p_usuario) then raise exception 'es_el_mismo'; end if;
  begin
    update public.perfiles set usuario = p_usuario where id = v_yo;
  exception when unique_violation then raise exception 'usuario_ocupado';
  end;
  update public.perfiles_privado set usuario_cambiado_en = now() where id = v_yo;
end;
$$;

create or replace function public.solicitar_borrado()
returns timestamptz language sql security definer set search_path = '' as $$
  update public.perfiles_privado set borrado_solicitado_en = coalesce(borrado_solicitado_en, now())
  where id = (select auth.uid()) returning borrado_solicitado_en + interval '14 days';
$$;

create or replace function public.cancelar_borrado()
returns void language sql security definer set search_path = '' as $$
  update public.perfiles_privado set borrado_solicitado_en = null where id = (select auth.uid());
$$;

-- Todo lo que la base guarda de mí, para llevármelo.
create or replace function public.mis_datos()
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select (select auth.uid()) as id)
  select jsonb_build_object(
    'generado_en', now(),
    'perfil', (select to_jsonb(p) from public.perfiles p where p.id = (select id from yo)),
    'privado', (select to_jsonb(p) - 'es_admin' from public.perfiles_privado p where p.id = (select id from yo)),
    'avisos', (select to_jsonb(p) - 'usuario_id' from public.preferencias_avisos p where p.usuario_id = (select id from yo)),
    'ligas', (select jsonb_agg(l.nombre) from public.ligas_usuario lu join public.ligas l on l.id = lu.liga_id where lu.usuario_id = (select id from yo)),
    'predicciones', (select jsonb_agg(jsonb_build_object('partido', el.nombre_corto || ' - ' || ev.nombre_corto, 'fecha', pa.inicia_en, 'local', pr.local, 'visitante', pr.visitante,
                                                         'llenado_en', pr.creado_en, 'puntos', pp.total) order by pa.inicia_en)
                     from public.predicciones pr join public.partidos pa on pa.id = pr.partido_id
                     join public.equipos el on el.id = pa.local_id join public.equipos ev on ev.id = pa.visitante_id
                     left join public.puntajes_partido pp on pp.partido_id = pr.partido_id and pp.usuario_id = pr.usuario_id
                     where pr.usuario_id = (select id from yo)),
    'ultimo_en_pie', (select jsonb_agg(jsonb_build_object('equipo', eq.nombre_corto, 'jornada', j.nombre, 'resultado', e.resultado, 'anulada', e.anulada, 'elegido_en', e.creado_en) order by e.creado_en)
                      from public.uep_elecciones e join public.equipos eq on eq.id = e.equipo_id join public.jornadas j on j.id = e.jornada_id
                      where e.usuario_id = (select id from yo)),
    'grupos', (select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'unido_en', m.unido_en, 'administro', g.admin_id = m.usuario_id) order by m.unido_en)
               from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id where m.usuario_id = (select id from yo)),
    'chispas', (select jsonb_agg(jsonb_build_object('monto', m.monto, 'motivo', m.motivo, 'origen', m.origen, 'fecha', m.creado_en) order by m.creado_en)
                from public.monedas_libro m where m.usuario_id = (select id from yo)),
    'accesorios', (select jsonb_agg(jsonb_build_object('accesorio', a.clave, 'obtenido_en', i.obtenido_en) order by i.obtenido_en)
                   from public.inventario i join public.articulos a on a.id = i.articulo_id where i.usuario_id = (select id from yo)),
    'blobatar', (select to_jsonb(b) - 'usuario_id' from public.blobatares b where b.usuario_id = (select id from yo)),
    'reportes_que_hice', (select jsonb_agg(jsonb_build_object('motivo', r.motivo, 'detalle', r.detalle, 'fecha', r.creado_en)) from public.reportes r where r.reportante_id = (select id from yo))
  );
$$;

-- Las cuentas cuyo plazo de 14 días ya venció. Antes de devolverlas se deja en
-- orden lo que el borrado rompería: un grupo que administran pasa a su miembro
-- más antiguo, y si no queda nadie, se borra. Lo demás cae en cascada con la
-- cuenta. La tarea programada borra después al usuario de Auth.
create or replace function public.cuentas_por_borrar()
returns setof uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; g record; v_siguiente uuid;
begin
  for v in select pp.id from public.perfiles_privado pp join public.perfiles p on p.id = pp.id
           where pp.borrado_solicitado_en < now() - interval '14 days' and not p.es_ia and not pp.es_admin
  loop
    for g in select id from public.grupos where admin_id = v loop
      select usuario_id into v_siguiente from public.grupo_miembros where grupo_id = g.id and usuario_id <> v order by unido_en limit 1;
      if v_siguiente is null then delete from public.grupos where id = g.id;
      else update public.grupos set admin_id = v_siguiente where id = g.id; end if;
    end loop;
    return next v;
  end loop;
end;
$$;

-- ── La pestaña, con lo nuevo ────────────────────────────────────────────────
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
    'equipados', coalesce((select b.equipados->'puestos' from public.blobatares b where b.usuario_id = (select id from yo)), '[]'::jsonb),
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
    'ajustes', (select jsonb_build_object('idioma', pp.idioma, 'zona', pp.zona_horaria, 'es_admin', pp.es_admin,
                  'avisos', (select jsonb_build_object('cierre', pa.cierre, 'resultado', pa.resultado, 'retos', pa.rival_ia, 'grupos', pa.social)
                             from public.preferencias_avisos pa where pa.usuario_id = pp.id))
                from public.perfiles_privado pp where pp.id = (select id from yo)),
    'cuenta', (select jsonb_build_object(
                  -- Desde cuándo se puede volver a cambiar el usuario: 30 días después del último cambio.
                  'usuario_desde', pp.usuario_cambiado_en + interval '30 days',
                  'borrado_el', pp.borrado_solicitado_en + interval '14 days')
               from public.perfiles_privado pp where pp.id = (select id from yo))
  ) end;
$$;


-- Los avisos van a `preferencias_avisos`; lo demás, como en la 021.
create or replace function public.cambiar_ajustes(p_idioma text default null, p_zona text default null, p_avisos jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid());
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if p_idioma is not null and p_idioma not in ('es', 'en') then raise exception 'idioma_invalido'; end if;
  if p_zona is not null and not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_zona) then raise exception 'zona_invalida'; end if;
  update public.perfiles_privado set idioma = coalesce(p_idioma, idioma), zona_horaria = coalesce(p_zona, zona_horaria) where id = v_yo;
  if p_avisos is not null then
    insert into public.preferencias_avisos (usuario_id) values (v_yo) on conflict do nothing;
    update public.preferencias_avisos set
      cierre = case when jsonb_typeof(p_avisos->'cierre') = 'boolean' then (p_avisos->>'cierre')::boolean else cierre end,
      resultado = case when jsonb_typeof(p_avisos->'resultado') = 'boolean' then (p_avisos->>'resultado')::boolean else resultado end,
      rival_ia = case when jsonb_typeof(p_avisos->'retos') = 'boolean' then (p_avisos->>'retos')::boolean else rival_ia end,
      social = case when jsonb_typeof(p_avisos->'grupos') = 'boolean' then (p_avisos->>'grupos')::boolean else social end
    where usuario_id = v_yo;
  end if;
end;
$$;

revoke execute on function public.semilla_de, public.blobatar_al_nacer, public.tienda_abierta, public.equipar, public.otorgar_coronas, public.cambiar_usuario,
  public.solicitar_borrado, public.cancelar_borrado, public.mis_datos, public.cuentas_por_borrar, public.yo_abierto, public.cambiar_ajustes from public, anon, authenticated;
grant execute on function public.tienda_abierta, public.equipar, public.cambiar_usuario, public.solicitar_borrado, public.cancelar_borrado, public.mis_datos,
  public.yo_abierto, public.cambiar_ajustes to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('tienda_abierta', 'equipar', 'otorgar_coronas', 'cambiar_usuario', 'solicitar_borrado', 'cancelar_borrado', 'mis_datos', 'cuentas_por_borrar', 'yo_abierto', 'cambiar_ajustes', 'editar_perfil')
order by 1;
