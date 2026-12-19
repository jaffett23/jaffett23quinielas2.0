-- Ensayo de la 079 · todo se deshace (termina con raise exception 'ENSAYO ...').
-- Correr completo en el SQL Editor. Debe decir: ENSAYO 079: 8 de 8 bien.
do $e$
declare v_cod text; v_arch text; r jsonb; bien int := 0; total int := 0; fallas text := '';
begin
  if to_regprocedure('public.grupo_por_codigo(text)') is null then raise exception 'Proyecto equivocado'; end if;
  execute $m$

create or replace function public.grupo_por_enlace(p_codigo text)
returns jsonb language sql stable security definer set search_path = '' as $f$
  select jsonb_build_object(
    'codigo', g.codigo,
    'nombre', g.nombre,
    'liga', l.nombre,
    'liga_clave', l.clave,
    'modalidad', g.modalidad,
    'temporada', (select t.nombre from public.temporadas t where t.id = g.temporada_id),
    'miembros', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id),
    'lleno', (select count(*) from public.grupo_miembros m where m.grupo_id = g.id) >= 100,
    'uep_vidas', case when g.modalidad = 'ultimo_en_pie' then g.uep_vidas end,
    'imagen', case when g.imagen_estado = 'aprobada' then g.imagen_url end,
    'portada', g.portada)
  from public.grupos g join public.ligas l on l.id = g.liga_id
  where g.codigo = upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'))
    and length(upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'))) = 8
    and g.archivado_en is null;
$f$;

revoke all on function public.grupo_por_enlace(text) from public, anon, authenticated;
grant execute on function public.grupo_por_enlace(text) to anon, authenticated;

comment on function public.grupo_por_enlace(text) is
  '079 · La página jaffett23.com/g/<código>: nombre, liga, juego, cuántos y la imagen aprobada. Sin personas ni id. anon.';

$m$;
  select codigo into v_cod from public.grupos where archivado_en is null and codigo is not null order by creado_en limit 1;
  select codigo into v_arch from public.grupos where archivado_en is not null and codigo is not null limit 1;
  if v_arch is null and v_cod is not null then
    -- sin archivados reales: se archiva uno dentro del ensayo (se deshace)
    select codigo into v_arch from public.grupos where archivado_en is null and codigo is not null and codigo <> v_cod limit 1;
    update public.grupos set archivado_en = now() where codigo = v_arch;
  end if;

  r := public.grupo_por_enlace(v_cod);
  total := total + 1; if r is not null and r->>'nombre' is not null then bien := bien + 1; else fallas := fallas || ' 1·lee'; end if;
  total := total + 1; if not (r ? 'admin') and not (r ? 'id') and not (r ? 'ya_soy') then bien := bien + 1; else fallas := fallas || ' 2·sin-personas'; end if;
  total := total + 1; if public.grupo_por_enlace(lower(substr(v_cod,1,4)) || '-' || lower(substr(v_cod,5))) is not null then bien := bien + 1; else fallas := fallas || ' 3·minusculas-guion'; end if;
  total := total + 1; if public.grupo_por_enlace('ZZZZ') is null and public.grupo_por_enlace(null) is null then bien := bien + 1; else fallas := fallas || ' 4·malo'; end if;
  total := total + 1; if v_arch is null or public.grupo_por_enlace(v_arch) is null then bien := bien + 1; else fallas := fallas || ' 5·archivado'; end if;
  total := total + 1; if has_function_privilege('anon','public.grupo_por_enlace(text)','execute') then bien := bien + 1; else fallas := fallas || ' 6·anon'; end if;
  total := total + 1; if not has_function_privilege('anon','public.grupo_por_codigo(text)','execute') then bien := bien + 1; else fallas := fallas || ' 7·codigo-sigue-cerrado'; end if;
  total := total + 1; if (r->>'miembros')::int >= 1 and (r->>'lleno')::boolean = ((r->>'miembros')::int >= 100) then bien := bien + 1; else fallas := fallas || ' 8·miembros'; end if;
  raise exception 'ENSAYO 079: % de % bien.%', bien, total, coalesce(nullif(fallas,''),'') ;
end $e$;
