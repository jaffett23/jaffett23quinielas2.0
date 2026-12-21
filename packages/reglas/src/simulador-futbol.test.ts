import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FUERZA_CHAMPIONS, FUERZA_LIGA_MX, fuerzaFutbol, probabilidadesFutbol } from "./fuerza-futbol.ts";
import { tablaFutbol } from "./tabla-futbol.ts";
import {
  CLAVES_CHAMPIONS, CLAVES_LIGUILLA, codificarFutbol, resolverLigaMx, decidirFutbol, escenarioFutbolVacio, favoritoFutbol, leerFutbol, resolverChampions,
  tocarFutbol, tocarSerie, tocarSorteo, type DatosSimFutbol, type PendienteSimFutbol,
} from "./simulador-futbol.ts";

// La Champions 2025-26 real, cortada tras la jornada 6 (108 jugados, 36 pendientes), como hoy la 2026-27.
const F = JSON.parse(readFileSync(new URL("./datos-prueba/futbol-2023-2026.json", import.meta.url), "utf8"));
const C = F.champions[1] as { tabla: string[]; partidos: [string, string, number, number][]; playoff: [string, string, number, number, string | null][] };
const IDS = C.tabla;
const jugados = C.partidos.slice(0, 108);
const elo = fuerzaFutbol(jugados.map(([local, visita, gl, gv]) => ({ local, visita, gl, gv })), FUERZA_CHAMPIONS);
const pendientes: PendienteSimFutbol[] = C.partidos.slice(108).map(([local, visita], i) => {
  const q = probabilidadesFutbol(elo.get(local) ?? 1500, elo.get(visita) ?? 1500, FUERZA_CHAMPIONS);
  return { partido: 1000 + i, local, visita, inicia_en: "2027-01-20T20:00:00Z", jornada: 7 + Math.floor(i / 18), nombre: `Jornada ${7 + Math.floor(i / 18)}`,
    fuente: "fuerza", prob: { local: q.local, empate: q.empate, visita: q.visita }, lambda: [q.lambdaLocal, q.lambdaVisita] };
});
const datos: Pick<DatosSimFutbol, "jugados" | "pendientes" | "fuerza" | "llave"> = { jugados, pendientes, fuerza: Object.fromEntries(elo), llave: [] };
const p0 = pendientes[0]!;

test("decidir: lo tuyo (con tus goles si coinciden), luego tu quiniela, luego el favorito", () => {
  const vacio = escenarioFutbolVacio();
  const fav = decidirFutbol(p0, vacio);
  assert.equal(fav.resultado, favoritoFutbol(p0.prob));
  assert.equal(fav.fuente, "fuerza");
  assert.ok(fav.supuesto);
  assert.deepEqual(decidirFutbol(p0, vacio, { [p0.partido]: [2, 2] }), { resultado: "E", gl: 2, gv: 2, fuente: "quiniela", supuesto: false });
  const tuyo = tocarFutbol(vacio, p0.partido, "V");
  assert.deepEqual(decidirFutbol(p0, tuyo, { [p0.partido]: [0, 3] }), { resultado: "V", gl: 0, gv: 3, fuente: "tu", supuesto: false });
  assert.deepEqual(decidirFutbol(p0, tuyo, { [p0.partido]: [2, 2] }), { resultado: "V", gl: 0, gv: 1, fuente: "tu", supuesto: true });
  assert.deepEqual(decidirFutbol(p0, tocarFutbol(vacio, p0.partido, "E")), { resultado: "E", gl: 1, gv: 1, fuente: "tu", supuesto: true });
  // Tocar otra vez lo mismo regresa a lo automático.
  assert.deepEqual(tocarFutbol(tuyo, p0.partido, "V").partidos, {});
});

test("si eliges los resultados reales de la J7 y J8, sale la tabla final real (puntos)", () => {
  let esc = escenarioFutbolVacio();
  C.partidos.slice(108).forEach(([, , gl, gv], i) => { esc = tocarFutbol(esc, 1000 + i, gl > gv ? "L" : gl < gv ? "V" : "E"); });
  const r = resolverChampions(IDS, datos, esc);
  const puntos = new Map(r.tabla.map((f) => [f.id, f.pts]));
  const real = tablaFutbol(IDS, C.partidos.map(([local, visita, gl, gv]) => ({ local, visita, gl, gv })), "champions");
  for (const f of real) assert.equal(puntos.get(f.id), f.pts, `puntos de ${f.id}`);
});

