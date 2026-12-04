// Captura cada pantalla de la app (web, 402 × 874 a 3× = 1206 × 2622) con datos reales de partidos y personas inventadas.
import { abrir, sinLog, lleno } from "./arnes.mjs";
import { D, YO, partido, jornadaCorta } from "./mocks.mjs";

const ahora = Date.now();
const min = (n) => new Date(ahora + n * 60_000).toISOString();
const ORDEN = ["nfl", "liga-mx", "laliga", "premier", "serie-a", "champions"];
const liga = (c) => D.ligas.find((l) => l.clave === c);
const dep = (c) => (c === "nfl" ? "nfl" : "futbol");
const perfil = { perfiles: [{ id: YO.id, usuario: YO.usuario, pais_codigo: "MX", foto_url: null }], funciones_activas: [{ clave: "ultimo_en_pie", activa: false }], ligas: D.ligas.map((l, i) => ({ id: l.id, nombre: l.nombre, orden: i, deportes: { clave: dep(l.clave) } })) };

const LI = (c, llenos, puntos, puesto) => {
  const l = liga(c), pl = D.porLiga[c], J = pl.jornada;
  return { liga_id: l.id, clave: c, nombre: l.nombre, deporte: dep(c), orden: ORDEN.indexOf(c), modalidades: ["quiniela"], jornada_id: J.id, jornada: J.nombre, partidos: pl.partidos.length, llenos, cierra_en: pl.partidos[0].inicia_en, puntos, puesto,
    uep_vidas: null, uep_vidas_compradas: 0, uep_en_pie: 0, uep_jugadores: 0, uep_puesto: null, uep_equipo: null, uep_color1: null, uep_color2: null, uep_patron: null, uep_cierra_en: null, aparte_partidos: null, aparte_cierra_en: null, aparte_jornada: null, aparte_tipo: null };
};
const HOME = [LI("nfl", 9, 18, 214), LI("liga-mx", 2, 7, 31), LI("laliga", 7, 11, 402), LI("premier", 6, 9, 380), LI("serie-a", 5, 6, 95), LI("champions", 10, null, null)];


const pts = (pl, pv, ml, mv) => (ml === pl ? 1 : 0) + (mv === pv ? 1 : 0) + (Math.sign(pl - pv) === Math.sign(ml - mv) ? 1 : 0);
const conPuntos = (p, mi) => partido(p, mi, { puntos: pts(p.goles_local, p.goles_visitante, mi[0], mi[1]) });
const byId = (id) => D.hoy.find((p) => p.id === id);
const nombres = ["ChuyGoles", "LaTigresa", "Diego10", "Mafer_Pumas", "Ro_Blaugrana"];

