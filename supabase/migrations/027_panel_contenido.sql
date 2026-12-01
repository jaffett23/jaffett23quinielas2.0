-- 027 · Panel de administración, entrega 3: contenido y moneda
-- Decidido por Braulio el 1 de diciembre de 2026 (docs/etapa-4/26-panel-contenido.html):
--   · Variante A: Chispas, Tienda, Retos y Noticias, cada una su sección.
--   · Un ajuste a mano es un asiento nuevo: ±1,000 como mucho, y el saldo nunca
--     queda por debajo de cero.
--   · Un precio nuevo solo vale para las compras nuevas.
--   · Noticias: se ocultan por nota y por palabra; las fuentes viven en una tabla.
--   · Regalar una pieza de logro se puede, con motivo; el inventario dice quién.
--   · Señal de abuso: más de 3 veces la mediana de lo ganado en 7 días. Se ve en
--     Chispas y en la franja de Salud; solo señala.
-- Todo pasa por `admin_ok()` (rol y segundo factor) y deja su renglón en `auditoria`.

do $$ begin
  if to_regprocedure('public.admin_salud()') is null or to_regprocedure('public.otorgar_logros()') is null or to_regclass('public.monedas_libro') is null then
    raise exception 'Proyecto equivocado: faltan admin_salud (026), otorgar_logros (025) o monedas_libro (004). Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- Una cuenta por su id o por su usuario: el panel escribe lo segundo, los enlaces llevan lo primero.
create or replace function public.admin_cuenta_id(p text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  if p ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then select id into v from public.perfiles where id = p::uuid;
  else select id into v from public.perfiles where lower(usuario) = lower(trim(coalesce(p, ''))); end if;
  if v is null then raise exception 'cuenta_no_encontrada'; end if;
  return v;
end;
$$;

-- ── Chispas ─────────────────────────────────────────────────────────────────

-- Quién ganó más de 3 veces la mediana en 7 días. La mediana es de las cuentas que
-- cobraron algo; no cuentan los ajustes a mano ni Pronos. Con una o dos cuentas no
-- puede saltar: nadie supera tres veces una mediana que se incluye a sí misma.
create or replace function public.senales_chispas()
returns table (usuario_id uuid, usuario text, ganado integer, mediana numeric, veces numeric, desde timestamptz)
language sql stable security definer set search_path = '' as $$
  with ganado as (
    select l.usuario_id, sum(l.monto)::int as ganado, min(l.creado_en) as desde
    from public.monedas_libro l join public.perfiles p on p.id = l.usuario_id and not p.es_ia
    where l.monto > 0 and l.origen = 'ganada' and l.motivo <> 'ajuste_admin' and l.creado_en > now() - interval '7 days'
    group by l.usuario_id
  ), m as (select percentile_cont(0.5) within group (order by g.ganado) as mediana from ganado g)
  select g.usuario_id, p.usuario, g.ganado, round(m.mediana::numeric, 1), round(g.ganado / m.mediana::numeric, 1), g.desde
  from ganado g cross join m join public.perfiles p on p.id = g.usuario_id
  where m.mediana > 0 and g.ganado > 3 * m.mediana
  order by g.ganado desc;
$$;

create or replace function public.admin_chispas()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return jsonb_build_object(
    'ahora', now(),
    'totales', (select jsonb_build_object(
        'emitidas_7', coalesce(sum(monto) filter (where monto > 0 and creado_en > now() - interval '7 days'), 0),
        'gastadas_7', coalesce(-sum(monto) filter (where monto < 0 and creado_en > now() - interval '7 days'), 0),
        'emitidas_30', coalesce(sum(monto) filter (where monto > 0 and creado_en > now() - interval '30 days'), 0),
        'gastadas_30', coalesce(-sum(monto) filter (where monto < 0 and creado_en > now() - interval '30 days'), 0),
        'ajustes_30', coalesce(sum(abs(monto)) filter (where motivo = 'ajuste_admin' and creado_en > now() - interval '30 days'), 0))
      from public.monedas_libro where origen = 'ganada'),
    'circulacion', (select jsonb_build_object('chispas', coalesce(sum(s.ganadas), 0), 'cuentas', count(*) filter (where s.ganadas > 0))
      from public.monedas_saldo s join public.perfiles p on p.id = s.usuario_id and not p.es_ia),
    -- Los últimos 14 días, en hora de México.
    'dias', (select jsonb_agg(jsonb_build_object('dia', d.dia,
        'emitidas', coalesce((select sum(l.monto) from public.monedas_libro l where l.monto > 0 and l.origen = 'ganada' and (l.creado_en at time zone 'America/Mexico_City')::date = d.dia), 0),
        'gastadas', coalesce((select -sum(l.monto) from public.monedas_libro l where l.monto < 0 and l.origen = 'ganada' and (l.creado_en at time zone 'America/Mexico_City')::date = d.dia), 0)) order by d.dia)
      from (select generate_series((now() at time zone 'America/Mexico_City')::date - 13, (now() at time zone 'America/Mexico_City')::date, interval '1 day')::date as dia) d),
    'por_motivo', coalesce((select jsonb_agg(jsonb_build_object('motivo', x.motivo, 'chispas', x.chispas, 'asientos', x.asientos) order by abs(x.chispas) desc)
      from (select case when motivo like 'compra_articulo%' then 'compra_articulo' else motivo end as motivo, sum(monto)::int as chispas, count(*)::int as asientos
            from public.monedas_libro where creado_en > now() - interval '30 days' group by 1) x), '[]'::jsonb),
    'senales', coalesce((select jsonb_agg(to_jsonb(s)) from public.senales_chispas() s), '[]'::jsonb),
    'saldos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'usuario', p.usuario, 'chispas', s.ganadas) order by s.ganadas desc)
      from (select * from public.monedas_saldo where ganadas > 0 order by ganadas desc limit 10) s join public.perfiles p on p.id = s.usuario_id), '[]'::jsonb),
    'recientes', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'cuenta', l.usuario_id, 'usuario', p.usuario, 'monto', l.monto, 'motivo', l.motivo, 'referencia', l.referencia, 'fecha', l.creado_en) order by l.creado_en desc, l.id desc)
      from (select * from public.monedas_libro order by creado_en desc, id desc limit 60) l join public.perfiles p on p.id = l.usuario_id), '[]'::jsonb));
