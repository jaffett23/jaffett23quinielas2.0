import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tablaFutbol, zonaChampions } from "./tabla-futbol.ts";

const F = JSON.parse(readFileSync(new URL("./datos-prueba/futbol-2023-2026.json", import.meta.url), "utf8"));
const P = (m: [string, string, number, number][]) => m.map(([local, visita, gl, gv]) => ({ local, visita, gl, gv }));

for (const c of F.champions) {
  test(`Champions ${c.temporada}: la tabla de 36 sale idéntica a la oficial`, () => {
    const t = tablaFutbol(c.tabla, P(c.partidos), "champions");
    assert.deepEqual(t.map((f) => f.id), c.tabla);
    assert.ok(t.every((f) => f.pj === 8));
  });
}

for (const c of F.ligamx) {
  test(`Liga MX ${c.torneo}: la tabla de 18 sale idéntica a la oficial, con sus puntos`, () => {
    const t = tablaFutbol(c.tabla, P(c.partidos), "liga-mx");
    assert.deepEqual(t.map((f) => f.id), c.tabla);
    assert.deepEqual(t.slice(0, 8).map((f) => f.pts), c.puntos.slice(0, 8));
  });
}

test("Liga MX: el cara a cara decide entre empatados en puntos, diferencia y goles", () => {
  // A y B: 4 puntos, 2–2 en goles. A le ganó a B.
  const t = tablaFutbol(["B", "A", "C", "D"], [
    { local: "A", visita: "B", gl: 1, gv: 0 }, { local: "A", visita: "C", gl: 0, gv: 1 }, { local: "A", visita: "D", gl: 1, gv: 1 },
    { local: "B", visita: "C", gl: 2, gv: 1 }, { local: "B", visita: "D", gl: 0, gv: 0 },
  ], "liga-mx");
  assert.deepEqual(t.map((f) => f.id), ["A", "B", "C", "D"]);
  assert.ok(!t[0]!.porConfirmar && !t[1]!.porConfirmar);
});

test("Liga MX: después del cara a cara, los goles de visita; si siguen iguales, «por confirmar»", () => {
  const v = tablaFutbol(["A", "B"], [{ local: "A", visita: "B", gl: 1, gv: 2 }, { local: "B", visita: "A", gl: 0, gv: 1 }], "liga-mx");
  assert.equal(v[0]!.id, "B", "B metió 2 de visita y A uno");
  const d = tablaFutbol(["A", "B"], [{ local: "A", visita: "B", gl: 1, gv: 0 }, { local: "B", visita: "A", gl: 1, gv: 0 }], "liga-mx");
  assert.ok(d.every((f) => f.porConfirmar), "iguales en todo lo que se puede calcular");
});

test("Champions: sin cara a cara; lo que sigue igual se marca «por confirmar» y no se inventa", () => {
  const t = tablaFutbol(["Y", "X", "Z"], [{ local: "X", visita: "Y", gl: 1, gv: 1 }, { local: "Y", visita: "X", gl: 1, gv: 1 }], "champions");
  assert.equal(t[2]!.id, "Z");
  assert.ok(t[0]!.porConfirmar && t[1]!.porConfirmar && !t[2]!.porConfirmar);
  assert.deepEqual(t.slice(0, 2).map((f) => f.id), ["X", "Y"], "estable: por id");
});

test("Champions: los goles de visita desempatan antes que las victorias", () => {
  // A y B: 3 pts, dif +1, 2 goles. A los metió de visita.
  const t = tablaFutbol(["A", "B", "C", "D"], [
    { local: "C", visita: "A", gl: 1, gv: 2 },
    { local: "B", visita: "D", gl: 2, gv: 1 },
  ], "champions");
  assert.deepEqual(t.slice(0, 2).map((f) => f.id), ["A", "B"]);
});

test("zonas de la Champions", () => {
  assert.equal(zonaChampions(8), "directo");
  assert.equal(zonaChampions(9), "playoff");
  assert.equal(zonaChampions(24), "playoff");
  assert.equal(zonaChampions(25), "fuera");
});
