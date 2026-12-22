import assert from "node:assert/strict";
import { test } from "node:test";
import { marcasUep } from "./marcas-uep.ts";

const ver = (m: Map<number, string>) => Object.fromEntries(m);

test("gana, falla y un hueco después de empezar", () => {
  assert.deepEqual(ver(marcasUep([13, 14, 15, 16], [{ numero: 16, resultado: "gano" }, { numero: 14, resultado: "fallo" }], 5)), { 14: "vida", 15: "vida", 16: "libra" });
});
test("con arranque fijo, no elegir desde la primera también cuesta", () => {
  assert.deepEqual(ver(marcasUep([1, 2], [{ numero: 2, resultado: "gano" }], 5, 1)), { 1: "vida", 2: "libra" });
});
test("una anulada no marca; si se eligió otra, manda esa", () => {
  assert.deepEqual(ver(marcasUep([3, 4], [{ numero: 3, resultado: "anulada" }, { numero: 4, resultado: "anulada" }, { numero: 4, resultado: "gano" }], 5)), { 4: "libra" });
});
test("lo que sigue sin calificar no marca", () => {
  assert.deepEqual(ver(marcasUep([3], [{ numero: 3, resultado: null }], 5)), {});
});
test("sin vidas se deja de contar, y sin haber jugado no hay marcas", () => {
  assert.deepEqual(ver(marcasUep([1, 2, 3], [{ numero: 1, resultado: "fallo" }], 2)), { 1: "vida", 2: "vida" });
  assert.deepEqual(ver(marcasUep([1, 2], [], 5)), {});
});