const ESCENAS = {
  async inicio() {
    return abrir({ rutas: { resumen_home: HOME, cierran_pronto: [], terminos_pendientes: [], noticias_mias: [], pendientes_sociales: { solicitudes: 0, amigos: 0 } }, tablas: perfil });
  },
  async liga() {
    const pl = D.porLiga.nfl;
    return abrir({
      ruta: "/app/liga/nfl", tablas: perfil,
      rutas: {
        terminos_pendientes: [], pendientes_sociales: { solicitudes: 0, amigos: 0 },
        liga_abierta: { liga_id: 1, clave: "nfl", nombre: "NFL", deporte: "nfl", marcador_max: 99, temporada: "2026", en_curso: pl.jornada.id, jornadas: pl.jornadas.map(jornadaCorta), puntos: 18, puesto: 214 },
        jornada_partidos: lleno("nfl", pl.partidos, 9),
      },
    });
  },

  async vivo() {
    const lg = D.porLiga.laliga.partidos, ser = D.porLiga["serie-a"].partidos;
    const base = (p, c, mi, e = {}) => ({ ...partido(p, mi, e), liga_clave: c, liga: liga(c).nombre, deporte: dep(c), marcador_max: c === "nfl" ? 99 : 9, uep: null, detalle: null });
    const enJuego = base({ ...lg[0], estatus: "en_curso", goles_local: 1, goles_visitante: 0, minuto: "34'" }, "laliga", [2, 0], { minuto: "34'", estatus: "en_curso", goles_local: 1, goles_visitante: 0 });
    const m = (id, c, mi) => { const p = byId(id); return base(p, c, mi, { puntos: pts(p.goles_local, p.goles_visitante, mi[0], mi[1]) }); };
    const partidos = [enJuego, base(ser[0], "serie-a", [1, 1]), base(lg[2], "laliga", [2, 1]), m(1914, "liga-mx", [2, 1]), m(1283, "premier", [2, 1]), m(915, "laliga", [1, 1])];
    const grupos = [{ id: "g1", nombre: "Los Cuates de la Oficina", liga_clave: "laliga", miembros: 8, puesto: 2, antes: 3, total: 14, vivo: 2, cerca: [
      { usuario: "ChuyGoles", es_ia: false, semilla: 11, soy_yo: false, puesto: 1, total: 15, vivo: 0 },
      { usuario: YO.usuario, es_ia: false, semilla: 7, soy_yo: true, puesto: 2, total: 14, vivo: 2 },
      { usuario: "Pronos", es_ia: true, semilla: 3, soy_yo: false, puesto: 3, total: 12, vivo: 0 }] }];
    return abrir({ ruta: "/app/vivo", tablas: perfil, rutas: { terminos_pendientes: [], pendientes_sociales: { solicitudes: 0, amigos: 0 }, en_vivo: { ahora: new Date().toISOString(), partidos, grupos }, noticias_mias: [] } });
  },
  async pronos() {
    const f = D.finales.laliga, mis = [[2, 1], [1, 1], [0, 2], [1, 0], [2, 2], [1, 2], [2, 0], [0, 1], [3, 1], [1, 1]], pro = [[1, 0], [2, 1], [1, 1], [1, 0], [1, 1], [0, 2], [2, 1], [1, 1], [2, 0], [1, 1]];
    const razones = ["Llega mejor en forma reciente y el modelo ve poco margen para el empate.", "Partido parejo: apuesta por un marcador corto que asegure el resultado.", "Visitante con más ataque; el local concede en casa.", "Duelo cerrado con pocos goles esperados.", "Dos defensas flojas: el modelo espera goles de ambos lados.", "El visitante manda en el resultado; marcador corto.", "El local es claro favorito, pero la ventaja será mínima.", "Equipos parecidos; lo más probable es repartir puntos.", "Gran diferencia en ataque a favor del local.", "Sin favorito claro; el empate maximiza los puntos esperados."];
    const partidos = f.partidos.map((p, i) => ({ ...partido(p, mis[i], { puntos: pts(p.goles_local, p.goles_visitante, mis[i][0], mis[i][1]) }), pronos: { local: pro[i][0], visitante: pro[i][1], puntos: pts(p.goles_local, p.goles_visitante, pro[i][0], pro[i][1]), razon: razones[i] }, pronos_lleno: true }));
    const J = f.jornada;
    return abrir({ ruta: "/app/pronos", tablas: perfil, rutas: { terminos_pendientes: [], pendientes_sociales: { solicitudes: 0, amigos: 0 }, pronos_abierto: {
      ligas: D.ligas.map((l) => ({ clave: l.clave, nombre: l.nombre })), liga: { clave: "laliga", nombre: "LaLiga", deporte: "futbol", marcador_max: 9 }, pronos: { usuario: "Pronos", juega: true },
      temporada: { mios: 41, suyos: 38, jornadas: [[11, 9, 7], [12, 8, 9], [13, 12, 8], [14, partidos.reduce((a, p) => a + p.puntos, 0), partidos.reduce((a, p) => a + p.pronos.puntos, 0)]] },
      jornadas: D.porLiga.laliga.jornadas.map(jornadaCorta), jornada: { id: J.id, numero: J.numero, nombre: J.nombre, cerrada: true, empezo: true }, partidos,
      retos: [{ tipo: "ganale", monedas: 20, estado: "logrado", avance: null, meta: null }, { tipo: "cinco_resultados", monedas: 15, estado: "abierto", avance: 3, meta: 5 }],
      resumen: { titulo: "Jornada 14: la ganaste por poco", cuerpo: "Le sacaste ventaja en los partidos cerrados. Pronos se llevó los empates, pero tu lectura del visitante pesó más.", publicado_en: new Date().toISOString() } } } });
  },
  async grupos() {
    const g = (id, nombre, c, miembros, puesto, puntos, lider, pend, fav) => ({ id, nombre, liga_clave: c, liga: liga(c).nombre, deporte: dep(c), modalidad: "quiniela", publico: false, favorito: fav, soy_admin: id === "g1", miembros, puesto, puntos, vidas: null, oficial: false, lider, pendientes: pend, imagen: null, portada: null });
    return abrir({ ruta: "/app/grupos", tablas: perfil, rutas: { terminos_pendientes: [], pendientes_sociales: { solicitudes: 0, amigos: 0 }, mis_grupos: [g("g1", "Los Cuates de la Oficina", "laliga", 7, 2, 14, "ChuyGoles", 3, true), g("g2", "Familia Robles", "nfl", 6, 1, 18, null, 4, false), g("g3", "Clásico Regio", "liga-mx", 12, 4, 7, "LaTigresa", 0, false), g("g4", "Premier de los Jueves", "premier", 5, 3, 9, "Diego10", 2, false), g("g5", "Quiniela del Barrio", "serie-a", 9, 2, 6, "Beto_Rayo", 5, false), g("g6", "Los Veteranos", "champions", 14, 7, 0, "Mafer_Pumas", 18, false)], mis_expulsiones: [] } });
  },
  async grupo() {
    const f = D.finales.laliga, act = D.porLiga.laliga;
    const NOM = [["ChuyGoles", 11], [YO.usuario, 7], ["Pronos", 3], ["LaTigresa", 19], ["Diego10", 5], ["Mafer_Pumas", 23], ["Ro_Blaugrana", 2], ["Beto_Rayo", 14]];
    const miembros = NOM.map(([u, s], i) => ({ usuario: u, es_ia: u === "Pronos", semilla: s, es_admin: u === YO.usuario, soy_yo: u === YO.usuario, protegido: null, inactivo: null }));
    const grupo = { id: "g1", nombre: "Los Cuates de la Oficina", liga: "LaLiga", liga_clave: "laliga", deporte: "futbol", modalidad: "quiniela", publico: false, con_ia: true, imagen: null, portada: null, soy_miembro: true, soy_admin: true, favorito: true, codigo: "CUATES7K", arranca: null, en_curso: f.jornada.id, jornadas: D.porLiga.laliga.jornadas.map(jornadaCorta), miembros, movimientos: [] };
    const M = [[2, 1], [1, 1], [0, 2], [1, 0], [2, 2], [1, 2], [2, 0], [0, 1], [3, 1], [1, 1]];
    const variar = (i, k) => { const b = M[(i + k * 3) % M.length]; return k % 3 === 0 ? b : k % 3 === 1 ? [b[1], b[0]] : [Math.min(b[0] + 1, 4), b[1]]; };
    const partidos = f.partidos.map((p, i) => { const q = partido(p, null); return { partido_id: p.id, inicia_en: p.inicia_en, estatus: "final", goles_local: p.goles_local, goles_visitante: p.goles_visitante, minuto: null, penales: null,
      local: q.local, local_color1: q.local_color1, local_color2: q.local_color2, local_patron: q.local_patron, visitante: q.visitante, visitante_color1: q.visitante_color1, visitante_color2: q.visitante_color2, visitante_patron: q.visitante_patron, empezo: true, llenaron: 8,
      marcadores: NOM.map(([u, s], k) => { const m = variar(i, k + 1); return { usuario: u, es_ia: u === "Pronos", semilla: s, soy_yo: u === YO.usuario, local: m[0], visitante: m[1], puntos: pts(p.goles_local, p.goles_visitante, m[0], m[1]) }; }) }; });
    const tot = (k) => partidos.reduce((a, p) => a + p.marcadores[k].puntos, 0);
    const filas = NOM.map(([u, s], k) => ({ usuario: u, es_ia: u === "Pronos", semilla: s, soy_yo: u === YO.usuario, total: [55, 54, 50, 49, 47, 46, 44, 41][k], exactos: 3 + (k % 4), por_jornada: { [f.jornada.id - 1]: [8 + (k * 3) % 5, 1], [f.jornada.id]: [tot(k), 2] } })).sort((a, b) => b.total - a.total);
    return abrir({ ruta: "/app/grupo/g1", tablas: perfil, rutas: { terminos_pendientes: [], pendientes_sociales: { solicitudes: 0, amigos: 0 }, grupo_abierto: grupo, grupo_jornada: { miembros: 8, partidos },
      grupo_tabla: { jornadas: [{ id: f.jornada.id - 1, numero: f.jornada.numero - 1, nombre: "Jornada 13", terminada: true }, { id: f.jornada.id, numero: f.jornada.numero, nombre: f.jornada.nombre, terminada: true }], filas }, grupo_pozo: null, imagen_grupo_cupo: null } });
  },

  async yo() {
    const L = (c, juego, puntos, puesto, jug, ex, gr) => ({ clave: c, nombre: liga(c).nombre, juego, por_defecto: true, puntos, puesto, jugadores: jug, exactos: ex, grupos: gr });
    return abrir({ ruta: "/app/yo", tablas: perfil, rutas: { terminos_pendientes: [], pendientes_sociales: { solicitudes: 0, amigos: 0 }, yo_abierto: {
      usuario: YO.usuario, pais: "México", pais_codigo: "MX", semilla: 7, equipados: ["gorra", "lentes", "balon", "marco_luces", "confeti"], desde: "2026-11-02T00:00:00Z", chispas: 340, movimientos: [],
      ligas: [L("nfl", true, 118, 214, 3120, 9, 1), L("liga-mx", true, 64, 31, 1480, 6, 1), L("laliga", true, 97, 402, 2890, 5, 1), L("premier", true, 83, 380, 2650, 4, 1), L("serie-a", true, 71, 95, 2230, 5, 0), L("champions", true, 40, 120, 2010, 2, 0)],
      duelo: [[11, 9, 7], [12, 8, 9], [13, 12, 8], [14, 11, 9]], reconocimientos: 4, ajustes: { idioma: "es", zona: "America/Mexico_City", avisos: { cierre: true, resultado: true, retos: true, grupos: true, exacto: true, uep: true }, es_admin: false }, cuenta: { usuario_desde: null, borrado_el: null } } } });
  },
};

const quien = process.argv[2];
const { navegador, pagina } = await ESCENAS[quien]();
await pagina.waitForTimeout(4000);
if (quien === "grupo") { await pagina.getByText("Jornada", { exact: true }).first().click(); await pagina.waitForTimeout(2000); }
await pagina.screenshot({ path: `marca/tienda-apple/capturas/pantallas/e-${quien}.png` });
console.log("sin simular:", [...sinLog]);
await navegador.close();