end;
$$;

-- El libro de una cuenta, con el porqué de cada asiento: qué reto, qué pieza, qué ajuste y quién lo hizo.
create or replace function public.admin_libro(p_cuenta text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  perform public.admin_ok();
  v := public.admin_cuenta_id(p_cuenta);
  return (select jsonb_build_object('id', p.id, 'usuario', p.usuario, 'es_ia', p.es_ia,
      'chispas', coalesce(s.ganadas, 0), 'coin', coalesce(s.compradas, 0),
      'ganado_7', coalesce((select sum(monto) from public.monedas_libro where usuario_id = v and monto > 0 and motivo <> 'ajuste_admin' and creado_en > now() - interval '7 days'), 0),
      'senal', (select to_jsonb(x) from public.senales_chispas() x where x.usuario_id = v),
      'movimientos', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'monto', l.monto, 'origen', l.origen, 'motivo', l.motivo, 'fecha', l.creado_en,
          'detalle', case
            when l.motivo = 'reto' then (select r.tipo || coalesce(' · ' || j.nombre, ' · semana del ' || to_char(r.semana, 'DD/MM')) from public.retos r left join public.jornadas j on j.id = r.jornada_id where r.id::text = l.referencia)
            when l.motivo like 'compra_articulo%' then (select a.clave from public.articulos a where a.id::text = l.referencia)
            when l.motivo = 'ajuste_admin' then (select coalesce(pa.usuario, '—') || ': ' || coalesce(au.detalle->>'motivo', '') from public.auditoria au left join public.perfiles pa on pa.id = au.actor_id where 'aud:' || au.id = l.referencia)
            else l.referencia end) order by l.creado_en desc, l.id desc)
        from (select * from public.monedas_libro where usuario_id = v order by creado_en desc, id desc limit 200) l), '[]'::jsonb))
    from public.perfiles p left join public.monedas_saldo s on s.usuario_id = p.id where p.id = v);
end;
$$;

-- Abonar o descontar a mano. El renglón de auditoría va primero: su id es la
-- referencia del asiento, así el libro y la auditoría se encuentran.
create or replace function public.admin_ajustar_chispas(p_cuenta uuid, p_monto integer, p_motivo text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_saldo integer; v_aud bigint;
begin
  if p_monto is null or p_monto = 0 or abs(p_monto) > 1000 then raise exception 'monto_invalido'; end if;
  if not exists (select 1 from public.perfiles where id = p_cuenta) then raise exception 'cuenta_no_encontrada'; end if;
  if exists (select 1 from public.perfiles where id = p_cuenta and es_ia) then raise exception 'es_ia'; end if;
  insert into public.monedas_saldo (usuario_id) values (p_cuenta) on conflict do nothing;
  select ganadas into v_saldo from public.monedas_saldo where usuario_id = p_cuenta for update;
  if v_saldo + p_monto < 0 then raise exception 'saldo_insuficiente'; end if;
  insert into public.auditoria (actor_id, accion, detalle)
  values (v_yo, 'chispas_ajustadas', jsonb_build_object('usuario', p_cuenta, 'monto', p_monto, 'antes', v_saldo, 'motivo', v_motivo))
  returning id into v_aud;
  perform public.monedas_asentar(p_cuenta, p_monto, 'ajuste_admin', 'aud:' || v_aud);
  return v_saldo + p_monto;
end;
$$;

-- ── Tienda ──────────────────────────────────────────────────────────────────

alter table public.inventario add column if not exists regalada_por uuid references public.perfiles on delete set null;

-- La vida extra de Último en pie: solo con Coin, que no se vende en fase 1. Apagada.
insert into public.articulos (clave, tipo, rareza, precio, obtencion, activo) values ('vida_extra', 'vida', 'raro', 300, 'tienda', false)
on conflict (clave) do nothing;

create or replace function public.admin_catalogo()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'clave', a.clave, 'tipo', a.tipo, 'ranura', a.ranura, 'rareza', a.rareza, 'precio', a.precio,
      'obtencion', a.obtencion, 'activo', a.activo,
      'tienen', (select count(*) from public.inventario i where i.articulo_id = a.id),
      'regaladas', (select count(*) from public.inventario i where i.articulo_id = a.id and i.regalada_por is not null),
      'puestos', (select count(*) from public.blobatares b where b.equipados->'puestos' ? a.clave),
      'compras_30', (select count(distinct l.usuario_id) from public.monedas_libro l where l.motivo like 'compra_articulo%' and l.referencia = a.id::text and l.creado_en > now() - interval '30 days'))
    order by a.tipo = 'vida', array_position(array['cabeza', 'cara', 'cuello', 'mano', 'marco', 'efecto', 'fondo'], a.ranura),
             array_position(array['comun', 'raro', 'epico', 'legendario'], a.rareza), a.clave)
    from public.articulos a), '[]'::jsonb);
