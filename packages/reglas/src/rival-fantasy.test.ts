import { test } from "node:test";
import assert from "node:assert/strict";
import { dificultadRival, formaReciente, temporadaJugador, umbralDificultad, type PartidoJugado } from "./rival-fantasy.ts";

test("el umbral crece con la liga y nunca baja de 3", () => {
  assert.equal(umbralDificultad(20), 5);
  assert.equal(umbralDificultad(18), 5);
  assert.equal(umbralDificultad(36), 9);
  assert.equal(umbralDificultad(8), 3);
});

test("compara los dos lugares: el 18 contra el 19 es parejo, el 1 contra el 19 es fácil", () => {
  assert.equal(dificultadRival(18, 19, 20), "parejo");
  assert.equal(dificultadRival(1, 19, 20), "facil");
  assert.equal(dificultadRival(19, 1, 20), "dificil");
});

test("en el umbral exacto ya cambia; uno antes, parejo", () => {
  assert.equal(dificultadRival(3, 8, 20), "facil");
  assert.equal(dificultadRival(3, 7, 20), "parejo");
  assert.equal(dificultadRival(8, 3, 20), "dificil");
  assert.equal(dificultadRival(7, 3, 20), "parejo");
});

test("casos reales de la J18 de LaLiga (22 dic 2026)", () => {
  assert.equal(dificultadRival(3, 11, 20), "facil");   // Atlético (3.º) en Rayo (11.º)
  assert.equal(dificultadRival(8, 14, 20), "facil");   // Real Sociedad (8.º) contra Osasuna (14.º)
  assert.equal(dificultadRival(5, 7, 20), "parejo");   // Sevilla (5.º) en Villarreal (7.º)
  assert.equal(dificultadRival(1, 10, 20), "facil");   // Barcelona (1.º) en Espanyol (10.º)
});

const p = (jornada: number, inicia_en: string, puntos: number, minutos = 90, extra: Partial<PartidoJugado> = {}): PartidoJugado =>
  ({ jornada, inicia_en, puntos, minutos, titular: minutos >= 60, goles: 0, asistencias: 0, atajadas: 0, recibidos: 1, ...extra });

test("la forma va por fecha jugada: el adelantado entra donde se jugó", () => {
  const f = formaReciente([
    p(13, "2026-11-22", 6), p(14, "2026-11-29", 1), p(23, "2026-12-02", 1), p(15, "2026-12-06", -1),
    p(16, "2026-12-13", 1), p(17, "2026-12-20", 11),
  ]);
  assert.deepEqual(f.map((x) => x.jornada), [14, 23, 15, 16, 17]);
  assert.deepEqual(f.map((x) => x.puntos), [1, 1, -1, 1, 11]);
});

test("ida y vuelta: una jornada, puntos y minutos sumados", () => {
  const f = formaReciente([p(7, "2027-02-17", 3, 90), p(7, "2027-02-24", 5, 70), p(6, "2027-01-28", 2)]);
  assert.deepEqual(f, [{ jornada: 6, puntos: 2, minutos: 90 }, { jornada: 7, puntos: 8, minutos: 160 }]);
});

test("con menos de 5 jornadas devuelve las que hay", () => {
  assert.equal(formaReciente([p(1, "2026-08-15", 2)]).length, 1);
  assert.equal(formaReciente([]).length, 0);
});

test("la temporada solo cuenta los partidos que jugó", () => {
  const t = temporadaJugador([
    p(1, "a", 6, 90, { goles: 1, recibidos: 0 }), p(2, "b", 0, 0), p(3, "c", 2, 30, { asistencias: 1 }), p(4, "d", 4, 90, { recibidos: 0, atajadas: 5 }),
  ]);
  assert.equal(t.jugados, 3);
  assert.equal(t.titular, 2);
  assert.equal(t.puntos, 12);
  assert.equal(t.porPartido, 4);
  assert.equal(t.goles, 1);
  assert.equal(t.asistencias, 1);
  assert.equal(t.enCero, 2);
  assert.equal(t.atajadas, 5);
});

test("sin partidos jugados, todo en cero y sin dividir entre cero", () => {
  const t = temporadaJugador([p(1, "a", 0, 0)]);
  assert.equal(t.jugados, 0);
  assert.equal(t.porPartido, 0);
});