test("la llave sale completa: 23 series, un campeón, y cada serie con sus orígenes", () => {
  const r = resolverChampions(IDS, datos, escenarioFutbolVacio());
  assert.deepEqual(r.series.map((s) => s.clave), CLAVES_CHAMPIONS);
  assert.equal(r.series.at(-1)!.ganador, r.campeon);
  for (const s of r.series) {
    assert.ok(s.ganador === s.alto || s.ganador === s.bajo);
    if (s.ronda === "playoff") { assert.deepEqual(s.de, {}); continue; }
    if (s.ronda === "octavos") { assert.match(s.de[s.bajo]!, /^playoff-\d$/); assert.equal(s.de[s.alto], undefined); continue; }
    for (const id of [s.alto, s.bajo]) assert.ok(r.series.find((x) => x.clave === s.de[id])?.ganador === id);
  }
  // Sin tocar nada, cada serie la gana el de más Fuerza 23.
  for (const s of r.series) assert.equal(s.ganador, (elo.get(s.bajo) ?? 1500) > (elo.get(s.alto) ?? 1500) ? s.bajo : s.alto);
});

test("⇄ cambia los dos cruces de su bloque del playoff", () => {
  const a = resolverChampions(IDS, datos, escenarioFutbolVacio());
  const b = resolverChampions(IDS, datos, tocarSorteo(escenarioFutbolVacio(), 0));
  const lugar = (r: typeof a, id: string) => r.orden.indexOf(id) + 1;
  const par = (r: typeof a, k: string) => { const s = r.series.find((x) => x.clave === k)!; return [lugar(r, s.alto), lugar(r, s.bajo)]; };
  assert.deepEqual([par(a, "playoff-0"), par(a, "playoff-1")], [[9, 24], [10, 23]]);
  assert.deepEqual([par(b, "playoff-0"), par(b, "playoff-1")], [[9, 23], [10, 24]]);
  assert.deepEqual(par(b, "playoff-2"), par(a, "playoff-2"));
});

test("elegir al de abajo en una serie lo hace avanzar; otro toque lo regresa", () => {
  const a = resolverChampions(IDS, datos, escenarioFutbolVacio());
  const s = a.series.find((x) => x.clave === "playoff-3")!;
  const otro = s.ganador === s.alto ? "bajo" : "alto";
  const esc = tocarSerie(escenarioFutbolVacio(), "playoff-3", otro);
  const b = resolverChampions(IDS, datos, esc);
  const t = b.series.find((x) => x.clave === "playoff-3")!;
  assert.equal(t.ganador, s[otro]);
  assert.ok(t.elegida);
  assert.ok(b.series.some((x) => x.ronda === "octavos" && x.bajo === s[otro]));
  assert.deepEqual(tocarSerie(esc, "playoff-3", otro).llave, {});
});

test("los cruces que publique la UEFA mandan sobre el ⇄", () => {
  // Con los marcadores reales (como si fueran tu quiniela), la tabla es la real y los cruces caben.
  const quiniela = Object.fromEntries(C.partidos.slice(108).map(([, , gl, gv], i) => [1000 + i, [gl, gv] as const]));
  const conLlave = { ...datos, llave: C.playoff.map(([local, visita], i) => ({ partido: i, local, visita, inicia_en: "", nombre: "", gl: null, gv: null, penales: null })) };
  const r = resolverChampions(IDS, conLlave, tocarSorteo(tocarSorteo(escenarioFutbolVacio(), 0), 2), quiniela);
  assert.deepEqual(r.orden.slice(0, 24), IDS.slice(0, 24));
  assert.ok(r.sorteoFijo);
  const cruces = new Set(C.playoff.map(([a, b]) => [a, b].sort().join("|")));
  for (const s of r.series.filter((x) => x.ronda === "playoff")) assert.ok(cruces.has([s.alto, s.bajo].sort().join("|")), `${s.alto}–${s.bajo}`);
});

test("el enlace ida y vuelta", () => {
  let esc = escenarioFutbolVacio();
  esc = tocarFutbol(esc, pendientes[0]!.partido, "L");
  esc = tocarFutbol(esc, pendientes[5]!.partido, "E");
  esc = tocarFutbol(esc, pendientes[35]!.partido, "V");
  esc = tocarSorteo(tocarSorteo(esc, 0), 3);
  esc = tocarSerie(tocarSerie(esc, "octavos-2", "bajo"), "final", "alto");
  const texto = codificarFutbol(pendientes, esc);
  assert.match(texto, /^[0LEV]+\.[0-9a-f]?\.[0ab]*$/);
  assert.deepEqual(leerFutbol(texto, pendientes), esc);
  assert.equal(codificarFutbol(pendientes, escenarioFutbolVacio()), "");
  assert.deepEqual(leerFutbol("", pendientes), escenarioFutbolVacio());
  assert.deepEqual(leerFutbol("xyz.zz.qq", pendientes), escenarioFutbolVacio());
});