end;
$$;

create or replace function public.admin_articulo(p_articulo integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return (select jsonb_build_object('id', a.id, 'clave', a.clave, 'tipo', a.tipo, 'ranura', a.ranura, 'rareza', a.rareza, 'precio', a.precio, 'obtencion', a.obtencion, 'activo', a.activo,
      'quienes', coalesce((select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'desde', i.obtenido_en, 'regalada_por', pr.usuario,
            'puesta', coalesce(b.equipados->'puestos' ? a.clave, false),
            'comprada', exists (select 1 from public.monedas_libro l where l.usuario_id = i.usuario_id and l.motivo like 'compra_articulo%' and l.referencia = a.id::text))
          order by i.obtenido_en desc)
        from (select * from public.inventario where articulo_id = a.id order by obtenido_en desc limit 40) i
        join public.perfiles p on p.id = i.usuario_id left join public.perfiles pr on pr.id = i.regalada_por
        left join public.blobatares b on b.usuario_id = i.usuario_id), '[]'::jsonb),
      'historial', coalesce((select jsonb_agg(jsonb_build_object('accion', au.accion, 'fecha', au.creado_en, 'por', pa.usuario, 'motivo', au.detalle->>'motivo',
            'usuario', (select usuario from public.perfiles where id::text = au.detalle->>'usuario'),
            'precio_antes', au.detalle->'precio_antes', 'precio', au.detalle->'precio') order by au.creado_en desc)
        from (select * from public.auditoria where detalle->>'articulo' = a.clave order by creado_en desc limit 20) au left join public.perfiles pa on pa.id = au.actor_id), '[]'::jsonb))
    from public.articulos a where a.id = p_articulo);
end;
$$;

-- Precio y encendido. El precio solo existe para lo que se compra; lo que ya se
-- compró no cambia (el libro guarda lo que cada quien pagó).
create or replace function public.admin_articulo_cambiar(p_articulo integer, p_motivo text, p_precio integer default null, p_activo boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); a public.articulos%rowtype;
begin
  select * into a from public.articulos where id = p_articulo for update;
  if not found then raise exception 'articulo_no_encontrado'; end if;
  if p_precio is not null and a.obtencion <> 'tienda' then raise exception 'sin_precio'; end if;
  if p_precio is not null and (p_precio < 1 or p_precio > 5000) then raise exception 'precio_invalido'; end if;
  if p_activo and a.tipo = 'vida' then raise exception 'vida_sin_coin'; end if;
  if coalesce(p_precio, a.precio) is not distinct from a.precio and coalesce(p_activo, a.activo) = a.activo then raise exception 'sin_cambio'; end if;
  update public.articulos set precio = coalesce(p_precio, precio), activo = coalesce(p_activo, activo) where id = p_articulo;
  perform public.admin_anotar(v_yo, 'articulo_cambiado', v_motivo, jsonb_build_object('articulo', a.clave,
    'precio_antes', a.precio, 'precio', coalesce(p_precio, a.precio), 'activo_antes', a.activo, 'activo', coalesce(p_activo, a.activo)));
end;
$$;

