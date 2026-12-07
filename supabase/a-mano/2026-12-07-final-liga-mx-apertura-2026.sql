-- Carga a mano de la final de la Liga MX · Apertura 2026 (7 de diciembre de 2026, pedido de Braulio)
-- Horarios oficiales de la Liga MX: ida jueves 10 dic 20:00 CDMX, vuelta domingo 13 dic 20:07 CDMX.
-- Requiere la 050: cuando API-Sports publique la final, la ingesta adopta estas filas.
-- Idempotente: si la jornada «Final» ya existe en el Apertura 2026, no hace nada.
do $$
declare v_temp integer; v_liga smallint; v_ca integer; v_gdl integer; v_jor integer;
begin
  if position('050: ' in pg_get_functiondef('public.ingesta_liga(jsonb)'::regprocedure)) = 0 then
    raise exception 'Falta la 050: sin ella la final se duplicaría cuando la publique API-Sports.';
  end if;
  select l.id into v_liga from public.ligas l where l.clave = 'liga-mx';
  select t.id into v_temp from public.temporadas t where t.liga_id = v_liga and t.nombre = 'Apertura 2026';
  select id_interno into v_ca from public.ids_proveedor where entidad = 'equipo' and proveedor = 'api-sports' and id_externo = 'liga-mx:2295';
  select id_interno into v_gdl from public.ids_proveedor where entidad = 'equipo' and proveedor = 'api-sports' and id_externo = 'liga-mx:2278';
  if v_temp is null or v_ca is null or v_gdl is null then raise exception 'No encontré el Apertura 2026, Cruz Azul o Chivas'; end if;
  if exists (select 1 from public.jornadas where temporada_id = v_temp and nombre = 'Final') then return; end if;

  insert into public.jornadas (temporada_id, numero, nombre, tipo, cuenta_para_tabla, abre_en, cierra_en)
  values (v_temp, 20, 'Final', 'eliminatoria', true, '2026-12-11T02:00:00Z', '2026-12-14T02:07:00Z')
  returning id into v_jor;

  insert into public.partidos (jornada_id, liga_id, local_id, visitante_id, inicia_en, estatus, estadio, ciudad)
  values (v_jor, v_liga, v_ca, v_gdl, '2026-12-11T02:00:00Z', 'programado', 'Estadio Banorte', 'Ciudad de México'),
         (v_jor, v_liga, v_gdl, v_ca, '2026-12-14T02:07:00Z', 'programado', 'Estadio Akron', 'Zapopan');

  perform public.marcar_ventanas(v_liga);
end $$;
