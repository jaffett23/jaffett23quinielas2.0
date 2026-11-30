import assert from "node:assert/strict";
import { test } from "node:test";
import { mercadoDe, type Casa } from "./mercado.ts";

const futbol = (l: string, e: string, v: string, totales: [string, string, string][] = []): Casa => ({ bets: [
  { id: 1, name: "Match Winner", values: [{ value: "Home", odd: l }, { value: "Draw", odd: e }, { value: "Away", odd: v }] },
  { id: 5, name: "Goals Over/Under", values: totales.flatMap(([n, o, u]) => [{ value: `Over ${n}`, odd: o }, { value: `Under ${n}`, odd: u }]) },
] });

test("futbol: tres vías sin margen que suman uno", () => {
  const m = mercadoDe([futbol("2.05", "3.10", "3.75")], "futbol")!;
  assert.ok(Math.abs(m.local + m.empate! + m.visitante - 1) < 0.002);
  assert.ok(m.local > m.empate! && m.empate! > m.visitante);
  assert.equal(m.linea, null);
});

test("futbol: el total es el más parejo, no el primero", () => {
  const m = mercadoDe([futbol("2.05", "3.10", "3.75", [["1.5", "1.40", "3.00"], ["2.5", "2.30", "1.62"], ["3.5", "4.33", "1.22"]])], "futbol")!;
  assert.equal(m.total, 2.5);
});

test("la mediana entre casas aguanta un precio disparatado", () => {
  const m = mercadoDe([futbol("2.00", "3.20", "3.80"), futbol("2.05", "3.10", "3.75"), futbol("9.00", "3.10", "1.10")], "futbol")!;
  assert.ok(m.local > 0.4 && m.local < 0.5);
});

test("sin precio de empate en futbol no hay línea", () => {
  const casa: Casa = { bets: [{ id: 1, name: "Match Winner", values: [{ value: "Home", odd: "2.0" }, { value: "Away", odd: "3.0" }] }] };
  assert.equal(mercadoDe([casa], "futbol"), null);
  assert.equal(mercadoDe([], "futbol"), null);
});

test("americano: sin empate, con la línea del local y el total", () => {
  const casa: Casa = { bets: [
    { id: 1, name: "Home/Away", values: [{ value: "Home", odd: "1.52" }, { value: "Away", odd: "2.61" }] },
    { id: 2, name: "Asian Handicap", values: [{ value: "Home -1", odd: "1.55" }, { value: "Away -1", odd: "2.30" }, { value: "Home -3", odd: "1.90" }, { value: "Away -3", odd: "1.92" }, { value: "Home +1", odd: "1.44" }, { value: "Away +1", odd: "2.62" }] },
    { id: 3, name: "Over/Under", values: [{ value: "Over 39.5", odd: "1.50" }, { value: "Under 39.5", odd: "2.50" }, { value: "Over 44.5", odd: "1.95" }, { value: "Under 44.5", odd: "1.74" }] },
  ] };
  const m = mercadoDe([casa], "americano")!;
  assert.equal(m.empate, null);
  assert.equal(m.linea, -3);
  assert.equal(m.total, 44.5);
  assert.ok(m.local > 0.6 && Math.abs(m.local + m.visitante - 1) < 0.002);
});

test("un momio que no es número se ignora", () => {
  const m = mercadoDe([futbol("abc", "3.10", "3.75"), futbol("2.05", "3.10", "3.75")], "futbol")!;
  assert.ok(m.local > 0.4);
});