create or replace function public.admin_regalar_pieza(p_cuenta text, p_articulo integer, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v uuid := public.admin_cuenta_id(p_cuenta); a public.articulos%rowtype;
begin
  select * into a from public.articulos where id = p_articulo;
  if not found then raise exception 'articulo_no_encontrado'; end if;
  if a.tipo = 'vida' then raise exception 'vida_sin_coin'; end if;
  insert into public.inventario (usuario_id, articulo_id, regalada_por) values (v, p_articulo, v_yo) on conflict do nothing;
  if not found then raise exception 'ya_la_tiene'; end if;
  perform public.admin_anotar(v_yo, 'pieza_regalada', v_motivo, jsonb_build_object('usuario', v, 'articulo', a.clave));
end;
$$;

-- Quitar es para lo que se dio por error. Lo comprado no se quita: costó Chispas.
create or replace function public.admin_quitar_pieza(p_cuenta text, p_articulo integer, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v uuid := public.admin_cuenta_id(p_cuenta); a public.articulos%rowtype;
begin
  select * into a from public.articulos where id = p_articulo;
  if not found then raise exception 'articulo_no_encontrado'; end if;
  if not exists (select 1 from public.inventario where usuario_id = v and articulo_id = p_articulo) then raise exception 'no_la_tiene'; end if;
  if exists (select 1 from public.monedas_libro where usuario_id = v and motivo like 'compra_articulo%' and referencia = p_articulo::text) then raise exception 'pieza_comprada'; end if;
  delete from public.inventario where usuario_id = v and articulo_id = p_articulo;
  update public.blobatares b set equipados = jsonb_build_object('puestos', coalesce((select jsonb_agg(x) from jsonb_array_elements(b.equipados->'puestos') x where x <> to_jsonb(a.clave)), '[]'::jsonb))
  where b.usuario_id = v and b.equipados->'puestos' ? a.clave;
  perform public.admin_anotar(v_yo, 'pieza_quitada', v_motivo, jsonb_build_object('usuario', v, 'articulo', a.clave));
end;
$$;

-- ── Retos ───────────────────────────────────────────────────────────────────

create or replace function public.admin_retos()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return coalesce((select jsonb_agg(jsonb_build_object('tipo', t.tipo, 'ambito', t.ambito, 'monedas', t.monedas, 'activo', t.activo,
      'cobrados_7', (select count(*) from public.retos_usuario ru join public.retos r on r.id = ru.reto_id where r.tipo = t.tipo and ru.logrado and ru.resuelto_en > now() - interval '7 days'),
      'cobrados_30', (select count(*) from public.retos_usuario ru join public.retos r on r.id = ru.reto_id where r.tipo = t.tipo and ru.logrado and ru.resuelto_en > now() - interval '30 days'),
      'perdidos_30', (select count(*) from public.retos_usuario ru join public.retos r on r.id = ru.reto_id where r.tipo = t.tipo and not ru.logrado and ru.resuelto_en > now() - interval '30 days'),
      'chispas_7', coalesce((select sum(l.monto) from public.monedas_libro l join public.retos r on r.id::text = l.referencia where l.motivo = 'reto' and r.tipo = t.tipo and l.creado_en > now() - interval '7 days'), 0),
      'chispas_30', coalesce((select sum(l.monto) from public.monedas_libro l join public.retos r on r.id::text = l.referencia where l.motivo = 'reto' and r.tipo = t.tipo and l.creado_en > now() - interval '30 days'), 0),
      -- Los retos ya creados conservan su monto: cuántos siguen abiertos con uno distinto.
      'abiertos_otro_monto', (select count(*) from public.retos r where r.tipo = t.tipo and r.monedas <> t.monedas
                               and not exists (select 1 from public.retos_usuario ru where ru.reto_id = r.id)),
      'historial', coalesce((select jsonb_agg(jsonb_build_object('fecha', au.creado_en, 'por', pa.usuario, 'motivo', au.detalle->>'motivo', 'antes', au.detalle->'monedas_antes', 'monedas', au.detalle->'monedas', 'activo', au.detalle->'activo') order by au.creado_en desc)
        from (select * from public.auditoria where accion = 'reto_cambiado' and detalle->>'tipo' = t.tipo order by creado_en desc limit 5) au left join public.perfiles pa on pa.id = au.actor_id), '[]'::jsonb))
    order by t.orden) from public.retos_tipos t), '[]'::jsonb);
end;
$$;

create or replace function public.admin_reto_cambiar(p_tipo text, p_motivo text, p_monedas integer default null, p_activo boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); t public.retos_tipos%rowtype;
begin
  select * into t from public.retos_tipos where tipo = p_tipo for update;
  if not found then raise exception 'reto_no_encontrado'; end if;
  if p_monedas is not null and (p_monedas < 0 or p_monedas > 1000) then raise exception 'monto_invalido'; end if;
  if coalesce(p_monedas, t.monedas) = t.monedas and coalesce(p_activo, t.activo) = t.activo then raise exception 'sin_cambio'; end if;
  update public.retos_tipos set monedas = coalesce(p_monedas, monedas), activo = coalesce(p_activo, activo) where tipo = p_tipo;
  perform public.admin_anotar(v_yo, 'reto_cambiado', v_motivo, jsonb_build_object('tipo', p_tipo,
    'monedas_antes', t.monedas, 'monedas', coalesce(p_monedas, t.monedas), 'activo_antes', t.activo, 'activo', coalesce(p_activo, t.activo)));
end;
$$;

-- ── Noticias ────────────────────────────────────────────────────────────────

alter table public.noticias add column if not exists oculta_en timestamptz;
alter table public.noticias add column if not exists oculta_por uuid references public.perfiles on delete set null;

-- Las fuentes, fuera del código. La ingesta lee las encendidas; si esta tabla no
-- contesta, usa la lista que trae escrita (packages/ingesta/src/noticias.ts).
create table if not exists public.noticias_fuentes (
  id smallint generated always as identity primary key,
  liga_id smallint not null references public.ligas,
  fuente text not null check (char_length(fuente) between 2 and 40),
  url text not null unique check (url ~ '^https://'),
  activa boolean not null default true,
  creada_en timestamptz not null default now()
);
alter table public.noticias_fuentes enable row level security;
insert into public.noticias_fuentes (liga_id, fuente, url)
select l.id, x.fuente, x.url
from (values ('nfl', 'Marca', 'https://www.marca.com/mx/rss/nfl.xml'),
             ('liga-mx', 'Marca', 'https://www.marca.com/mx/rss/futbol/liga-mx.xml'),
             ('premier', 'Marca', 'https://www.marca.com/mx/rss/futbol/premier-league.xml'),
             ('laliga', 'AS', 'https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/primera/'),
             ('champions', 'AS', 'https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/champions/')) as x(liga, fuente, url)
join public.ligas l on l.clave = x.liga
on conflict (url) do nothing;

-- Las palabras que sacan una nota. Se suman al filtro de apuestas del código, y
-- valen también para lo que ya estaba guardado: la nota se queda y deja de verse.
create table if not exists public.noticias_bloqueos (
  palabra text primary key check (char_length(palabra) between 3 and 40 and palabra = lower(palabra)),
  creada_en timestamptz not null default now(),
  por uuid references public.perfiles on delete set null
);
alter table public.noticias_bloqueos enable row level security;

create or replace function public.noticia_bloqueo(p_titular text, p_url text)
returns text language sql stable security definer set search_path = '' as $$
  select b.palabra from public.noticias_bloqueos b
  where position(b.palabra in lower(coalesce(p_titular, '') || ' ' || coalesce(p_url, ''))) > 0
  order by char_length(b.palabra) desc limit 1;
$$;

-- Lo de la 019, con las palabras bloqueadas fuera. Una nota oculta conserva su
-- fila: como se guarda por enlace, la siguiente pasada no la vuelve a meter.
create or replace function public.guardar_noticias(p jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.noticias (liga_id, titular, resumen, fuente, url, imagen_url, credito, publicada_en)
  select l.id, left(x.titular, 300), left(x.resumen, 600), x.fuente, x.url, x.imagen, left(x.credito, 120), x.publicada
  from jsonb_to_recordset(p) as x(liga text, titular text, resumen text, fuente text, url text, imagen text, credito text, publicada timestamptz)
  join public.ligas l on l.clave = x.liga
  where x.url ~ '^https://' and char_length(x.titular) > 0 and (x.imagen is null or x.imagen ~ '^https://')
    and public.noticia_bloqueo(x.titular, x.url) is null
  on conflict (url) do update set titular = excluded.titular, imagen_url = excluded.imagen_url, credito = excluded.credito;
  get diagnostics n = row_count;
  delete from public.noticias where publicada_en < now() - interval '21 days';
  return n;
end;
$$;

create or replace function public.noticias_mias(p_liga text default null, p_limite integer default 40)
returns table (id bigint, liga_clave text, liga text, titular text, fuente text, url text, imagen_url text, credito text, publicada_en timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.id, l.clave, l.nombre, n.titular, n.fuente, n.url, n.imagen_url, n.credito, n.publicada_en
  from public.noticias n join public.ligas l on l.id = n.liga_id and l.activa
  where exists (select 1 from public.ligas_usuario lu where lu.liga_id = n.liga_id and lu.usuario_id = (select auth.uid()))
    and (p_liga is null or l.clave = p_liga)
    and n.oculta_en is null and public.noticia_bloqueo(n.titular, n.url) is null
  order by n.publicada_en desc
  limit least(greatest(coalesce(p_limite, 40), 1), 80);
$$;

-- Solo la ingesta (llave secreta).
create or replace function public.noticias_fuentes_activas()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('liga', l.clave, 'fuente', f.fuente, 'url', f.url) order by l.orden, f.id), '[]'::jsonb)
  from public.noticias_fuentes f join public.ligas l on l.id = f.liga_id and l.activa where f.activa;
$$;

create or replace function public.admin_noticias(p_liga text default null, p_vista text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return jsonb_build_object(
    'ligas', (select jsonb_agg(jsonb_build_object('clave', l.clave, 'nombre', l.nombre,
        'en_24h', (select count(*) from public.noticias n where n.liga_id = l.id and n.guardada_en > now() - interval '24 hours'),
        'fuentes', (select count(*) from public.noticias_fuentes f where f.liga_id = l.id and f.activa)) order by l.orden)
      from public.ligas l where l.activa),
    'noticias', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'liga', n.liga_clave, 'liga_nombre', n.liga_nombre, 'titular', n.titular, 'fuente', n.fuente, 'url', n.url,
        'imagen_url', n.imagen_url, 'credito', n.credito, 'publicada_en', n.publicada_en, 'oculta_en', n.oculta_en, 'oculta_por', po.usuario, 'bloqueada_por', n.bloqueo)
        order by n.publicada_en desc)
      from (select y.*, k.clave as liga_clave, k.nombre as liga_nombre
            from (select z.*, public.noticia_bloqueo(z.titular, z.url) as bloqueo from public.noticias z) y
            join public.ligas k on k.id = y.liga_id
            where (p_liga is null or k.clave = p_liga)
              and case coalesce(p_vista, 'visibles') when 'ocultas' then y.oculta_en is not null or y.bloqueo is not null else y.oculta_en is null and y.bloqueo is null end
            order by y.publicada_en desc limit 80) n
      left join public.perfiles po on po.id = n.oculta_por), '[]'::jsonb),
    'fuentes', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'liga', l.clave, 'liga_nombre', l.nombre, 'fuente', f.fuente, 'url', f.url, 'activa', f.activa,
        'ultima', (select max(n.guardada_en) from public.noticias n where n.liga_id = f.liga_id and n.fuente = f.fuente),
        'en_7d', (select count(*) from public.noticias n where n.liga_id = f.liga_id and n.fuente = f.fuente and n.guardada_en > now() - interval '7 days')) order by l.orden, f.id)
      from public.noticias_fuentes f join public.ligas l on l.id = f.liga_id), '[]'::jsonb),
    'bloqueos', coalesce((select jsonb_agg(jsonb_build_object('palabra', b.palabra, 'creada_en', b.creada_en, 'por', p.usuario,
        'notas', (select count(*) from public.noticias n where position(b.palabra in lower(n.titular || ' ' || n.url)) > 0)) order by b.palabra)
      from public.noticias_bloqueos b left join public.perfiles p on p.id = b.por), '[]'::jsonb));
