import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simularFutbol, lambdasDesdeProbabilidades, type EntradaFutbol, type PartidoLlave } from "./simulacion-futbol.ts";
import { FUERZA_CHAMPIONS, FUERZA_LIGA_MX, fuerzaFutbol, probabilidadesFutbol, type ParametrosFutbol } from "./fuerza-futbol.ts";
import { llaveChampions, type SorteoChampions } from "./eliminatorias-futbol.ts";

const F = JSON.parse(readFileSync(new URL("./datos-prueba/futbol-2023-2026.json", import.meta.url), "utf8"));
type Pierna = [string, string, number, number, string | null];
const P = (m: Pierna[]) => m.map(([local, visita, gl, gv]) => ({ local, visita, gl, gv }));
const llave = (m: Pierna[]): PartidoLlave[] => m.map(([local, visita, gl, gv, p]) => ({ local, visita, gl, gv, ...(p ? { penales: p === "L" ? local : visita } : {}) }));

/** La temporada cortada en `jugados` partidos; lo demás, pendiente con Fuerza 23. */
function entrada(formato: "champions" | "liga-mx", t: { tabla: string[]; partidos: Pierna[] }, jugados: number, p: ParametrosFutbol): EntradaFutbol {
  const ps = P(t.partidos), hechos = ps.slice(0, jugados);
  const elo = Object.fromEntries(fuerzaFutbol(hechos, p));
  const pendientes = ps.slice(jugados).map((x) => {
    const q = probabilidadesFutbol(elo[x.local] ?? p.base, elo[x.visita] ?? p.base, p);
    return { local: x.local, visita: x.visita, lambdaLocal: q.lambdaLocal, lambdaVisita: q.lambdaVisita };
  });
  return { formato, equipos: t.tabla, jugados: hechos, pendientes, elo, parametros: p, vueltas: 2000 };
}
const suma = (s: ReturnType<typeof simularFutbol>, k: "top8" | "top24" | "octavos" | "cuartos" | "semis" | "final" | "campeon") =>
  Object.values(s.equipos).reduce((a, x) => a + (x[k] ?? 0), 0);
const cerca = (a: number, b: number, tol = 0.02) => Math.abs(a - b) <= tol;

test("Champions a falta de dos jornadas: las cuentas cuadran (8 · 24 · 16 · 8 · 4 · 2 · 1)", () => {
  const s = simularFutbol(entrada("champions", F.champions[1], 108, FUERZA_CHAMPIONS));
  assert.ok(cerca(suma(s, "top8"), 8) && cerca(suma(s, "top24"), 24) && cerca(suma(s, "octavos"), 16));
  assert.ok(cerca(suma(s, "cuartos"), 8) && cerca(suma(s, "semis"), 4) && cerca(suma(s, "final"), 2) && cerca(suma(s, "campeon"), 1));
  for (const x of Object.values(s.equipos)) {
    assert.equal(x.lugares.length, 36);
    assert.ok(cerca(x.lugares.reduce((a, b) => a + b, 0), 1));
    assert.ok(x.campeon <= x.final && x.final <= x.semis && x.semis <= x.cuartos && x.cuartos <= x.octavos! && x.top8 <= x.top24!);
  }
  assert.equal(s.partidos.length, 36);
});

test("Liga MX a falta de siete jornadas: 8 a cuartos, 4 a semis, un campeón", () => {
  const s = simularFutbol(entrada("liga-mx", F.ligamx[5], 90, FUERZA_LIGA_MX));
  assert.ok(cerca(suma(s, "top8"), 8) && cerca(suma(s, "cuartos"), 8) && cerca(suma(s, "semis"), 4) && cerca(suma(s, "final"), 2) && cerca(suma(s, "campeon"), 1));
  for (const x of Object.values(s.equipos)) { assert.equal(x.top24, undefined); assert.equal(x.octavos, undefined); assert.equal(x.cuartos, x.top8); }
});

test("determinista: la misma semilla da lo mismo; otra semilla, otra cosa", () => {
  const e = { ...entrada("liga-mx", F.ligamx[4], 120, FUERZA_LIGA_MX), vueltas: 500 };
  assert.deepEqual(simularFutbol(e), simularFutbol(e));
  assert.notDeepEqual(simularFutbol(e), simularFutbol({ ...e, semilla: "otra" }));
});

