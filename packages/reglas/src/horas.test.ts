import assert from "node:assert/strict";
import { test } from "node:test";
import { horasPorConfirmar } from "./horas.ts";

const ahora = Date.parse("2026-12-02T20:00:00Z");
const p = (id: number, inicia_en: string, extra = {}) => ({ partido_id: id, inicia_en, estatus: "programado", ...extra });

test("diez a la misma hora, en febrero: por confirmar", () => {
  const j = Array.from({ length: 10 }, (_, i) => p(i, "2027-02-07T16:00:00Z"));
  assert.equal(horasPorConfirmar(j, ahora).size, 10);
});

test("los adelantados ya jugados y los fijados no cuentan; dos a la misma hora tampoco", () => {
  const j = [p(1, "2026-12-02T18:00:00Z", { estatus: "final" }), p(2, "2027-02-07T16:00:00Z"), p(3, "2027-02-07T16:00:00Z"), p(4, "2027-02-07T16:00:00Z", { hora_fijada: true })];
  assert.equal(horasPorConfirmar(j, ahora).size, 0);
});

test("a menos de 7 días se cree: la última jornada se juega toda a la vez", () => {
  const j = Array.from({ length: 10 }, (_, i) => p(i, "2026-12-06T20:00:00Z"));
  assert.equal(horasPorConfirmar(j, ahora).size, 0);
});