end;
$$;

create or replace function public.admin_noticia_ocultar(p_noticia bigint, p_ocultar boolean, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_titular text;
begin
  update public.noticias set oculta_en = case when p_ocultar then now() end, oculta_por = case when p_ocultar then v_yo end
  where id = p_noticia and (oculta_en is null) = p_ocultar
  returning titular into v_titular;
  if v_titular is null then
    if not exists (select 1 from public.noticias where id = p_noticia) then raise exception 'noticia_no_encontrada'; end if;
    raise exception 'sin_cambio';
  end if;
  perform public.admin_anotar(v_yo, case when p_ocultar then 'noticia_oculta' else 'noticia_mostrada' end, v_motivo, jsonb_build_object('noticia', p_noticia, 'titular', v_titular));
end;
$$;

-- Agregar o quitar una palabra. Devuelve cuántas notas guardadas la llevan.
create or replace function public.admin_bloqueo(p_palabra text, p_agregar boolean, p_motivo text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v text := lower(trim(coalesce(p_palabra, '')));
begin
  if char_length(v) < 3 or char_length(v) > 40 then raise exception 'palabra_invalida'; end if;
  if p_agregar then
    insert into public.noticias_bloqueos (palabra, por) values (v, v_yo) on conflict do nothing;
  else
    delete from public.noticias_bloqueos where palabra = v;
  end if;
  if not found then raise exception 'sin_cambio'; end if;
  perform public.admin_anotar(v_yo, case when p_agregar then 'palabra_bloqueada' else 'palabra_desbloqueada' end, v_motivo, jsonb_build_object('palabra', v));
  return (select count(*) from public.noticias n where position(v in lower(n.titular || ' ' || n.url)) > 0);
end;
$$;

-- Agregar una fuente (sin id) o cambiar su nombre y dirección. Que la dirección se
-- lea bien lo comprueba el servidor del panel ANTES de llamar aquí.
create or replace function public.admin_fuente_guardar(p_fuente smallint, p_liga text, p_nombre text, p_url text, p_motivo text)
returns smallint language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_liga smallint; v_id smallint; v_antes text;
begin
  if coalesce(p_url, '') !~ '^https://' then raise exception 'url_invalida'; end if;
  if char_length(trim(coalesce(p_nombre, ''))) not between 2 and 40 then raise exception 'nombre_invalido'; end if;
  if exists (select 1 from public.noticias_fuentes where url = p_url and id is distinct from p_fuente) then raise exception 'fuente_repetida'; end if;
  if p_fuente is null then
    select id into v_liga from public.ligas where clave = p_liga;
    if v_liga is null then raise exception 'liga_no_encontrada'; end if;
    insert into public.noticias_fuentes (liga_id, fuente, url) values (v_liga, trim(p_nombre), p_url) returning id into v_id;
  else
    select url into v_antes from public.noticias_fuentes where id = p_fuente;
    update public.noticias_fuentes set fuente = trim(p_nombre), url = p_url where id = p_fuente returning id into v_id;
    if v_id is null then raise exception 'fuente_no_encontrada'; end if;
  end if;
  perform public.admin_anotar(v_yo, case when p_fuente is null then 'fuente_agregada' else 'fuente_cambiada' end, v_motivo,
    jsonb_build_object('fuente', trim(p_nombre), 'url', p_url, 'url_antes', v_antes, 'liga', p_liga));
  return v_id;
end;
$$;

create or replace function public.admin_fuente_activa(p_fuente smallint, p_activa boolean, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := public.admin_ok(); v_motivo text := public.admin_motivo(p_motivo); v_nombre text; v_url text;
begin
  update public.noticias_fuentes set activa = p_activa where id = p_fuente and activa <> p_activa returning fuente, url into v_nombre, v_url;
  if v_nombre is null then
    if not exists (select 1 from public.noticias_fuentes where id = p_fuente) then raise exception 'fuente_no_encontrada'; end if;
    raise exception 'sin_cambio';
  end if;
  perform public.admin_anotar(v_yo, case when p_activa then 'fuente_encendida' else 'fuente_apagada' end, v_motivo, jsonb_build_object('fuente', v_nombre, 'url', v_url));
end;
$$;

-- ── Grupos públicos nuevos ──────────────────────────────────────────────────
-- La lista de la 024, con un filtro: los públicos creados en 7 días.
drop function if exists public.admin_grupos(text);
create or replace function public.admin_grupos(p_buscar text default null, p_filtro text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_ok();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', g.id, 'nombre', g.nombre, 'liga', l.nombre, 'modalidad', g.modalidad, 'publico', g.publico,
      'archivado', g.archivado_en is not null, 'creado_en', g.creado_en, 'administra', pa.usuario,
      'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
      'expulsiones', (select count(*) from public.grupo_expulsiones x where x.grupo_id = g.id)) order by g.creado_en desc)
    from (select * from public.grupos y
          where (p_buscar is null or trim(p_buscar) = '' or y.nombre ilike '%' || trim(p_buscar) || '%' or y.codigo = upper(trim(p_buscar)))
            and (p_filtro is distinct from 'publicos_nuevos' or (y.publico and y.archivado_en is null and y.creado_en > now() - interval '7 days'))
          order by y.creado_en desc limit 100) g
    join public.ligas l on l.id = g.liga_id left join public.perfiles pa on pa.id = g.admin_id), '[]'::jsonb);
