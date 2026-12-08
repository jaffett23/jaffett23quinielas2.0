-- 054 · Tus equipos en En vivo (Etapa 6). Decidido por Braulio el 8 de diciembre de 2026 a las
-- 16:25 de CDMX sobre el artefacto 51 (docs/etapa-6/decisiones.md §6):
--   D1 la variante A (la prenda en burbuja) con los nombres que usa la gente y colores curados.
--   D2 lo curado vive donde la ingesta no lo pisa: nombre corto y colores en
--      packages/ingesta/src/identidades.json (la ingesta ya los escribe); patrón y apodos aquí.
--   D3 tope de 3 por liga (config.favoritos_por_liga), sin tope total.
--   D4 «populares» = cuántas personas de tu país lo marcaron.
--
-- Qué hace:
--   1. `equipos.alias`: apodos para el buscador, sin acentos y en minúsculas.
--   2. Patrón, apodos, nombre corto y colores curados de 124 equipos (los mismos valores que
--      identidades.json, para que se vean sin esperar a la siguiente ingesta completa).
--   3. `equipos_para_elegir()`: los equipos de tus ligas, con tus favoritos y el conteo de tu país,
--      y el tope por liga (para que la estrella no se encienda y se apague).
--   4. `marcar_equipo_favorito()`: la única forma de escribir un favorito, con el tope por liga.
--      La tabla queda de solo lectura para la app.
-- Idempotente.

do $$ begin
  if to_regclass('public.equipos_favoritos') is null or to_regclass('public.ids_proveedor') is null
     or to_regclass('public.ligas_usuario') is null or not exists (select 1 from public.config where clave = 'favoritos_por_liga') then
    raise exception 'Proyecto equivocado: falta equipos_favoritos, ids_proveedor, ligas_usuario o config.favoritos_por_liga. Esta migración es de jaffett23-v2.';
  end if;
end $$;

-- ── 1. Los apodos ──────────────────────────────────────────────────────────
alter table public.equipos add column if not exists alias text[] not null default '{}';
comment on column public.equipos.alias is 'Apodos para buscar (Chivas, Rayados, Barça…), sin acentos y en minúsculas. La ingesta no los toca. 054.';

