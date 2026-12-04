import assert from "node:assert/strict";
import { test } from "node:test";
import { deCampo, paraCampo } from "./panel-textos.ts";

test("la hora del panel es la de la Ciudad de México (UTC−6, sin horario de verano)", () => {
  assert.equal(deCampo("2026-12-05T19:00"), "2026-12-06T01:00:00.000Z");
  assert.equal(deCampo("2027-07-10T19:00"), "2027-07-11T01:00:00.000Z");
  assert.equal(paraCampo("2026-12-06T01:00:00.000Z"), "2026-12-05T19:00");
});
test("lo que se escribe vuelve igual al campo", () => {
  for (const hora of ["2026-12-05T00:00", "2026-12-31T23:59", "2027-01-01T00:30", "2027-03-14T02:30", "2027-11-07T01:30"]) assert.equal(paraCampo(deCampo(hora)), hora);
});
test("lo que no es una fecha y hora no se manda", () => {
  for (const mala of ["", "2026-12-05", "2026-12-05 19:00", "2026-13-05T19:00", "2026-02-30T19:00", "2026-12-05T25:00", "mañana"]) assert.equal(deCampo(mala), null);
  assert.equal(paraCampo(null), "");
});