end;
$$;

-- ── La franja de Salud ──────────────────────────────────────────────────────
create or replace function public.incidencias()
returns table (clave text, tipo text, titulo text, detalle text, liga text, partido_id bigint, desde timestamptz, correo boolean)
language sql stable security definer set search_path = '' as $$
  with ligas as (select l.id, l.clave, l.nombre from public.ligas l where l.activa),
  -- Una liga con partidos en juego y sin corrida buena en 30 minutos.
  sin_ingesta as (
    select 'sin_ingesta:' || l.clave as clave, 'sin_ingesta' as tipo, l.nombre || ' sin ingesta buena en 30 min' as titulo,
           coalesce('Última corrida buena: ' || to_char((select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null) at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), 'Nunca ha corrido bien') as detalle,
           l.clave as liga, null::bigint as partido_id,
           coalesce((select max(c.empezo_en) from public.ingesta_corridas c where c.liga_id = l.id and c.error is null), now()) as desde, true as correo
    from ligas l
    where exists (select 1 from public.partidos p where p.liga_id = l.id and (p.estatus = 'en_curso' or (p.estatus = 'programado' and p.inicia_en between now() - interval '3 hours' and now())))
      and not exists (select 1 from public.ingesta_corridas c where c.liga_id = l.id and c.error is null and c.empezo_en > now() - interval '30 minutes')
  ),
  -- Las tres últimas corridas de una liga fallaron.
  error_repetido as (
    select 'error:' || l.clave, 'error_repetido', l.nombre || ': las últimas 3 corridas fallaron', left(u.error, 300), l.clave, null::bigint, u.primera, false
    from ligas l
    join lateral (select min(x.empezo_en) as primera, (array_agg(x.error order by x.empezo_en desc))[1] as error, bool_and(x.error is not null) as todas, count(*) as n
                  from (select * from public.ingesta_corridas c where c.liga_id = l.id order by c.empezo_en desc limit 3) x) u on u.n = 3 and u.todas
  ),
  -- El cupo de hoy arriba del 85 %.
  cupo as (
    select 'cupo:' || c.api, 'cupo', 'Cupo de ' || case c.api when 'futbol' then 'futbol' else 'NFL' end || ' al ' || round(100.0 * c.usadas / nullif(c.limite, 0)) || ' %',
           c.usadas || ' de ' || c.limite || ' consultas hoy', null::text, null::bigint, c.actualizado_en, true
    from public.consumo_api c where c.dia = (now() at time zone 'utc')::date and c.limite > 0 and c.usadas >= 0.85 * c.limite
  ),
  -- Un partido que empezó hace más de 4 horas y sigue en juego.
  atorado as (
    select 'atorado:' || p.id, 'atorado', el.nombre_corto || ' – ' || ev.nombre_corto || ' sigue en juego', 'Empezó hace ' || floor(extract(epoch from now() - p.inicia_en) / 3600) || ' h', l.clave, p.id, p.inicia_en, false
    from public.partidos p join ligas l on l.id = p.liga_id
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    where p.estatus = 'en_curso' and p.inicia_en < now() - interval '4 hours'
  ),
  -- Un partido a más de 10 días del resto de su jornada: un aplazado sin fijar.
  lejano as (
    select 'lejano:' || p.id, 'lejano', el.nombre_corto || ' – ' || ev.nombre_corto || ' lejos de su jornada', j.nombre || ': ' || abs(extract(day from p.inicia_en - m.mediana))::int || ' días del resto', l.clave, p.id, p.inicia_en, false
    from public.partidos p join ligas l on l.id = p.liga_id join public.jornadas j on j.id = p.jornada_id
    join public.temporadas t on t.id = j.temporada_id and t.vigente
    join public.equipos el on el.id = p.local_id join public.equipos ev on ev.id = p.visitante_id
    join lateral (select percentile_disc(0.5) within group (order by x.inicia_en) as mediana from public.partidos x where x.jornada_id = p.jornada_id and x.estatus <> 'cancelado') m on true
    where not p.jornada_fijada and p.estatus <> 'cancelado' and abs(extract(epoch from p.inicia_en - m.mediana)) > 10 * 86400
      and p.inicia_en > now() - interval '30 days'
  ),
  -- Pronos sin línea en un partido que empieza en 6 horas.
  sin_linea as (
    select 'sin_linea:' || x.partido_id, 'sin_linea', 'Pronos sin línea: ' || x.local || ' – ' || x.visitante, 'Empieza ' || to_char(x.inicia_en at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), null::text, x.partido_id, x.inicia_en, false
    from public.pronos_pendientes(6) x where x.mercado is null
  ),
  -- Una cuenta que en 7 días ganó más de 3 veces la mediana (027). Solo señala.
  abuso as (
    select 'abuso:' || s.usuario_id, 'abuso', s.usuario || ' ganó ' || s.ganado || ' Chispas en 7 días',
           s.veces || ' veces la mediana (' || s.mediana || ')', null::text, null::bigint, s.desde, false
    from public.senales_chispas() s
  )
  select * from sin_ingesta union all select * from error_repetido union all select * from cupo
  union all select * from atorado union all select * from lejano union all select * from sin_linea union all select * from abuso;
