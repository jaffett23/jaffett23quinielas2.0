import assert from "node:assert/strict";
import { test } from "node:test";
import type { Minijuegos } from "../app/panel/tipos.ts";
import { modos, modosDe, tarjetasMinijuegos } from "./panel-minijuegos.ts";
import { tiempo } from "./panel-textos.ts";

const vacio: Minijuegos = { hoy: "2026-12-26", desde: null, personas: 0, personas_antes: 0, personas_hoy: 0, partidas: 0, partidas_antes: 0, segundos: 0, segundos_antes: 0, mediana: 0, serie: Array(30).fill(0), modos: [] };

test("el tiempo en segundos, minutos y horas", () => {
  assert.deepEqual([0, 45, 59.6, 60, 720, 3599, 3600, 12000].map(tiempo), ["0 s", "45 s", "1 min", "1 min", "12 min", "1 h", "1 h", "3 h 20 min"]);
});
test("sin partidas no se divide entre cero", () => {
  assert.deepEqual(tarjetasMinijuegos(vacio).map((k) => k.cifra), ["0", "0 s", "0"]);
  assert.deepEqual(modos(vacio), []);
  assert.equal(modos({ ...vacio, modos: [{ modo: "mira", personas: 1, partidas: 0, terminadas: 0, segundos: 9 }] })[0]!.celdas[5], "—");
});
test("las tres tarjetas y el renglón por modo", () => {
  const d = { ...vacio, personas: 4, personas_antes: 1, partidas: 10, segundos: 600, segundos_antes: 720, mediana: 90, modos: [{ modo: "mueve", personas: 4, partidas: 10, terminadas: 9, segundos: 90 }] };
  const [p, t, n] = tarjetasMinijuegos(d);
  assert.equal(p!.cambio!.texto, "+3");
  assert.deepEqual([t!.cifra, t!.cambio!.texto, t!.cambio!.clase], ["10 min", "−2 min", "baja"]);
  assert.match(n!.pie, /^2\.5 /);
  assert.deepEqual(modos(d)[0]!.celdas, ["Tú la mueves", "4", "10", "90 %", "2 min", "9 s"]);
});
test("qué modos jugó cada quien", () => {
  const f = { id: "a", usuario: "a", pais: "MX", partidas: 6, segundos: 60, ultimo: "2026-12-28", semilla: null, puestos: [] };
  assert.equal(modosDe({ ...f, modos: [{ modo: "mira", partidas: 6 }] }), "Elige y mira");
  assert.equal(modosDe({ ...f, modos: [{ modo: "tiros", partidas: 4 }, { modo: "mira", partidas: 2 }] }), "Tres tiros 4 · Elige y mira 2");
});
