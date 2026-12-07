import assert from "node:assert/strict";
import { test } from "node:test";
import { estadoDeVisita, fichaDeVisita, marchaDeVisita, type EleccionReto } from "./retos-uep.ts";

const AHORA = Date.parse("2026-12-13T15:00:00Z");
const enHoras = (h: number) => new Date(AHORA + h * 3_600_000).toISOString();
// Real Sociedad (10) contra Barcelona (20).
const eleccion = (equipo: number, extra: Partial<EleccionReto> = {}): EleccionReto => ({
  equipoId: equipo, localId: 10, visitanteId: 20, iniciaEn: enHoras(2), estatus: "programado", resultado: null, ...extra,
});

test("visitante que gana: logrado; que empata o pierde: perdido", () => {
  assert.equal(estadoDeVisita(eleccion(20, { estatus: "final", iniciaEn: enHoras(-3), resultado: "gano" }), false, AHORA), "logrado");
  assert.equal(estadoDeVisita(eleccion(20, { estatus: "final", iniciaEn: enHoras(-3), resultado: "fallo" }), false, AHORA), "perdido");
});

test("visitante en juego o por jugar: sigue abierto", () => {
  assert.equal(estadoDeVisita(eleccion(20), false, AHORA), "abierto");
  assert.equal(estadoDeVisita(eleccion(20, { estatus: "en_curso", iniciaEn: enHoras(-1) }), false, AHORA), "abierto");
});

test("elegir a un local se pierde cuando empieza su partido, no antes", () => {
  assert.equal(estadoDeVisita(eleccion(10), false, AHORA), "abierto");
  assert.equal(estadoDeVisita(eleccion(10, { iniciaEn: enHoras(0) }), false, AHORA), "perdido");
  assert.equal(estadoDeVisita(eleccion(10, { estatus: "en_curso", iniciaEn: enHoras(1) }), false, AHORA), "perdido");
  // Aunque el local gane, el reto no cobra.
  assert.equal(estadoDeVisita(eleccion(10, { estatus: "final", iniciaEn: enHoras(-3), resultado: "gano" }), false, AHORA), "perdido");
});

test("sin elegir: abierto hasta que cierra la jornada", () => {
  assert.equal(estadoDeVisita(null, false, AHORA), "abierto");
  assert.equal(estadoDeVisita(null, true, AHORA), "perdido");
});

test("un aplazado anula la elección y el reto vuelve a estar abierto", () => {
  const anulada = eleccion(20, { estatus: "pospuesto", anulada: true, iniciaEn: enHoras(-1) });
  assert.equal(estadoDeVisita(anulada, false, AHORA), "abierto");
  assert.equal(estadoDeVisita(anulada, true, AHORA), "perdido");
});

test("la ficha «+15» solo en visitantes elegibles y mientras se pueda cumplir", () => {
  const base = { estado: "abierto" as const, esVisitante: true, esMio: false, libre: true, eligioLocal: false };
  assert.equal(fichaDeVisita(base), "mas");
  assert.equal(fichaDeVisita({ ...base, esVisitante: false }), null);
  assert.equal(fichaDeVisita({ ...base, libre: false }), null);
  assert.equal(fichaDeVisita({ ...base, libre: false, esMio: true }), "mas");
  assert.equal(fichaDeVisita({ ...base, eligioLocal: true }), null);
  assert.equal(fichaDeVisita({ ...base, estado: "perdido" }), null);
  assert.equal(fichaDeVisita({ ...base, estado: "logrado", esMio: true }), "cobrado");
  assert.equal(fichaDeVisita({ ...base, estado: "logrado" }), null);
  assert.equal(fichaDeVisita({ ...base, estado: null }), null);
});

test("la marcha del visitante", () => {
  assert.equal(marchaDeVisita(1, 0), "gana");
  assert.equal(marchaDeVisita(1, 1), "empata");
  assert.equal(marchaDeVisita(0, 2), "pierde");
  assert.equal(marchaDeVisita(null, 0), null);
});
