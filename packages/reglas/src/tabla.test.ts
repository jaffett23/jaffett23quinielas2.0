import { test } from "node:test";
import assert from "node:assert/strict";
import { ordenarTabla, podio, type FilaTabla } from "./tabla.ts";

const f = (usuarioId: string, puntos: number, exactos = 0, resultados = 0, primera: string | null = "2026-01-01T00:00:00Z"): FilaTabla =>
  ({ usuarioId, puntos, exactos, resultados, primeraPrediccionEn: primera });

test("ordena por puntos, exactos, resultados y quien envió antes", () => {
  const t = ordenarTabla([
    f("d", 10, 1, 5, "2026-01-02T00:00:00Z"),
    f("a", 12),
    f("c", 10, 1, 5, "2026-01-01T00:00:00Z"),
    f("b", 10, 2, 4),
    f("e", 10, 1, 6),
  ]);
  assert.deepEqual(t.map((x) => x.usuarioId), ["a", "b", "e", "c", "d"]);
  assert.deepEqual(t.map((x) => x.puesto), [1, 2, 3, 4, 5]);
});

test("empate total comparte puesto y el siguiente se salta", () => {
  const t = ordenarTabla([f("a", 9), f("b", 7), f("c", 7), f("d", 5)]);
  assert.deepEqual(t.map((x) => x.puesto), [1, 2, 2, 4]);
});

test("sin predicciones va al final de su empate", () => {
  const t = ordenarTabla([f("a", 0, 0, 0, null), f("b", 0)]);
  assert.deepEqual(t.map((x) => x.usuarioId), ["b", "a"]);
});

test("el podio corta por puesto: un empate en el tercero entra completo", () => {
  const p = podio([f("a", 9), f("b", 8), f("c", 7), f("d", 7), f("e", 6)]);
  assert.deepEqual(p.map((x) => x.usuarioId), ["a", "b", "c", "d"]);
});

test("no modifica la lista que recibe", () => {
  const filas = [f("a", 1), f("b", 2)];
  ordenarTabla(filas);
  assert.equal(filas[0]?.usuarioId, "a");
});
