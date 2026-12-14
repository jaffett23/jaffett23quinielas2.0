-- 073 · Fantasy: «Más de 25» sube +3 al presupuesto, no +6.
--
-- Pedido por Braulio el 14 de diciembre de 2026 (16:38 CDMX, con captura de la J17 de LaLiga):
-- «Bajar a 3 puntos en vez de 6 cuando tienes más de 25 no se aplicó». Desde la 055 el reto valía
-- 2 puntos de reto (× 3 = +6); ahora vale 1 (+3), como los otros tres. Tope por jornada: +12.
--
--   1. config.fantasy.reto_mas25 = 1: el valor vive en una fila (encender/apagar = cambiar una fila).
--   2. fantasy_resultado (066) lee ese valor en vez del 2 fijo. Parche por ancla de UNA línea.
--   3. Las jornadas ya cerradas que cobraron 2 (hoy solo la J16 de LaLiga de una persona: +9) se
--      corrigen: su resultado guarda 1 y el libro recibe un asiento de ajuste por la diferencia
--      (el libro es inmutable: no se toca el asiento viejo). Solo si el presupuesto no queda por
--      debajo de lo que ya cuesta su plantilla vigente; si quedara, no se ajusta (se avisa).
-- Idempotente: el parche solo cambia si encuentra el ancla, y el ajuste lleva llave única.

do $$ begin
  if to_regprocedure('public.fantasy_resultado(public.fantasy_plantillas, integer)') is null
     or to_regclass('public.fantasy_presupuesto') is null
     or not exists (select 1 from public.ligas where clave = 'champions') then
    raise exception 'Proyecto equivocado o falta la 055/066. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- 1 · El valor, en config.
update public.config set valor = valor || '{"reto_mas25": 1}'::jsonb
where clave = 'fantasy' and (valor->>'reto_mas25') is distinct from '1';

-- 2 · fantasy_resultado lee el valor.
do $$
declare
  d text := pg_get_functiondef('public.fantasy_resultado(public.fantasy_plantillas, integer)'::regprocedure);
  ancla text := 'v_mas25 := case when v_puntos > coalesce(v_umbral, 25) then 2 else 0 end;';
  nueva text := 'v_mas25 := case when v_puntos > coalesce(v_umbral, 25) then coalesce(public.fantasy_regla(''reto_mas25''), 1) else 0 end;';
begin
  if position(ancla in d) > 0 then
    execute replace(d, ancla, nueva);
  elsif position(nueva in d) = 0 then
    raise exception 'No encontré el ancla de «Más de 25» en fantasy_resultado: revisar a mano.';
  end if;
end $$;
revoke execute on function public.fantasy_resultado(public.fantasy_plantillas, integer) from public, anon, authenticated;

-- 3 · Lo ya cobrado con 2.
do $$
declare
  r record; v_dif integer; v_costo numeric; v_queda integer;
begin
  for r in
    select fj.usuario_id, fj.jornada_id, fj.temporada_id, (fj.retos->>'mas_de_25')::int as viejo
    from public.fantasy_jornadas fj
    where fj.cerrada and (fj.retos->>'mas_de_25')::int > 1
  loop
    v_dif := (r.viejo - 1) * public.fantasy_regla('por_punto');
    -- Lo que cuesta su plantilla más reciente de esa temporada.
    select coalesce(sum(pr.precio), 0) into v_costo
    from public.fantasy_plantillas fp
    cross join lateral unnest(fp.titulares || fp.banca) u(id)
    join public.fantasy_precios pr on pr.jugador_id = u.id and pr.temporada_id = fp.temporada_id
    where fp.usuario_id = r.usuario_id and fp.temporada_id = r.temporada_id
      and fp.jornada_id = (select max(x.jornada_id) from public.fantasy_plantillas x
                           where x.usuario_id = r.usuario_id and x.temporada_id = r.temporada_id);
    v_queda := public.fantasy_presupuesto_de(r.usuario_id, r.temporada_id) - v_dif;

    update public.fantasy_jornadas
    set retos = retos || jsonb_build_object('mas_de_25', 1, 'total', (retos->>'total')::int - (r.viejo - 1))
    where usuario_id = r.usuario_id and jornada_id = r.jornada_id;

    if v_queda >= v_costo then
      insert into public.fantasy_presupuesto (usuario_id, temporada_id, monto, motivo, referencia)
      values (r.usuario_id, r.temporada_id, -v_dif, 'ajuste_admin', 'mas25_vale_uno:jornada:' || r.jornada_id)
      on conflict do nothing;
    else
      raise notice 'Sin ajuste del libro para % en la jornada %: su plantilla cuesta % y quedaría en %.',
        r.usuario_id, r.jornada_id, v_costo, v_queda;
    end if;
  end loop;
end $$;
