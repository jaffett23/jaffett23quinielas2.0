-- Ensayo de la 087: se corre entera (dos pasadas) y termina en un error a propósito, que lo deshace todo.
begin;
-- 087 · Último en pie: quien entra con la edición empezada es espectador, sin excepción
-- Pedido por Braulio el 22 de diciembre de 2026: «todas las ligas se jugaron incompletas y todos
-- deberíamos ser espectadores en todas las ligas». Deja sin efecto el arranque en cero de la 043
-- (4 dic 2026): oficial es solo quien elige en la PRIMERA jornada de la edición, como dicen las reglas.
--   · `uep_ediciones.arranca` vuelve a null donde no era la primera jornada.
--   · Quien ya jugaba conserva vidas, elecciones y diferencia: solo cambia de lista.
--   · Pronos deja de esperar a la jornada de arranque (045): entra a la edición en curso, también de
--     espectador. Por eso no jugaba la Premier: arrancó en la J14, antes de que él supiera elegir.
--   · Sin oficiales en tu país, «N de M en pie» cuenta a los espectadores (si no, diría «0 de 0»).
--   · El panel cuenta a todos los que juegan, no solo a los oficiales.
-- Los grupos no cambian: tienen su propia jornada de arranque. Idempotente.

do $$ begin
  if to_regclass('public.uep_ediciones') is null or to_regprocedure('public.uep_elegir_por(uuid, bigint, integer)') is null
     or to_regprocedure('public.pronos_uep_pendientes(integer)') is null then
    raise exception 'Proyecto equivocado: faltan uep_ediciones, uep_elegir_por o pronos_uep_pendientes. Esta migración es de jaffett23-v2.';
  end if;
end $$;

update public.uep_ediciones set arranca = null where arranca is distinct from primera and arranca is not null;

update public.uep_estado s set oficial = false
from public.uep_ediciones ed
where ed.id = s.edicion_id and s.oficial
  and (select min(j.numero) from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
       where e.usuario_id = s.usuario_id and e.edicion_id = s.edicion_id) > ed.primera;

-- ¿Alguien de ese país compite como oficial en la edición?
create or replace function public.uep_hay_oficiales(p_edicion integer, p_pais text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id
                 where e.edicion_id = p_edicion and e.oficial and pf.pais_codigo = p_pais);
$$;
revoke all on function public.uep_hay_oficiales(integer, text) from public, anon, authenticated;

do $$
declare
  x record; d text;
begin
  for x in select * from (values
    -- función, lo que hay, lo que queda
    ('public.uep_liga(text)', 'e.edicion_id = v_edicion.id and e.oficial and',
      'e.edicion_id = v_edicion.id and (e.oficial or not public.uep_hay_oficiales(e.edicion_id, pf.pais_codigo)) and'),
    ('public.uep_liga(text)', 'from tabla t where t.usuario_id = v_yo)', 'from tabla t where t.usuario_id = v_yo and v_estado.oficial)'),
    ('public.resumen_home()', 'where e.oficial and e.edicion_id in',
      'where (e.oficial or not public.uep_hay_oficiales(e.edicion_id, pf.pais_codigo)) and e.edicion_id in'),
    ('public.resumen_home()', 'u.edicion_id = m.edicion_id and u.usuario_id = (select id from yo))',
      'u.edicion_id = m.edicion_id and u.usuario_id = (select id from yo) and ue.oficial)'),
    ('public.pronos_uep_pendientes(integer)', '(not c.tiene_estado and c.numero = c.arranque)', '(not c.tiene_estado)'),
    ('public.pronos_uep_pendientes(integer)', '-- …o entra justo en la jornada de arranque, como oficial…', '-- …o entra: oficial en la primera jornada, espectador después (087)…'),
    ('public.tablero_datos()', 'where e.oficial group by e.usuario_id', 'group by e.usuario_id'),
    ('public.admin_lista_cuentas(text, text, integer, text)', 'and t.vigente where e.oficial)', 'and t.vigente)')
  ) as v(funcion, antes, despues) loop
    d := pg_get_functiondef(x.funcion::regprocedure);
    if position(x.antes in d) > 0 then
      execute replace(d, x.antes, x.despues);
    elsif position(x.despues in d) = 0 then
      raise exception '087: no se encontró el ancla «%» en %', x.antes, x.funcion;
    end if;
  end loop;
end $$;

-- segunda pasada: idempotente
-- 087 · Último en pie: quien entra con la edición empezada es espectador, sin excepción
-- Pedido por Braulio el 22 de diciembre de 2026: «todas las ligas se jugaron incompletas y todos
-- deberíamos ser espectadores en todas las ligas». Deja sin efecto el arranque en cero de la 043
-- (4 dic 2026): oficial es solo quien elige en la PRIMERA jornada de la edición, como dicen las reglas.
--   · `uep_ediciones.arranca` vuelve a null donde no era la primera jornada.
--   · Quien ya jugaba conserva vidas, elecciones y diferencia: solo cambia de lista.
--   · Pronos deja de esperar a la jornada de arranque (045): entra a la edición en curso, también de
--     espectador. Por eso no jugaba la Premier: arrancó en la J14, antes de que él supiera elegir.
--   · Sin oficiales en tu país, «N de M en pie» cuenta a los espectadores (si no, diría «0 de 0»).
--   · El panel cuenta a todos los que juegan, no solo a los oficiales.
-- Los grupos no cambian: tienen su propia jornada de arranque. Idempotente.