test("los resultados de cada pendiente siguen a sus goles esperados", () => {
  const e = entrada("champions", F.champions[0], 108, FUERZA_CHAMPIONS);
  const s = simularFutbol({ ...e, vueltas: 4000 });
  s.partidos.forEach((x, g) => {
    const p = e.pendientes[g]!;
    const q = probabilidadesFutbol(e.elo[p.local] ?? 1500, e.elo[p.visita] ?? 1500, FUERZA_CHAMPIONS);
    assert.ok(cerca(x.prob.local, q.local, 0.03) && cerca(x.prob.empate, q.empate, 0.03), `${p.local}–${p.visita}`);
  });
});

test("«qué necesita»: ganar nunca te deja peor que perder", () => {
  const s = simularFutbol({ ...entrada("liga-mx", F.ligamx[5], 126, FUERZA_LIGA_MX), vueltas: 4000 });
  let vistos = 0;
  for (const x of s.partidos) for (const [id, gana, pierde] of [[x.local, x.top8.local, x.top8.visita], [x.visita, x.top8.visita, x.top8.local]] as const) {
    if (gana[id] === undefined || pierde[id] === undefined) continue;
    vistos++;
    assert.ok(gana[id]! >= pierde[id]!, `${id}: ${gana[id]} < ${pierde[id]}`);
  }
  assert.ok(vistos > 5);
});

test("con todo jugado sale la realidad: tabla, llave real con su sorteo y el campeón con 100 %", () => {
  const c = F.champions[0];
  const piernas: Pierna[] = [...c.playoff, ...c.octavos, ...c.cuartos, ...c.semis, ...c.final];
  const series = new Map<string, Pierna[]>();
  for (const x of piernas) { const k = [x[0], x[1]].sort().join("|"); series.set(k, [...(series.get(k) ?? []), x]); }
  const real = (x: { alto: string; bajo: string }) => {
    const ps = series.get([x.alto, x.bajo].sort().join("|"));
    if (!ps) throw new Error("no existió");
    let a = 0, b = 0, pen = "";
    for (const [l, , gl, gv, p] of ps) { if (l === x.alto) { a += gl; b += gv; } else { a += gv; b += gl; } if (p) pen = p === "L" ? l : ps.find((y) => y[4])![1]; }
    return a > b ? x.alto : a < b ? x.bajo : pen;
  };
  let sorteo: SorteoChampions | undefined;
  for (let m = 0; m < 2048 && !sorteo; m++) {
    const b = (i: number) => !!((m >> i) & 1);
    const s = { playoff: [b(0), b(1), b(2), b(3)], octavos: [b(4), b(5), b(6), b(7)], mitades: [b(8), b(9), b(10)] };
    try { llaveChampions(c.tabla, s, real); sorteo = s; } catch { /* sigue buscando */ }
  }
  assert.ok(sorteo);
  const s = simularFutbol({ formato: "champions", equipos: c.tabla, jugados: P(c.partidos), pendientes: [], elo: {}, parametros: FUERZA_CHAMPIONS, llave: { sorteo, partidos: llave(piernas) }, vueltas: 50 });
  c.tabla.forEach((id: string, i: number) => assert.equal(s.equipos[id]!.lugares[i], 1));
  const [l, v, gl, gv] = c.final[0] as Pierna;
  assert.equal(s.equipos[gl > gv ? l : v]!.campeon, 1);

  const t = F.ligamx[5];
  const m = simularFutbol({ formato: "liga-mx", equipos: t.tabla, jugados: P(t.partidos), pendientes: [], elo: {}, parametros: FUERZA_LIGA_MX, llave: { partidos: llave([...t.cuartos, ...t.semis, ...t.final]) }, vueltas: 50 });
  const campeon = Object.entries(m.equipos).find(([, x]) => x.campeon === 1)?.[0];
  assert.equal(F.equipos[campeon!], "Cruz Azul");
});

test("de las probabilidades del proveedor a goles esperados (ida y vuelta)", () => {
  for (const d of [-200, 0, 150, 400]) {
    const q = probabilidadesFutbol(1500 + d, 1500, FUERZA_LIGA_MX, true);
    const l = lambdasDesdeProbabilidades(q.local, q.visita, FUERZA_LIGA_MX);
    assert.ok(Math.abs(l.lambdaLocal - q.lambdaLocal) < 1e-6 && Math.abs(l.lambdaVisita - q.lambdaVisita) < 1e-6);
  }
  const p = lambdasDesdeProbabilidades(0.5, 0.25, FUERZA_LIGA_MX);
  assert.ok(p.lambdaLocal > p.lambdaVisita);
});
