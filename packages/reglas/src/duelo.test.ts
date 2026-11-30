import assert from "node:assert/strict";
import { test } from "node:test";
import { dueloDe, seLoLleva } from "./duelo.ts";

test("cuenta ganadas, empatadas y perdidas", () => {
  assert.deepEqual(dueloDe([[1, 10, 8], [2, 5, 5], [3, 4, 9]]), { ganadas: 1, empatadas: 1, perdidas: 1, racha: { de: "suya", largo: 1 } });
});
test("la racha es de las últimas seguidas, aunque lleguen desordenadas", () => {
  assert.deepEqual(dueloDe([[3, 9, 4], [1, 2, 8], [2, 7, 6]]).racha, { de: "mia", largo: 2 });
});
test("un empate en la última corta la racha", () => {
  assert.equal(dueloDe([[1, 9, 4], [2, 6, 6]]).racha, null);
});
test("sin jornadas no hay nada que contar", () => {
  assert.deepEqual(dueloDe([]), { ganadas: 0, empatadas: 0, perdidas: 0, racha: null });
});
test("un partido es de quien saca más de los tres puntos", () => {
  assert.equal(seLoLleva(3, 1), "yo");
  assert.equal(seLoLleva(0, 1), "pronos");
  assert.equal(seLoLleva(1, 1), "empate");
  assert.equal(seLoLleva(null, 2), null);
});
