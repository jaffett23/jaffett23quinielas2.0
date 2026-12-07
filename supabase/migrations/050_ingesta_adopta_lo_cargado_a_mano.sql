-- 050 · La ingesta adopta lo que se cargó a mano
--
-- 7 de diciembre de 2026. Braulio pidió cargar ya la final de la Liga MX (Apertura 2026) para
-- que la gente deje su marcador, aunque API-Sports todavía no la publica. Horarios oficiales de
-- la Liga MX, publicados ese día: ida jueves 10 a las 20:00 (CDMX) en el Banorte y vuelta
-- domingo 13 a las 20:07 en el Akron.
--
-- La ingesta reconoce cada jornada y cada partido por su número en el proveedor
-- (`ids_proveedor`). Una fila cargada a mano no lo tiene, así que sin esta migración:
--   · cada pasada le pondría a la jornada un número negativo (031b), y
--   · cuando API-Sports publicara la final, la ingesta metería los dos partidos otra vez,
--     duplicados, con las predicciones repartidas.
--
-- Tres parches sobre la definición viva de `ingesta_liga` (como 036, 043, 046 y 049):
--   1. El renumerado provisional solo toca jornadas que el proveedor conoce. Una cargada a mano
--      conserva su número hasta que el proveedor la mande.
--   2. Jornada nueva del proveedor: antes de insertarla, adopta una de la misma temporada y el
--      mismo nombre que no tenga número del proveedor.
--   3. Partido nuevo del proveedor: antes de insertarlo, adopta uno de la misma liga, el mismo
--      local y el mismo visitante, a menos de 10 días y sin número del proveedor. Desde ahí
--      sigue el camino de siempre: manda la hora del proveedor (y el cotejo con ESPN la corrige
--      si hace falta), el estatus y el marcador.
--
-- Hoy no hay ninguna jornada ni ningún partido sin número del proveedor (verificado el 7 de
-- diciembre), así que los parches no cambian nada de lo que ya existe.
-- Idempotente.

do $$ begin
  if to_regprocedure('public.ingesta_liga(jsonb)') is null or to_regclass('public.ids_proveedor') is null
     or to_regprocedure('public.marcar_ventanas(smallint)') is null then
    raise exception 'Proyecto equivocado: faltan ingesta_liga, ids_proveedor o marcar_ventanas (033). Esta migración es de jaffett23-v2.';
  end if;
end $$;

do $$
declare
  d text;
  a1 constant text := $a$  update public.jornadas set numero = -numero - 1000
    where temporada_id in (select (value)::integer from jsonb_each_text(v_temporadas)) and numero > 0;$a$;
  n1 constant text := $a$  -- 050: solo las jornadas que el proveedor conoce; una cargada a mano conserva su número.
  update public.jornadas set numero = -numero - 1000
    where temporada_id in (select (value)::integer from jsonb_each_text(v_temporadas)) and numero > 0
      and exists (select 1 from public.ids_proveedor i
                  where i.entidad = 'jornada' and i.proveedor = v_prov and i.id_interno = public.jornadas.id);$a$;
  a2 constant text := $a$    if v_id is null then
      insert into public.jornadas (temporada_id, numero, nombre, tipo, cuenta_para_tabla)$a$;
  n2 constant text := $a$    -- 050: una jornada cargada a mano (misma temporada, mismo nombre, sin número del proveedor) se adopta.
    if v_id is null then
      select j.id into v_id from public.jornadas j
       where j.temporada_id = (v_temporadas->>(v_jor->>'temporada'))::integer and j.nombre = v_jor->>'nombre'
         and not exists (select 1 from public.ids_proveedor i where i.entidad = 'jornada' and i.proveedor = v_prov and i.id_interno = j.id)
       order by j.id limit 1;
      if v_id is not null then
        insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo)
          values ('jornada', v_id, v_prov, v_liga.clave || ':' || (v_jor->>'temporada') || ':' || (v_jor->>'clave'));
      end if;
    end if;
    if v_id is null then
      insert into public.jornadas (temporada_id, numero, nombre, tipo, cuenta_para_tabla)$a$;
  a3 constant text := $a$    if v_id is null then
      insert into public.partidos (jornada_id,$a$;
  n3 constant text := $a$    -- 050: un partido cargado a mano (misma liga, mismo local y visitante, a menos de 10 días,
    -- sin número del proveedor) se adopta y sigue por el camino de la actualización.
    if v_id is null then
      select p2.id into v_id from public.partidos p2
       where p2.liga_id = v_liga.id and p2.local_id = v_local and p2.visitante_id = v_visitante
         and p2.inicia_en between (v_par->>'inicia_en')::timestamptz - interval '10 days' and (v_par->>'inicia_en')::timestamptz + interval '10 days'
         and not exists (select 1 from public.ids_proveedor i where i.entidad = 'partido' and i.proveedor = v_prov and i.id_interno = p2.id)
       order by abs(extract(epoch from p2.inicia_en - (v_par->>'inicia_en')::timestamptz)) limit 1;
      if v_id is not null then
        insert into public.ids_proveedor (entidad, id_interno, proveedor, id_externo) values ('partido', v_id, v_prov, v_par->>'id');
      end if;
    end if;
    if v_id is null then
      insert into public.partidos (jornada_id,$a$;
  cuenta int;
begin
  d := pg_get_functiondef('public.ingesta_liga(jsonb)'::regprocedure);
  if position('050: ' in d) > 0 then return; end if;
  foreach cuenta in array array[
    (length(d) - length(replace(d, a1, ''))) / length(a1),
    (length(d) - length(replace(d, a2, ''))) / length(a2),
    (length(d) - length(replace(d, a3, ''))) / length(a3)] loop
    if cuenta <> 1 then
      raise exception 'No se pudo parchar ingesta_liga: un ancla no aparece exactamente una vez';
    end if;
  end loop;
  execute replace(replace(replace(d, a1, n1), a2, n2), a3, n3);
end $$;