do $$ begin
  if to_regclass('public.uep_ediciones') is null or to_regprocedure('public.uep_elegir_por(uuid, bigint, integer)') is null
     or to_regprocedure('public.pronos_uep_pendientes(integer)') is null then
    raise exception 'Proyecto equivocado: faltan uep_ediciones, uep_elegir_por o pronos_uep_pendientes. Esta migración es de jaffett23-v2.';
  end if;
end $$;

update public.uep_ediciones set arranca = null where arranca is distinct from primera and arranca is not null;

update public.uep_estado s set oficial = false
from public.uep_ediciones ed
where ed.id = s.edicion_id and s.oficial
  and (select min(j.numero) from public.uep_elecciones e join public.jornadas j on j.id = e.jornada_id
       where e.usuario_id = s.usuario_id and e.edicion_id = s.edicion_id) > ed.primera;

-- ¿Alguien de ese país compite como oficial en la edición?
create or replace function public.uep_hay_oficiales(p_edicion integer, p_pais text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.uep_estado e join public.perfiles pf on pf.id = e.usuario_id
                 where e.edicion_id = p_edicion and e.oficial and pf.pais_codigo = p_pais);
$$;
revoke all on function public.uep_hay_oficiales(integer, text) from public, anon, authenticated;

do $$
declare
  x record; d text;
begin
  for x in select * from (values
    -- función, lo que hay, lo que queda
    ('public.uep_liga(text)', 'e.edicion_id = v_edicion.id and e.oficial and',
      'e.edicion_id = v_edicion.id and (e.oficial or not public.uep_hay_oficiales(e.edicion_id, pf.pais_codigo)) and'),
    ('public.uep_liga(text)', 'from tabla t where t.usuario_id = v_yo)', 'from tabla t where t.usuario_id = v_yo and v_estado.oficial)'),
    ('public.resumen_home()', 'where e.oficial and e.edicion_id in',
      'where (e.oficial or not public.uep_hay_oficiales(e.edicion_id, pf.pais_codigo)) and e.edicion_id in'),
    ('public.resumen_home()', 'u.edicion_id = m.edicion_id and u.usuario_id = (select id from yo))',
      'u.edicion_id = m.edicion_id and u.usuario_id = (select id from yo) and ue.oficial)'),
    ('public.pronos_uep_pendientes(integer)', '(not c.tiene_estado and c.numero = c.arranque)', '(not c.tiene_estado)'),
    ('public.pronos_uep_pendientes(integer)', '-- …o entra justo en la jornada de arranque, como oficial…', '-- …o entra: oficial en la primera jornada, espectador después (087)…'),
    ('public.tablero_datos()', 'where e.oficial group by e.usuario_id', 'group by e.usuario_id'),
    ('public.admin_lista_cuentas(text, text, integer, text)', 'and t.vigente where e.oficial)', 'and t.vigente)')
  ) as v(funcion, antes, despues) loop
    d := pg_get_functiondef(x.funcion::regprocedure);
    if position(x.antes in d) > 0 then
      execute replace(d, x.antes, x.despues);
    elsif position(x.despues in d) = 0 then
      raise exception '087: no se encontró el ancla «%» en %', x.antes, x.funcion;
    end if;
  end loop;
end $$;

do $$
declare r jsonb := '{}'; y uuid; k text;
begin
  select id into y from public.perfiles where usuario='brauliorobles23';
  r := r || jsonb_build_object('estados', (select jsonb_agg(jsonb_build_object('l',l.clave,'u',pf.usuario,'of',s.oficial,'v',s.vidas) order by l.clave,pf.usuario) from public.uep_estado s join public.uep_ediciones ed on ed.id=s.edicion_id join public.temporadas t on t.id=ed.temporada_id join public.ligas l on l.id=t.liga_id join public.perfiles pf on pf.id=s.usuario_id));
  r := r || jsonb_build_object('pronos', (select jsonb_agg(liga||' '||jornada) from public.pronos_uep_pendientes(400)));
  r := r || jsonb_build_object('pronos24', (select jsonb_agg(liga||' '||jornada) from public.pronos_uep_pendientes(24)));
  perform set_config('request.jwt.claims', jsonb_build_object('sub',y,'role','authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', y::text, true);
  r := r || jsonb_build_object('home', (select jsonb_agg(jsonb_build_array(clave,uep_vidas,uep_en_pie,uep_jugadores,uep_puesto)) from public.resumen_home()));
  foreach k in array array['nfl','laliga','premier','serie-a','liga-mx'] loop
    r := r || jsonb_build_object(k, (public.uep_liga(k)->'yo') || jsonb_build_object('tabla',(select jsonb_agg(usuario||':'||oficial||':'||vidas) from public.uep_tabla(k))));
  end loop;
  r := r || jsonb_build_object('anon', has_function_privilege('anon','public.uep_hay_oficiales(integer,text)','execute'), 'home_auth', has_function_privilege('authenticated','public.resumen_home()','execute'));
  raise exception 'ENSAYO %', r;
end $$;