-- ── 2. Lo curado ───────────────────────────────────────────────────────────
-- La llave es la del proveedor (liga:id); un club de futbol trae el mismo id en su liga y en la Champions.
with curado (externo, corto, c1, c2, patron, alias) as (values
  ('champions:157', 'Bayern', '#dc052d', '#b0042a', 'liso', array['bavaros', 'bayern munchen', 'bayern munich']::text[]),
  ('champions:165', 'Dortmund', '#fde100', '#111111', 'liso', array['borussia', 'borussia dortmund', 'bvb']::text[]),
  ('champions:197', 'PSV', '#ffffff', '#ed1c24', 'rayas', array['boeren', 'psv eindhoven']::text[]),
  ('champions:209', 'Feyenoord', '#ffffff', '#e3001b', 'mitades', array['de club aan de maas']::text[]),
  ('champions:212', 'FC Porto', '#ffffff', '#00428c', 'rayas', array['dragoes', 'dragones', 'porto']::text[]),
  ('champions:228', 'Sporting', '#ffffff', '#008057', 'aros', array['leones', 'sporting cp', 'sporting lisboa']::text[]),
  ('champions:247', 'Celtic', '#ffffff', '#018749', 'aros', array['bhoys', 'celts']::text[]),
  ('champions:33', 'Man United', '#da291c', '#b5121b', 'liso', array['diablos rojos', 'manchester united', 'red devils', 'united']::text[]),
  ('champions:40', 'Liverpool', '#c8102e', '#a50d25', 'liso', array['reds', 'rojos']::text[]),
  ('champions:42', 'Arsenal', '#ef0107', '#ffffff', 'liso', array['artilleros', 'gunners']::text[]),
  ('champions:492', 'Napoli', '#12a0d7', '#0f8bc0', 'liso', array['azzurri', 'napoles', 'partenopei']::text[]),
  ('champions:497', 'AS Roma', '#8e1f2f', '#7a1a28', 'liso', array['giallorossi', 'lobos', 'roma']::text[]),
  ('champions:50', 'Man City', '#6cabdd', '#5b9bd5', 'liso', array['citizens', 'city', 'manchester city', 'skyblues']::text[]),
  ('champions:505', 'Inter', '#0068a8', '#111111', 'rayas', array['inter de milan', 'inter milan', 'internazionale', 'nerazzurri']::text[]),
  ('champions:529', 'Barcelona', '#a50044', '#004d98', 'rayas', array['azulgrana', 'barca', 'blaugrana', 'cules', 'fc barcelona']::text[]),
  ('champions:530', 'Atlético', '#ffffff', '#cb3524', 'rayas', array['atleti', 'atletico de madrid', 'colchoneros', 'rojiblancos']::text[]),
  ('champions:533', 'Villarreal', '#ffe667', '#005187', 'liso', array['groguets', 'submarino amarillo']::text[]),
  ('champions:541', 'Real Madrid', '#ffffff', '#e6e6ec', 'liso', array['blancos', 'madrid', 'merengues', 'vikingos']::text[]),
  ('champions:543', 'Betis', '#ffffff', '#00954c', 'rayas', array['beticos', 'real betis', 'verdiblancos']::text[]),
  ('champions:553', 'Olympiacos', '#ffffff', '#e2001a', 'rayas', array['olympiakos', 'thrylos']::text[]),
  ('champions:560', 'Slavia Prague', '#ffffff', '#e2001a', 'mitades', array['sesivani', 'slavia praga']::text[]),
  ('champions:569', 'Club Brugge', '#0081c6', '#111111', 'rayas', array['brugge', 'brujas']::text[]),
  ('champions:611', 'Fenerbahce', '#ffed00', '#003d86', 'rayas', array['canarios', 'fener']::text[]),
  ('champions:628', 'Slavia Prague', '#ffffff', '#e2001a', 'mitades', array['sesivani', 'slavia praga']::text[]),
  ('champions:645', 'Galatasaray', '#a90432', '#fdb912', 'mitades', array['cimbom', 'gala']::text[]),
  ('champions:66', 'Aston Villa', '#670e36', '#95bfe5', 'liso', array['villa', 'villanos']::text[]),
  ('champions:85', 'PSG', '#0a1f44', '#c8102e', 'liso', array['paris', 'paris saint germain', 'parisinos']::text[]),
  ('laliga:529', 'Barcelona', '#a50044', '#004d98', 'rayas', array['azulgrana', 'barca', 'blaugrana', 'cules', 'fc barcelona']::text[]),
  ('laliga:530', 'Atlético', '#ffffff', '#cb3524', 'rayas', array['atleti', 'atletico de madrid', 'colchoneros', 'rojiblancos']::text[]),
  ('laliga:531', 'Athletic', '#ffffff', '#ee2523', 'rayas', array['athletic bilbao', 'bilbao', 'leones']::text[]),
  ('laliga:532', 'Valencia', '#ffffff', '#111111', 'liso', array['che', 'murcielagos', 'valencianistas']::text[]),
  ('laliga:533', 'Villarreal', '#ffe667', '#005187', 'liso', array['groguets', 'submarino amarillo']::text[]),
  ('laliga:535', 'Málaga', '#ffffff', '#00a5e3', 'rayas', array['boquerones', 'malaguistas']::text[]),
  ('laliga:536', 'Sevilla', '#ffffff', '#d81022', 'liso', array['nervionenses', 'sevillistas']::text[]),
  ('laliga:538', 'Celta Vigo', '#8ac3ee', '#6faedd', 'liso', array['celestes', 'celta', 'celtistas']::text[]),
  ('laliga:540', 'Espanyol', '#ffffff', '#007fc8', 'rayas', array['pericos', 'periquitos']::text[]),
  ('laliga:541', 'Real Madrid', '#ffffff', '#e6e6ec', 'liso', array['blancos', 'madrid', 'merengues', 'vikingos']::text[]),
  ('laliga:542', 'Alavés', '#ffffff', '#0761af', 'rayas', array['babazorros', 'glorioso']::text[]),
  ('laliga:543', 'Betis', '#ffffff', '#00954c', 'rayas', array['beticos', 'real betis', 'verdiblancos']::text[]),
  ('laliga:544', 'Deportivo', '#ffffff', '#004d9e', 'rayas', array['depor', 'deportivo la coruna', 'turcos']::text[]),
  ('laliga:548', 'Real Sociedad', '#ffffff', '#0067b1', 'rayas', array['la real', 'txuri urdin']::text[]),
  ('laliga:727', 'Osasuna', '#d91a21', '#0a346f', 'liso', array['rojillos']::text[]),
  ('laliga:728', 'Rayo', '#ffffff', '#e53027', 'banda', array['franjirrojos', 'rayo vallecano', 'vallecas']::text[]),
  ('liga-mx:2278', 'Chivas', '#ffffff', '#d3132a', 'rayas', array['chivas rayadas', 'guadalajara', 'rebano', 'rebano sagrado', 'rojiblancos']::text[]),
  ('liga-mx:2279', 'Tigres', '#fdb913', '#0b2c6e', 'liso', array['auriazules', 'felinos', 'tigres uanl', 'uanl']::text[]),
  ('liga-mx:2280', 'Tijuana', '#d00e2c', '#111111', 'rayas', array['xoloitzcuintles', 'xolos']::text[]),
  ('liga-mx:2281', 'Toluca', '#d00e2c', '#b00b24', 'liso', array['diablos rojos', 'escarlatas', 'los diablos']::text[]),
  ('liga-mx:2282', 'Rayados', '#ffffff', '#0b2240', 'rayas', array['albiazules', 'la pandilla', 'monterrey']::text[]),
  ('liga-mx:2283', 'Atlas', '#d00e2c', '#111111', 'mitades', array['academia', 'rojinegros', 'zorros']::text[]),
  ('liga-mx:2285', 'Santos', '#ffffff', '#00a650', 'rayas', array['guerreros', 'santos laguna', 'verdiblancos']::text[]),
  ('liga-mx:2286', 'Pumas', '#ffffff', '#0b1e4b', 'liso', array['auriazules', 'pumas unam', 'unam', 'universidad']::text[]),
  ('liga-mx:2287', 'América', '#ffe600', '#0a2d6e', 'liso', array['aguilas', 'americanistas', 'club america', 'las aguilas']::text[]),
  ('liga-mx:2288', 'Necaxa', '#ffffff', '#d00e2c', 'rayas', array['hidrorayos', 'rayos']::text[]),
  ('liga-mx:2289', 'León', '#00704a', '#005c3c', 'liso', array['esmeraldas', 'la fiera', 'panzas verdes']::text[]),
  ('liga-mx:2290', 'Querétaro', '#111111', '#1c4ba0', 'rayas', array['gallos', 'gallos blancos', 'queretaro']::text[]),
  ('liga-mx:2291', 'Puebla', '#ffffff', '#0032a0', 'banda', array['camoteros', 'franjiazules', 'la franja']::text[]),
  ('liga-mx:2292', 'Pachuca', '#ffffff', '#0b2c6e', 'rayas', array['la bella airosa', 'tuzos']::text[]),
  ('liga-mx:2295', 'Cruz Azul', '#0047ab', '#003a8c', 'liso', array['cementeros', 'la maquina', 'maquina celeste']::text[]),
  ('liga-mx:2298', 'Juárez', '#111111', '#89c541', 'liso', array['bravos', 'fc juarez', 'juarez']::text[]),
  ('liga-mx:2312', 'Atlante', '#00287a', '#d00e2c', 'rayas', array['azulgranas', 'potros', 'potros de hierro']::text[]),
  ('liga-mx:2314', 'San Luis', '#ffffff', '#d00e2c', 'rayas', array['atletico san luis', 'potosinos', 'tuneros']::text[]),
  ('nfl:1', 'Raiders', '#a5acaf', '#000000', 'liso', array['las vegas', 'malosos', 'oakland']::text[]),
  ('nfl:10', 'Bengals', '#fb4f14', '#000000', 'liso', array['bengalies', 'cincinnati']::text[]),
  ('nfl:11', 'Cardinals', '#ffffff', '#97233f', 'liso', array['arizona', 'cardenales']::text[]),
  ('nfl:12', 'Eagles', '#004c54', '#a5acaf', 'liso', array['aguilas', 'filadelfia', 'philadelphia']::text[]),
  ('nfl:13', 'Jets', '#115740', '#ffffff', 'liso', array['jets', 'new york jets']::text[]),
  ('nfl:14', '49ers', '#b3995d', '#aa0000', 'liso', array['gambusinos', 'niners', 'san francisco']::text[]),
  ('nfl:15', 'Packers', '#ffb612', '#203731', 'liso', array['empacadores', 'green bay']::text[]),
  ('nfl:16', 'Bears', '#0b162a', '#c83803', 'liso', array['chicago', 'osos']::text[]),
  ('nfl:17', 'Chiefs', '#e31837', '#ffffff', 'liso', array['jefes', 'kansas city']::text[]),
  ('nfl:18', 'Commanders', '#5a1414', '#ffb612', 'liso', array['comandantes', 'washington']::text[]),
  ('nfl:19', 'Panthers', '#a5acaf', '#0085ca', 'liso', array['carolina', 'panteras']::text[]),
  ('nfl:2', 'Jaguars', '#101820', '#d7a22a', 'liso', array['jacksonville', 'jaguares']::text[]),
  ('nfl:20', 'Bills', '#ffffff', '#c60c30', 'liso', array['billetes', 'buffalo']::text[]),
  ('nfl:21', 'Colts', '#ffffff', '#003b75', 'liso', array['indianapolis', 'potros']::text[]),
  ('nfl:22', 'Steelers', '#101820', '#ffb612', 'liso', array['acereros', 'pittsburgh']::text[]),
  ('nfl:23', 'Seahawks', '#002244', '#69be28', 'liso', array['halcones marinos', 'seattle']::text[]),
  ('nfl:24', 'Buccaneers', '#3d3935', '#d50a0a', 'liso', array['bucaneros', 'bucs', 'tampa bay']::text[]),
  ('nfl:25', 'Dolphins', '#ffffff', '#008e97', 'liso', array['delfines', 'miami']::text[]),
  ('nfl:26', 'Texans', '#03202f', '#a71930', 'liso', array['houston', 'texanos']::text[]),
  ('nfl:27', 'Saints', '#d3bc8d', '#101820', 'liso', array['new orleans', 'santos']::text[]),
  ('nfl:28', 'Broncos', '#0a2343', '#fb4f14', 'liso', array['denver', 'potros salvajes']::text[]),
  ('nfl:29', 'Cowboys', '#869397', '#041e42', 'liso', array['dallas', 'vaqueros']::text[]),
  ('nfl:3', 'Patriots', '#b0b7bc', '#002244', 'liso', array['new england', 'patriotas', 'pats']::text[]),
  ('nfl:30', 'Chargers', '#ffffff', '#0080c6', 'liso', array['cargadores', 'los angeles chargers', 'rayos']::text[]),
  ('nfl:31', 'Rams', '#003594', '#ffd100', 'liso', array['carneros', 'los angeles rams']::text[]),
  ('nfl:32', 'Vikings', '#4f2683', '#ffc62f', 'liso', array['minnesota', 'vikingos']::text[]),
  ('nfl:4', 'Giants', '#0b2265', '#a71930', 'liso', array['gigantes', 'new york giants']::text[]),
  ('nfl:5', 'Ravens', '#241773', '#9e7c0c', 'liso', array['baltimore', 'cuervos']::text[]),
  ('nfl:6', 'Titans', '#0c2340', '#4b92db', 'liso', array['tennessee', 'titanes']::text[]),
  ('nfl:7', 'Lions', '#b0b7bc', '#0076b6', 'liso', array['detroit', 'leones']::text[]),
  ('nfl:8', 'Falcons', '#101820', '#a71930', 'liso', array['atlanta', 'halcones']::text[]),
  ('nfl:9', 'Browns', '#ff3c00', '#311d00', 'liso', array['cafes', 'cleveland']::text[]),
  ('premier:33', 'Man United', '#da291c', '#b5121b', 'liso', array['diablos rojos', 'manchester united', 'red devils', 'united']::text[]),
  ('premier:34', 'Newcastle', '#ffffff', '#111111', 'rayas', array['magpies', 'urracas']::text[]),
  ('premier:35', 'Bournemouth', '#da291c', '#111111', 'rayas', array['cherries']::text[]),
  ('premier:36', 'Fulham', '#ffffff', '#111111', 'liso', array['cottagers']::text[]),
  ('premier:40', 'Liverpool', '#c8102e', '#a50d25', 'liso', array['reds', 'rojos']::text[]),
  ('premier:42', 'Arsenal', '#ef0107', '#ffffff', 'liso', array['artilleros', 'gunners']::text[]),
  ('premier:45', 'Everton', '#003399', '#002b80', 'liso', array['toffees']::text[]),
  ('premier:47', 'Spurs', '#ffffff', '#132257', 'liso', array['tottenham', 'tottenham hotspur']::text[]),
  ('premier:49', 'Chelsea', '#034694', '#023a7a', 'liso', array['blues']::text[]),
  ('premier:50', 'Man City', '#6cabdd', '#5b9bd5', 'liso', array['citizens', 'city', 'manchester city', 'skyblues']::text[]),
  ('premier:51', 'Brighton', '#ffffff', '#0057b8', 'rayas', array['gaviotas', 'seagulls']::text[]),
  ('premier:52', 'C Palace', '#1b458f', '#c4122e', 'rayas', array['crystal palace', 'eagles', 'palace']::text[]),
  ('premier:55', 'Brentford', '#ffffff', '#e30613', 'rayas', array['abejas', 'bees']::text[]),
  ('premier:64', 'Hull', '#f5a12d', '#111111', 'rayas', array['hull city', 'tigers']::text[]),
  ('premier:65', 'Nottm Forest', '#dd0000', '#b50000', 'liso', array['forest', 'nottingham forest']::text[]),
  ('premier:66', 'Aston Villa', '#670e36', '#95bfe5', 'liso', array['villa', 'villanos']::text[]),
  ('premier:746', 'Sunderland', '#ffffff', '#eb172b', 'rayas', array['black cats']::text[]),
  ('serie-a:487', 'Lazio', '#87d8f7', '#6cc4ea', 'liso', array['aguilas', 'biancocelesti']::text[]),
  ('serie-a:488', 'Sassuolo', '#00a752', '#111111', 'rayas', array['neroverdi']::text[]),
  ('serie-a:489', 'Milan', '#fb090b', '#111111', 'rayas', array['ac milan', 'rossoneri']::text[]),
  ('serie-a:490', 'Cagliari', '#a50d25', '#0f2a4f', 'mitades', array['isolani', 'rossoblu']::text[]),
  ('serie-a:492', 'Napoli', '#12a0d7', '#0f8bc0', 'liso', array['azzurri', 'napoles', 'partenopei']::text[]),
  ('serie-a:494', 'Udinese', '#ffffff', '#111111', 'rayas', array['friulanos', 'zebrette']::text[]),
  ('serie-a:495', 'Genoa', '#a50d25', '#0f2a4f', 'mitades', array['grifone', 'rossoblu']::text[]),
  ('serie-a:496', 'Juventus', '#ffffff', '#111111', 'rayas', array['bianconeri', 'juve', 'vecchia signora']::text[]),
  ('serie-a:497', 'AS Roma', '#8e1f2f', '#7a1a28', 'liso', array['giallorossi', 'lobos', 'roma']::text[]),
  ('serie-a:499', 'Atalanta', '#1e71b8', '#111111', 'rayas', array['la dea', 'nerazzurri de bergamo']::text[]),
  ('serie-a:500', 'Bologna', '#1a2f48', '#a21c26', 'rayas', array['rossoblu']::text[]),
  ('serie-a:502', 'Fiorentina', '#4b2e83', '#3d2570', 'liso', array['viola', 'violetas']::text[]),
  ('serie-a:505', 'Inter', '#0068a8', '#111111', 'rayas', array['inter de milan', 'inter milan', 'internazionale', 'nerazzurri']::text[]),
  ('serie-a:867', 'Lecce', '#ffe500', '#d71920', 'rayas', array['giallorossi']::text[])
)
update public.equipos e
   set nombre_corto = c.corto, color_primario = c.c1, color_secundario = c.c2, patron = c.patron, alias = c.alias
  from curado c join public.ids_proveedor i on i.entidad = 'equipo' and i.id_externo = c.externo
 where e.id = i.id_interno
   and (e.nombre_corto, e.color_primario, e.color_secundario, e.patron, e.alias) is distinct from (c.corto, c.c1, c.c2, c.patron, c.alias);

