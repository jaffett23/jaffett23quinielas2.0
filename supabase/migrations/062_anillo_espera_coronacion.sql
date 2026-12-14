-- 062 · El anillo de campeón espera a la coronación.
--
-- Pedido por Braulio el 14 de diciembre de 2026 («ser reconocido como ganador de una temporada
-- debería ser uno de los pilares fundamentales de la aplicación»). Lo que pasaba, medido ese día:
--   · El Apertura 2026 de la Liga MX terminó el 14 dic (02:07 UTC) y el Clausura 2027 ya es la
--     temporada vigente. La regla del anillo (025, `otorgar_logros`) se dispara con
--     `not t.vigente and t.termina < current_date`: a partir del 15 dic 00:00 UTC, en la siguiente
--     corrida de Pronos.
--   · La regla corona al primero de CADA país, sin mínimo: además de Benhamin26 (MX, 123 puntos)
--     le daría el anillo a una cuenta de revisión de tiendas (país ZZ, 4 puntos) y a quien jugó
--     solo en Perú (2 puntos) o en Colombia (1 punto). Lo ganado no se quita (llave del inventario).
--   · Y lo entrega en silencio: nadie, ni el campeón, se entera.
--
-- Qué hace: la regla del anillo pasa a depender de un interruptor, `anillo_automatico`, que nace
-- APAGADO. Todos los demás logros siguen igual. Cuando exista la coronación (artefacto 62,
-- docs/etapa-6/62-campeones.html), el anillo lo entregará ella, con sus reglas de elegibilidad.
-- Encenderlo de nuevo es cambiar la fila, no publicar nada.
--
-- Idempotente: si el ancla ya fue reemplazada, no hace nada.

do $$
begin
  if to_regprocedure('public.otorgar_logros()') is null or to_regprocedure('public.funcion_activa(text)') is null
     or to_regclass('public.funciones_activas') is null or to_regclass('public.uep_estado') is null then
    raise exception 'Proyecto equivocado: faltan otorgar_logros, funcion_activa o funciones_activas. Esta migración es de jaffett23-v2.';
  end if;
end $$;

insert into public.funciones_activas (clave, pais_codigo, activa) values ('anillo_automatico', null, false)
on conflict (clave, pais_codigo) do nothing;

do $$
declare d text; ancla text := ') x where x.puesto = 1;';
begin
  d := pg_get_functiondef('public.otorgar_logros()'::regprocedure);
  if position('anillo_automatico' in d) = 0 then
    if (length(d) - length(replace(d, ancla, ''))) / length(ancla) <> 1 then
      raise exception 'otorgar_logros: el ancla del anillo no aparece exactamente una vez';
    end if;
    d := replace(d, ancla, ') x where x.puesto = 1 and public.funcion_activa(''anillo_automatico'');');
    execute d;
  end if;
end $$;

revoke execute on function public.otorgar_logros() from public, anon, authenticated;

-- Comprobación: debe decir «apagado» y «sí».
select (select case when activa then 'encendido' else 'apagado' end from public.funciones_activas where clave = 'anillo_automatico' and pais_codigo is null) as anillo_automatico,
       case when position('anillo_automatico' in pg_get_functiondef('public.otorgar_logros()'::regprocedure)) > 0 then 'sí' else 'no' end as parchada;
