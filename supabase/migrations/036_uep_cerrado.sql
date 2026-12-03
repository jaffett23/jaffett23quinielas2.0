-- 036 · Último en pie, cerrado para todos hasta que arranque para todos a la vez
-- Decidido por Braulio el 3 de diciembre de 2026: se bloquea hasta que todos lo puedan jugar al
-- mismo tiempo. El interruptor es una fila de `funciones_activas` (clave 'ultimo_en_pie', sin
-- país): con activa = false nadie elige, nadie crea un grupo de Último en pie y no sale el
-- recordatorio de elegir. Para abrirlo:
--   update public.funciones_activas set activa = true where clave = 'ultimo_en_pie' and pais_codigo is null;
-- La app lee la misma fila (sin sesión) y enseña «Pronto».
-- Lo que ya estaba elegido en las pruebas se queda como está.

do $$ begin
  if to_regclass('public.funciones_activas') is null or to_regprocedure('public.elegir_ultimo_en_pie(bigint, integer)') is null then
    raise exception 'Proyecto equivocado: faltan funciones_activas o elegir_ultimo_en_pie. Esta migración es de jaffett23-v2.';
  end if;
end $$;

insert into public.funciones_activas (clave, pais_codigo, activa) values ('ultimo_en_pie', null, false)
on conflict (clave, pais_codigo) do nothing;

-- Sin fila, encendida: una función nueva no se apaga por olvido.
create or replace function public.funcion_activa(p_clave text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select f.activa from public.funciones_activas f where f.clave = p_clave and f.pais_codigo is null), true);
$$;
grant execute on function public.funcion_activa(text) to anon, authenticated;

-- Los tres sitios, parchados sobre su definición viva (cada uno comprueba que el parche entró).
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.elegir_ultimo_en_pie(bigint, integer)'::regprocedure);
  if position('uep_cerrado' in d) = 0 then
    n := replace(d, $x$if v_yo is null then raise exception 'sin_sesion'; end if;$x$,
                    $x$if v_yo is null then raise exception 'sin_sesion'; end if;
  if not public.funcion_activa('ultimo_en_pie') then raise exception 'uep_cerrado'; end if;$x$);
    if n = d then raise exception 'No se pudo parchar elegir_ultimo_en_pie'; end if;
    execute n;
  end if;

  d := pg_get_functiondef('public.crear_grupo(text, text, public.modalidad, boolean, integer)'::regprocedure);
  if position('uep_cerrado' in d) = 0 then
    n := replace(d, $x$  if p_modalidad = 'ultimo_en_pie' then$x$,
                    $x$  if p_modalidad = 'ultimo_en_pie' and not public.funcion_activa('ultimo_en_pie') then raise exception 'uep_cerrado'; end if;
  if p_modalidad = 'ultimo_en_pie' then$x$);
    if n = d then raise exception 'No se pudo parchar crear_grupo'; end if;
    execute n;
  end if;

  d := pg_get_functiondef('public.avisos_generar()'::regprocedure);
  if position('funcion_activa(''ultimo_en_pie'')' in d) = 0 then
    n := replace(d, $x$where exists (select 1 from public.uep_ediciones ed where ed.temporada_id = t.id and j.numero between ed.primera and ed.ultima)$x$,
                    $x$where public.funcion_activa('ultimo_en_pie')
      and exists (select 1 from public.uep_ediciones ed where ed.temporada_id = t.id and j.numero between ed.primera and ed.ultima)$x$);
    if n = d then raise exception 'No se pudo parchar avisos_generar'; end if;
    execute n;
  end if;
end $$;

select (select activa from public.funciones_activas where clave = 'ultimo_en_pie' and pais_codigo is null) as uep_abierto,
       public.funcion_activa('ultimo_en_pie') as segun_la_base,
       position('uep_cerrado' in pg_get_functiondef('public.elegir_ultimo_en_pie(bigint, integer)'::regprocedure)) > 0 as elegir,
       position('uep_cerrado' in pg_get_functiondef('public.crear_grupo(text, text, public.modalidad, boolean, integer)'::regprocedure)) > 0 as crear,
       position('funcion_activa(''ultimo_en_pie'')' in pg_get_functiondef('public.avisos_generar()'::regprocedure)) > 0 as avisos;