-- ── 3. Los equipos para elegir ─────────────────────────────────────────────
-- Los de tus ligas (todas las activas si aún no eliges ninguna). Un club de la Champions que ya
-- sale en otra de tus ligas no se repite. Orden: tus favoritos (en el orden en que los marcaste),
-- luego cuántas personas de tu país lo marcaron, luego en todo el mundo, luego el nombre.
create or replace function public.equipos_para_elegir()
returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (
    select p.id, p.pais_codigo from public.perfiles p where p.id = (select auth.uid())
  ), mis_ligas as (
    select l.id, l.clave, l.nombre, l.orden, d.clave as deporte
      from public.ligas l join public.deportes d on d.id = l.deporte_id
     where l.activa and (l.id in (select lu.liga_id from public.ligas_usuario lu where lu.usuario_id = (select id from yo))
       or not exists (select 1 from public.ligas_usuario lu where lu.usuario_id = (select id from yo)))
  ), candidatos as (
    select e.*, ml.clave as liga_clave, ml.nombre as liga, ml.orden as liga_orden, ml.deporte
      from public.equipos e join mis_ligas ml on ml.id = e.liga_id
     where e.activo
       and not (ml.clave = 'champions' and exists (
         select 1 from public.equipos o join mis_ligas m2 on m2.id = o.liga_id
          where m2.clave <> 'champions' and o.activo and o.nombre_corto = e.nombre_corto))
  ), cuenta as (
    select f.equipo_id, count(*) as mundo, count(*) filter (where p.pais_codigo = (select pais_codigo from yo)) as pais
      from public.equipos_favoritos f join public.perfiles p on p.id = f.usuario_id
     where f.equipo_id in (select id from candidatos)
     group by f.equipo_id
  ), mios as (
    select f.equipo_id, f.creado_en from public.equipos_favoritos f where f.usuario_id = (select id from yo)
  )
  select jsonb_build_object(
    'tope', coalesce((select (valor #>> '{}')::integer from public.config where clave = 'favoritos_por_liga'), 3),
    'equipos', coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'liga_clave', c.liga_clave, 'liga', c.liga, 'deporte', c.deporte,
      'nombre', c.nombre_corto, 'nombre_largo', c.nombre, 'abreviatura', c.abreviatura,
      'color1', c.color_primario, 'color2', c.color_secundario, 'patron', c.patron, 'alias', c.alias,
      'favorito', m.equipo_id is not null, 'gente', coalesce(k.pais, 0))
    order by m.creado_en nulls last, coalesce(k.pais, 0) desc, coalesce(k.mundo, 0) desc, c.liga_orden, c.nombre_corto), '[]'::jsonb))
  from candidatos c left join cuenta k on k.equipo_id = c.id left join mios m on m.equipo_id = c.id
  where (select id from yo) is not null;
