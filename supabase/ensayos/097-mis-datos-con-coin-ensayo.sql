-- Ensayo de la 097: corre todo, truena con «ENSAYO n de n bien» y no deja nada.
begin;
do $$ begin perform set_config('ensayo.antes', (select string_agg(k, ',' order by k) from jsonb_object_keys(public.mis_datos()) k), true); end $$;
-- 097 · «Descargar mis datos» incluye Coin
-- ---------------------------------------------------------------------------
-- Pedido por Braulio el 28 de diciembre de 2026 (punto 5 de Coin). El aviso de privacidad dice que el archivo trae
-- todo lo que se guarda de ti, y desde Coin se guardan tus compras y tu libro. docs/etapa-6/45-coin-legal.md §4.
--
--   `mis_datos()` reescrita (sobre la que corre en producción, igual a la de 029): se agrega `coin`, con el saldo, lo
--   pendiente por reembolsos, las compras tal como las confirmó la tienda y los movimientos. Solo sale si la
--   cuenta tiene o tuvo Coin: a los demás, el archivo les llega igual que antes.
--
-- Idempotente.

do $$ begin
  if to_regclass('public.coin_libro') is null or to_regclass('public.compras_tienda') is null
     or to_regprocedure('public.mis_datos()') is null then
    raise exception 'Proyecto equivocado: faltan coin_libro, compras_tienda o mis_datos. Esta migración es de jaffett23-v2.';
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.mis_datos()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'amigos', (select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'estatus', a.estatus, 'la_pedi_yo', a.solicitante_id = (select id from yo), 'fecha', a.creado_en))
      from public.amistades a join public.perfiles p on p.id = case when a.solicitante_id = (select id from yo) then a.receptor_id else a.solicitante_id end
      where (select id from yo) in (a.solicitante_id, a.receptor_id)),
    'bloqueos', (select jsonb_agg(jsonb_build_object('usuario', p.usuario, 'desde', b.creado_en)) from public.bloqueos b join public.perfiles p on p.id = b.bloqueado_id where b.bloqueador_id = (select id from yo)),
    'reportes_que_hice', (select jsonb_agg(jsonb_build_object('motivo', r.motivo, 'detalle', r.detalle, 'fecha', r.creado_en)) from public.reportes r where r.reportante_id = (select id from yo))
  ) || coalesce((select jsonb_build_object('coin', jsonb_build_object(
      'saldo', coalesce((select s.saldo from public.coin_saldo s where s.usuario_id = (select id from yo)), 0),
      'pendiente_por_reembolsos', coalesce((select s.deuda from public.coin_saldo s where s.usuario_id = (select id from yo)), 0),
      'compras', coalesce((select jsonb_agg(jsonb_build_object('tienda', c.tienda, 'transaccion', c.transaccion, 'paquete', c.producto, 'coin', c.coin,
                                                               'fecha', c.comprada_en, 'precio', c.precio_micros / 1000000.0, 'moneda', c.moneda_pago, 'pais', c.pais,
                                                               'de_prueba', c.entorno = 'pruebas', 'estado', c.estado, 'reembolsada_en', c.reembolsada_en) order by c.comprada_en, c.id)
                           from public.compras_tienda c where c.usuario_id = (select id from yo)), '[]'::jsonb),
      'movimientos', coalesce((select jsonb_agg(jsonb_build_object('monto', l.monto, 'motivo', l.motivo, 'fecha', l.creado_en) order by l.creado_en, l.id)
                               from public.coin_libro l where l.usuario_id = (select id from yo)), '[]'::jsonb)))
    where exists (select 1 from public.compras_tienda c where c.usuario_id = (select id from yo))
       or exists (select 1 from public.coin_libro l where l.usuario_id = (select id from yo))), '{}'::jsonb);
$function$;
revoke all on function public.mis_datos() from public, anon;
grant execute on function public.mis_datos() to authenticated;

-- Todo debe salir true.
select
  position('compras_tienda' in pg_get_functiondef('public.mis_datos()'::regprocedure)) > 0 as incluye_coin,
  position('reportes_que_hice' in pg_get_functiondef('public.mis_datos()'::regprocedure)) > 0 as conserva_lo_de_antes,
  has_function_privilege('authenticated', 'public.mis_datos()', 'execute') as la_app_la_llama,
  not has_function_privilege('anon', 'public.mis_datos()', 'execute') as sin_sesion_no_ejecuta;

do $$
declare v uuid[]; r jsonb := '{}'; a jsonb; b jsonb; v_err text;
begin
  select array_agg(id) into v from (select p.id from public.perfiles p where not p.es_ia
    and not exists (select 1 from public.coin_libro l where l.usuario_id = p.id)
    and not exists (select 1 from public.compras_tienda c where c.usuario_id = p.id) order by p.creado_en limit 2) x;
  if coalesce(cardinality(v), 0) < 2 then raise exception 'ENSAYO sin gente: hacen falta dos cuentas sin Coin'; end if;
  perform public.coin_acreditar(v[1], 'apple', 'ensayo-097', 'coin_20', now(), 'pruebas', 179000000, 'MXN', 'MEX');
  perform public.coin_asentar(v[1], -5, 'corazon', 'corazon:0:097');

  perform set_config('request.jwt.claim.sub', v[1]::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v[1], 'role', 'authenticated')::text, true);
  a := public.mis_datos();
  r := r || jsonb_build_object('01_saldo', (a -> 'coin' ->> 'saldo')::int = 15);
  r := r || jsonb_build_object('02_la_compra_completa', a -> 'coin' -> 'compras' -> 0 @> '{"tienda": "apple", "transaccion": "ensayo-097", "paquete": "coin_20", "coin": 20, "moneda": "MXN", "pais": "MEX", "de_prueba": true, "estado": "acreditada"}');
  r := r || jsonb_build_object('03_precio_en_pesos', (a -> 'coin' -> 'compras' -> 0 ->> 'precio')::numeric = 179);
  r := r || jsonb_build_object('04_dos_movimientos', jsonb_array_length(a -> 'coin' -> 'movimientos') = 2);
  r := r || jsonb_build_object('05_lo_de_antes_sigue', (select string_agg(k, ',' order by k) from jsonb_object_keys(a - 'coin') k) = current_setting('ensayo.antes'));
  r := r || jsonb_build_object('06_su_perfil', a -> 'perfil' ->> 'id' = v[1]::text);

  perform set_config('request.jwt.claim.sub', v[2]::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v[2], 'role', 'authenticated')::text, true);
  b := public.mis_datos();
  r := r || jsonb_build_object('07_sin_coin_no_sale', not b ? 'coin');
  r := r || jsonb_build_object('08_no_ve_lo_ajeno', b::text not like '%ensayo-097%');
  set local role anon;
  begin perform public.mis_datos(); v_err := 'paso'; exception when others then v_err := sqlstate; end;
  reset role;
  r := r || jsonb_build_object('09_sin_sesion_no_ejecuta', v_err = '42501');

  raise exception 'ENSAYO % de % bien · fallan: %', (select count(*) from jsonb_each(r) where value = 'true'), (select count(*) from jsonb_each(r)),
    coalesce((select string_agg(key, ', ') from jsonb_each(r) where value is distinct from 'true'), 'ninguna');
end $$;
rollback;
