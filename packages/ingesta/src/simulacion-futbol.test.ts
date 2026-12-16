import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcularSimulacionFutbol, type EntradaFutbolBase } from "./simulacion-futbol.ts";

// Los datos reales que usan las reglas: la Champions 2025-26 a falta de dos jornadas (como la de
// 2026-27 el 16 de diciembre) y el Apertura 2026 de la Liga MX con el Clausura 2026 como anterior.
const F = JSON.parse(readFileSync(new URL("../../reglas/src/datos-prueba/futbol-2023-2026.json", import.meta.url), "utf8"));
type M = [string, string, number, number];
const pend = (ps: M[], prov?: (i: number) => EntradaFutbolBase["pendientes"][number]["proveedor"]) =>
  ps.map(([local, visita], i) => ({ partido: i + 1, local, visita, inicia_en: "2027-01-20T20:00:00Z", jornada: 7, nombre: "Jornada 7", proveedor: prov?.(i) ?? null }));

const ucl: EntradaFutbolBase = {
  liga: "champions", temporada: 4, equipos: F.champions[1].tabla,
  jugados: F.champions[1].partidos.slice(0, 108), pendientes: pend(F.champions[1].partidos.slice(108), (i) => (i === 0 ? { local: 45, empate: 45, visita: 10 } : null)),
  llave: [], previos: [], huella: "prueba", huella_guardada: null,
};

test("Champions: lo que se guarda trae fuerza, pendientes con fuente y la simulación; determinista", () => {
  const a = calcularSimulacionFutbol(ucl, { vueltas: 300, ahora: new Date("2026-12-16T00:00:00Z") });
  assert.deepEqual(a, calcularSimulacionFutbol(ucl, { vueltas: 300, ahora: new Date("2026-12-16T00:00:00Z") }));
  assert.equal(a.formato, "champions");
  assert.equal(Object.keys(a.equipos).length, 36);
  assert.equal(a.pendientes.length, 36);
  assert.equal(a.pendientes[0]!.fuente, "proveedor");
  assert.deepEqual(a.pendientes[0]!.proveedor, { local: 45, empate: 45, visita: 10 });
  assert.ok(a.pendientes[0]!.prob.local > a.pendientes[0]!.prob.visita);
  assert.ok(a.pendientes.slice(1).every((p) => p.fuente === "fuerza" && p.proveedor === undefined));
  for (const p of a.pendientes) assert.ok(Math.abs(p.prob.local + p.prob.empate + p.prob.visita - 1) < 0.003);
  // Elo de suma cero: el promedio sigue en la base.
  const elos = Object.values(a.fuerza);
  assert.ok(Math.abs(elos.reduce((s, x) => s + x, 0) / elos.length - 1500) < 0.5);
});

test("un proveedor roto (no suma 100) no se usa: vuelve a Fuerza 23", () => {
  const roto = { ...ucl, pendientes: pend(F.champions[1].partidos.slice(108), () => ({ local: 45, empate: 45, visita: 45 })) };
  const a = calcularSimulacionFutbol(roto, { vueltas: 50 });
  assert.ok(a.pendientes.every((p) => p.fuente === "fuerza"));
});

test("Liga MX: arranca con el torneo anterior arrastrado y simula la Liguilla", () => {
  const mx: EntradaFutbolBase = {
    liga: "liga-mx", temporada: 18, equipos: F.ligamx[5].tabla, jugados: [], pendientes: pend(F.ligamx[5].partidos),
    llave: [], previos: F.ligamx[4].partidos, huella: "mx", huella_guardada: null,
  };
  const a = calcularSimulacionFutbol(mx, { vueltas: 300 });
  assert.equal(a.pendientes.length, 153);
  assert.ok(Object.values(a.fuerza).some((x) => Math.abs(x - 1500) > 20), "la fuerza no arranca plana");
  const sinPrevia = calcularSimulacionFutbol({ ...mx, previos: [] }, { vueltas: 50 });
  assert.ok(Object.values(sinPrevia.fuerza).every((x) => x === 1500));
  const campeon = Object.values(a.equipos).reduce((s, x) => s + x.campeon, 0);
  assert.ok(Math.abs(campeon - 1) < 0.01);
});
