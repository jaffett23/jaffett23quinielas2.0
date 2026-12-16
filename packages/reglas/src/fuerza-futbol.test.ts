import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FUERZA_CHAMPIONS, FUERZA_LIGA_MX, arrastrar, fuerzaFutbol, probabilidadesFutbol, type ParametrosFutbol } from "./fuerza-futbol.ts";

const F = JSON.parse(readFileSync(new URL("./datos-prueba/futbol-2023-2026.json", import.meta.url), "utf8"));

test("las tres probabilidades suman 1 y el empate sale solo (~25–28 % entre iguales)", () => {
  for (const p of [FUERZA_LIGA_MX, FUERZA_CHAMPIONS]) {
    const q = probabilidadesFutbol(1500, 1500, p);
    assert.ok(Math.abs(q.local + q.empate + q.visita - 1) < 1e-12);
    assert.ok(q.local > q.visita, "ventaja de local");
    assert.ok(q.empate > 0.22 && q.empate < 0.3, `empate ${q.empate}`);
    const n = probabilidadesFutbol(1500, 1500, p, true);
    assert.ok(Math.abs(n.local - n.visita) < 1e-12, "neutral: parejos");
    assert.ok(Math.abs(n.lambdaLocal + n.lambdaVisita - p.mu) < 1e-12, "los goles esperados suman los de la liga");
  }
});

test("más fuerza, más probabilidad y más goles", () => {
  const a = probabilidadesFutbol(1700, 1500, FUERZA_LIGA_MX), b = probabilidadesFutbol(1500, 1700, FUERZA_LIGA_MX);
  assert.ok(a.local > 0.6 && b.local < 0.3);
  assert.ok(a.lambdaLocal > a.lambdaVisita && b.lambdaLocal < b.lambdaVisita);
});

test("ganar sube, lo que uno gana el otro lo pierde, y una goleada mueve más", () => {
  const p = FUERZA_LIGA_MX;
  const r = fuerzaFutbol([{ local: "A", visita: "B", gl: 1, gv: 0 }], p);
  assert.ok(r.get("A")! > 1500 && Math.abs(r.get("A")! + r.get("B")! - 3000) < 1e-9);
  const g = fuerzaFutbol([{ local: "A", visita: "B", gl: 4, gv: 0 }], p);
  assert.ok(g.get("A")! > r.get("A")!);
  const e = fuerzaFutbol([{ local: "A", visita: "B", gl: 1, gv: 1 }], p);
  assert.ok(e.get("A")! < 1500, "empatar en casa entre iguales resta un poco");
});

test("el arrastre acerca a la media sin cruzarla", () => {
  const a = arrastrar(new Map([["A", 1600], ["B", 1400]]), FUERZA_LIGA_MX);
  assert.equal(a.get("A"), 1580);
  assert.equal(a.get("B"), 1420);
});

/** Pronostica cada partido ANTES de jugarse y mide (pérdida logarítmica, Brier). */
function calibracion(torneos: [string, string, number, number][][], p: ParametrosFutbol, apartar: number) {
  let r = new Map<string, number>(), ll = 0, br = 0, base = 0, n = 0;
  const frec = [0, 0, 0];
  for (const ps of torneos) for (const [, , gl, gv] of ps) frec[gl > gv ? 0 : gl < gv ? 2 : 1]!++;
  const tot = frec[0]! + frec[1]! + frec[2]!;
  torneos.forEach((ps, ti) => {
    r = ti === 0 ? new Map() : arrastrar(r, p);
    ps.forEach(([local, visita, gl, gv], i) => {
      const q = probabilidadesFutbol(r.get(local) ?? p.base, r.get(visita) ?? p.base, p);
      const o = gl > gv ? 0 : gl < gv ? 2 : 1, v = [q.local, q.empate, q.visita];
      if (ti > 0 || i >= apartar) {
        ll -= Math.log(v[o]!); base -= Math.log(frec[o]! / tot);
        br += v.reduce((s, x, j) => s + (x - (j === o ? 1 : 0)) ** 2, 0); n++;
      }
      r = fuerzaFutbol([{ local, visita, gl, gv }], p, r);
    });
  });
  return { ll: ll / n, base: base / n, br: br / n, n };
}

test("calibración Liga MX 2023–2026: mejor que no saber nada", () => {
  const c = calibracion(F.ligamx.map((t: { partidos: [string, string, number, number][] }) => t.partidos), FUERZA_LIGA_MX, 36);
  assert.equal(c.n, 882);
  assert.ok(c.ll < c.base - 0.03, `log ${c.ll.toFixed(3)} contra ${c.base.toFixed(3)}`);
  assert.ok(c.br < 0.62, `Brier ${c.br.toFixed(3)}`);
});

test("calibración Champions 2024-25 y 2025-26: mejor que no saber nada", () => {
  const c = calibracion(F.champions.map((t: { partidos: [string, string, number, number][] }) => t.partidos), FUERZA_CHAMPIONS, 36);
  assert.equal(c.n, 252);
  assert.ok(c.ll < c.base - 0.05, `log ${c.ll.toFixed(3)} contra ${c.base.toFixed(3)}`);
  assert.ok(c.br < 0.56, `Brier ${c.br.toFixed(3)}`);
});