$$;
revoke all on function public.equipos_para_elegir() from public, anon;
grant execute on function public.equipos_para_elegir() to authenticated;

-- ── 4. Marcar o desmarcar ──────────────────────────────────────────────────
create or replace function public.marcar_equipo_favorito(p_equipo integer, p_favorito boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_yo uuid := (select auth.uid()); v_liga smallint; v_tope integer;
begin
  if v_yo is null then raise exception 'sin_sesion'; end if;
  if not p_favorito then
    delete from public.equipos_favoritos where usuario_id = v_yo and equipo_id = p_equipo;
    return;
  end if;
  select e.liga_id into v_liga from public.equipos e where e.id = p_equipo and e.activo;
  if v_liga is null then raise exception 'equipo_no_disponible'; end if;
  -- Dos toques al mismo tiempo no deben pasarse del tope.
  perform pg_advisory_xact_lock(hashtext('favoritos:' || v_yo::text));
  if exists (select 1 from public.equipos_favoritos where usuario_id = v_yo and equipo_id = p_equipo) then return; end if;
  v_tope := coalesce((select (valor #>> '{}')::integer from public.config where clave = 'favoritos_por_liga'), 3);
  if (select count(*) from public.equipos_favoritos f join public.equipos e on e.id = f.equipo_id
       where f.usuario_id = v_yo and e.liga_id = v_liga) >= v_tope then
    raise exception 'tope_favoritos';
  end if;
  insert into public.equipos_favoritos (usuario_id, equipo_id) values (v_yo, p_equipo) on conflict do nothing;
end $$;
revoke all on function public.marcar_equipo_favorito(integer, boolean) from public, anon;
grant execute on function public.marcar_equipo_favorito(integer, boolean) to authenticated;

-- La app ya no escribe la tabla directo: lee lo suyo y escribe por la función.
drop policy if exists propias on public.equipos_favoritos;
drop policy if exists propias_lectura on public.equipos_favoritos;
create policy propias_lectura on public.equipos_favoritos for select to authenticated
  using (usuario_id = (select auth.uid()));