// ─── Liga MX: el Clausura/Apertura real más reciente, cortado tras la jornada 9 (81 jugados) ──

const M = F.ligamx[5] as { tabla: string[]; partidos: [string, string, number, number][] };
const IDS_MX = M.tabla;
const jugMx = M.partidos.slice(0, 81);
const eloMx = fuerzaFutbol(jugMx.map(([local, visita, gl, gv]) => ({ local, visita, gl, gv })), FUERZA_LIGA_MX);
const pendMx: PendienteSimFutbol[] = M.partidos.slice(81).map(([local, visita], i) => {
  const q = probabilidadesFutbol(eloMx.get(local) ?? 1500, eloMx.get(visita) ?? 1500, FUERZA_LIGA_MX);
  return { partido: 5000 + i, local, visita, inicia_en: "2027-03-10T02:00:00Z", jornada: 10 + Math.floor(i / 9), nombre: `Jornada ${10 + Math.floor(i / 9)}`,
    fuente: "fuerza", prob: { local: q.local, empate: q.empate, visita: q.visita }, lambda: [q.lambdaLocal, q.lambdaVisita] };
});
const datosMx = { jugados: jugMx, pendientes: pendMx, fuerza: Object.fromEntries(eloMx) };

test("Liga MX: con los resultados reales (y sus goles) sale la tabla final real", () => {
  const quiniela: Record<number, [number, number]> = {};
  M.partidos.slice(81).forEach(([, , gl, gv], i) => { quiniela[5000 + i] = [gl, gv]; });
  const r = resolverLigaMx(IDS_MX, datosMx, escenarioFutbolVacio(), quiniela);
  assert.deepEqual(r.orden, M.tabla);
});

test("Liga MX: Liguilla 1–8 · 2–7 · 3–6 · 4–5, re-siembra y orígenes", () => {
  const r = resolverLigaMx(IDS_MX, datosMx, escenarioFutbolVacio());
  assert.deepEqual(r.series.map((s) => s.clave), CLAVES_LIGUILLA);
  const lugar = (id: string) => r.orden.indexOf(id) + 1;
  assert.deepEqual(r.series.slice(0, 4).map((s) => [lugar(s.alto), lugar(s.bajo)]), [[1, 8], [2, 7], [3, 6], [4, 5]]);
  // La re-siembra: el mejor que queda contra el peor.
  const vivos = r.series.slice(0, 4).map((s) => lugar(s.ganador)).sort((a, b) => a - b);
  assert.deepEqual(r.reorden, [[vivos[0], vivos[3]], [vivos[1], vivos[2]]]);
  for (const s of r.series.slice(4)) for (const id of [s.alto, s.bajo]) assert.equal(r.series.find((x) => x.clave === s.de[id])?.ganador, id);
  assert.equal(r.series.at(-1)!.ganador, r.campeon);
});

test("Liga MX: si el 8 elimina al 1, las semis se reordenan (el 2 contra el 8)", () => {
  let esc = escenarioFutbolVacio();
  esc = tocarSerie(esc, "cuartos-0", "bajo");
  for (const k of ["cuartos-1", "cuartos-2", "cuartos-3"]) esc = tocarSerie(esc, k, "alto");
  const r = resolverLigaMx(IDS_MX, datosMx, esc);
  assert.deepEqual(r.reorden, [[2, 8], [3, 4]]);
});

test("Liga MX: el enlace guarda partidos y series, sin sorteo", () => {
  let esc = tocarFutbol(escenarioFutbolVacio(), 5000, "E");
  esc = tocarFutbol(esc, 5071, "V");
  esc = tocarSerie(esc, "semis-1", "bajo");
  const t = codificarFutbol(pendMx, esc, CLAVES_LIGUILLA);
  assert.ok(t.startsWith("E"));
  assert.match(t, /\.\.00000b$/);
  assert.deepEqual(leerFutbol(t, pendMx, CLAVES_LIGUILLA), esc);
});
