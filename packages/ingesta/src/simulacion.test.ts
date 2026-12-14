import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcularSimulacion, equiposNfl, type EntradaNfl } from "./simulacion.ts";

// La temporada 2025 real: los primeros 207 partidos como jugados y los 65 últimos pendientes,
// como estaba la de 2026 el 14 de diciembre.
const datos = JSON.parse(readFileSync(new URL("../../reglas/src/datos-prueba/nfl-2023-2025.json", import.meta.url), "utf8")) as {
  divisiones: Record<string, string>; temporadas: Record<string, { reg: [string, string, number, number][] }>;
};
const reg = datos.temporadas["2025"]!.reg;
const entrada: EntradaNfl = {
  temporada: 1,
  equipos: Object.entries(datos.divisiones).map(([id, division]) => ({ id, division })),
  jugados: reg.slice(0, 207),
  pendientes: reg.slice(207).map(([local, visita], i) => ({ partido: i + 1, local, visita, inicia_en: "2026-12-20T18:00:00Z", jornada: 20, nombre: "Semana 16" })),
  huella: "prueba",
  huella_guardada: null,
};

test("equiposNfl exige 32 equipos en 8 divisiones de 4 y saca la conferencia", () => {
  const eq = equiposNfl(entrada.equipos);
  assert.equal(eq.length, 32);
  assert.equal(eq.filter((e) => e.conferencia === "AFC").length, 16);
  assert.throws(() => equiposNfl(entrada.equipos.slice(1)), /32 equipos/);
  assert.throws(() => equiposNfl([...entrada.equipos.slice(1), { id: "X", division: "Liga Norte" }]), /conferencia/);
});

test("calcularSimulacion: probabilidades de Fuerza 23, siete por conferencia y determinista", () => {
  const a = calcularSimulacion(entrada, { vueltas: 400, ahora: new Date("2026-12-14T00:00:00Z") });
  const b = calcularSimulacion(entrada, { vueltas: 400, ahora: new Date("2026-12-14T00:00:00Z") });
  assert.deepEqual(a, b);
  assert.equal(a.pendientes.length, 65);
  assert.equal(a.partidos.length, 65);
  for (const p of a.pendientes) assert.ok(p.prob > 0 && p.prob < 1);
  // Cada vuelta clasifica a 14: la suma de probabilidades es 14.
  const suma = Object.values(a.equipos).reduce((s, e) => s + e.playoffs, 0);
  assert.ok(Math.abs(suma - 14) < 0.05, `suma ${suma}`);
  // El Elo se mueve y se conserva (Elo es de suma cero).
  const elos = Object.values(a.fuerza);
  assert.ok(Math.abs(elos.reduce((s, x) => s + x, 0) / elos.length - 1500) < 0.5);
  assert.ok(Math.max(...elos) > 1600 && Math.min(...elos) < 1400);
});

test("la entrada que no trae nada del mercado no lo inventa: solo Fuerza 23 decide la probabilidad", () => {
  const a = calcularSimulacion(entrada, { vueltas: 50 });
  const p = a.pendientes[0]!;
  // Local más fuerte o más débil, el local siempre lleva su ventaja de 48 puntos de Elo.
  const esperado = 1 / (1 + 10 ** (-(a.fuerza[p.local]! + 48 - a.fuerza[p.visita]!) / 400));
  assert.ok(Math.abs(p.prob - esperado) < 0.002);
});
