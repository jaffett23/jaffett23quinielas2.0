import assert from "node:assert/strict";
import { test } from "node:test";
import { desaparecidos, filaAmericano, filaFutbol, parametroLive } from "./vivo-ligero.ts";

test("futbol: marcador, estatus y minuto de la consulta en vivo", () => {
  const f = { fixture: { id: 5, status: { short: "2H", elapsed: 67, extra: null } }, league: { id: 39 }, goals: { home: 1, away: 1 }, score: { penalty: { home: null, away: null } } };
  assert.deepEqual(filaFutbol(f), { id: "futbol:5", estatus: "en_curso", goles_local: 1, goles_visitante: 1, penales: null, minuto: "67'" });
  assert.equal(filaFutbol({ ...f, fixture: { id: 5, status: { short: "HT", elapsed: 45 } } }).minuto, "MT");
  const pen = filaFutbol({ ...f, fixture: { id: 5, status: { short: "PEN", elapsed: 120 } }, score: { penalty: { home: 3, away: 4 } } });
  assert.deepEqual([pen.estatus, pen.penales, pen.minuto], ["final", "visitante", null]);
});
test("NFL: el reloj tal como viene", () => {
  const g = { game: { id: 9, status: { short: "Q2", timer: "08:31" } }, league: { id: 1 }, scores: { home: { total: 7 }, away: { total: 3 } } };
  assert.deepEqual(filaAmericano(g), { id: "americano:9", estatus: "en_curso", goles_local: 7, goles_visitante: 3, penales: null, minuto: "Q2 08:31" });
});
test("lo que estaba en juego y ya no sale se pide por id, solo del deporte consultado", () => {
  const r = desaparecidos(["futbol:1", "futbol:2", "americano:3"], new Set(["futbol:1"]), new Set(["futbol"]));
  assert.deepEqual(r, { futbol: ["2"], americano: [] });
});

test("live: una sola liga pide todo; dos o más van juntas", () => {
  assert.equal(parametroLive([2]), "all");
  assert.equal(parametroLive([39, 140, 2]), "39-140-2");
  assert.equal(parametroLive([]), "all");
});
