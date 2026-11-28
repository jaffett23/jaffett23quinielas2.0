import { test } from "node:test";
import assert from "node:assert/strict";
import {
  VIDAS_INICIALES, equiposElegibles, ordenarUep, resultadoEleccion,
  sigueEnPie, temporadaTerminada, vidasTras, type FilaUep,
} from "./ultimo-en-pie.ts";

test("el equipo tenía que ganar: el empate es fallo", () => {
  assert.equal(resultadoEleccion(2, 1), "gano");
  assert.equal(resultadoEleccion(1, 1), "fallo");
  assert.equal(resultadoEleccion(0, 1), "fallo");
});

test("qué cobra cada jornada", () => {
  assert.equal(VIDAS_INICIALES, 5);
  assert.equal(vidasTras(5, "gano"), 5);
  assert.equal(vidasTras(5, "fallo"), 4);
  assert.equal(vidasTras(5, "sin_elegir"), 4);
  assert.equal(vidasTras(5, "anulada"), 5);
  assert.equal(vidasTras(0, "fallo"), 0);
});

test("no se repite equipo, y al agotarse se reinician", () => {
  assert.deepEqual(equiposElegibles([1, 2, 3], [2]), { elegibles: [1, 3], reinicia: false });
  assert.deepEqual(equiposElegibles([1, 2], [1, 2, 9]), { elegibles: [1, 2], reinicia: true });
  assert.deepEqual(equiposElegibles([], [1]), { elegibles: [], reinicia: false });
});

const f = (usuarioId: string, vidas: number, diferenciaGoles = 0, eliminadoEn: string | null = null): FilaUep =>
  ({ usuarioId, vidas, diferenciaGoles, eliminadoEn });

test("orden: más vidas, luego diferencia de goles", () => {
  const t = ordenarUep([f("a", 2, 9), f("b", 3, 1), f("c", 3, 4)]);
  assert.deepEqual(t.map((x) => x.usuarioId), ["c", "b", "a"]);
});

test("entre eliminados, quien cayó más tarde va arriba", () => {
  const t = ordenarUep([
    f("a", 0, 9, "2027-02-01T03:00:00Z"),
    f("b", 0, 1, "2027-03-01T03:00:00Z"),
    f("c", 1, -5),
  ]);
  assert.deepEqual(t.map((x) => x.usuarioId), ["c", "b", "a"]);
  assert.deepEqual(t.map((x) => x.puesto), [1, 2, 3]);
});

test("empate total comparte puesto", () => {
  const t = ordenarUep([f("a", 2, 3), f("b", 2, 3), f("c", 1, 0)]);
  assert.deepEqual(t.map((x) => x.puesto), [1, 1, 3]);
});

test("si caen todos no hay excepción: la temporada termina y queda el podio", () => {
  const filas = [f("a", 0, 2, "2027-03-01T03:00:00Z"), f("b", 0, 5, "2027-03-01T01:00:00Z")];
  assert.equal(temporadaTerminada(filas), true);
  assert.equal(temporadaTerminada([f("a", 1), f("b", 0, 0, "2027-03-01T01:00:00Z")]), false);
  assert.equal(temporadaTerminada([]), false);
  assert.equal(sigueEnPie(f("a", 0)), false);
  assert.equal(ordenarUep(filas)[0]?.usuarioId, "a");
});