$$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke execute on function public.admin_cuenta_id, public.senales_chispas, public.admin_chispas, public.admin_libro, public.admin_ajustar_chispas,
  public.admin_catalogo, public.admin_articulo, public.admin_articulo_cambiar, public.admin_regalar_pieza, public.admin_quitar_pieza,
  public.admin_retos, public.admin_reto_cambiar, public.noticia_bloqueo, public.guardar_noticias, public.noticias_mias, public.noticias_fuentes_activas,
  public.admin_noticias, public.admin_noticia_ocultar, public.admin_bloqueo, public.admin_fuente_guardar, public.admin_fuente_activa,
  public.admin_grupos, public.incidencias from public, anon, authenticated;
grant execute on function public.admin_chispas, public.admin_libro, public.admin_ajustar_chispas, public.admin_catalogo, public.admin_articulo,
  public.admin_articulo_cambiar, public.admin_regalar_pieza, public.admin_quitar_pieza, public.admin_retos, public.admin_reto_cambiar,
  public.admin_noticias, public.admin_noticia_ocultar, public.admin_bloqueo, public.admin_fuente_guardar, public.admin_fuente_activa,
  public.admin_grupos, public.noticias_mias to authenticated;

select p.proname as funcion, has_function_privilege('authenticated', p.oid, 'execute') as autenticado, has_function_privilege('anon', p.oid, 'execute') as anonimo,
  (select count(*) from public.noticias_fuentes) as fuentes, (select count(*) from public.articulos where clave = 'vida_extra' and not activo) as vida_apagada
from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('admin_chispas', 'admin_libro', 'admin_ajustar_chispas', 'admin_catalogo', 'admin_articulo', 'admin_articulo_cambiar', 'admin_regalar_pieza',
                    'admin_quitar_pieza', 'admin_retos', 'admin_reto_cambiar', 'admin_noticias', 'admin_noticia_ocultar', 'admin_bloqueo', 'admin_fuente_guardar',
                    'admin_fuente_activa', 'admin_grupos', 'noticias_mias', 'noticias_fuentes_activas', 'senales_chispas', 'incidencias', 'admin_cuenta_id')
order by 1;
