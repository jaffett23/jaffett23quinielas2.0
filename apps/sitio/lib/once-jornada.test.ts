import assert from "node:assert/strict";
import { test } from "node:test";
import { type JugadorWeb, cambiar, costoDe, onceDeLaJornada, opcionesPara, puntosDe } from "./once-jornada.ts";

// La muestra del artefacto 66: Premier, puntos de la J15 (base, 14 dic 2026). Equipos: 1 BRE, 2 AVL, 3 ARS, 4 CRY, 5 NEW, 6 LIV, 7 EVE, 8 LEE.
let id = 0;
const j = (nombre: string, pos: JugadorWeb["pos"], eq: number, precio: number, puntos: number | null, estado: string | null = null): JugadorWeb =>
  ({ id: ++id, nombre, pos, eq, precio, puntos, estado });
const JS = [
  j("Kelleher", "POR", 1, 20.5, 8), j("Trafford", "POR", 8, 21, 8), j("Horníček", "POR", 5, 17, 6),
  j("Lewis-Potter", "DEF", 1, 23, 12), j("Harwood-Bellis", "DEF", 2, 8.5, 6), j("Mings", "DEF", 2, 9.5, 6), j("Maatsen", "DEF", 2, 10.5, 6),
  j("van den Berg", "DEF", 1, 12, 6), j("Gomez", "DEF", 6, 7, 5), j("Saliba", "DEF", 3, 5.5, 2),
  j("Ødegaard", "MED", 3, 21, 12), j("Osorio", "MED", 4, 10, 9), j("Murphy", "MED", 5, 13, 9), j("Anthony", "MED", 1, 18, 8), j("Dibling", "MED", 7, 9, 7),
  j("Jackson", "DEL", 2, 19, 14), j("Fernández-Pardo", "DEL", 5, 9, 10), j("Mateta", "DEL", 4, 11.5, 10), j("Kevin", "DEL", 6, 7, null),
];
const mapa = new Map(JS.map((x) => [x.id, x]));
const nombres = (ids: number[]) => ids.map((i) => mapa.get(i)!.nombre).sort();

test("el once de la J15: 118 puntos con Jackson de capitán y cuesta 163", () => {
  const o = onceDeLaJornada(JS)!;
  assert.equal(o.ids.length, 11);
  assert.equal(mapa.get(o.capitan)!.nombre, "Jackson");
  assert.equal(puntosDe(o, mapa), 118);
  assert.equal(costoDe(o.ids, mapa), 163);
  assert.deepEqual(nombres(o.ids), ["Anthony", "Fernández-Pardo", "Harwood-Bellis", "Jackson", "Kelleher", "Lewis-Potter", "Mateta", "Mings", "Murphy", "Osorio", "Ødegaard"].sort());
});

test("nunca más de 3 del mismo equipo, y la alineación es válida", () => {
  const o = onceDeLaJornada(JS)!;
  const porEq = new Map<number, number>();
  for (const i of o.ids) porEq.set(mapa.get(i)!.eq, (porEq.get(mapa.get(i)!.eq) ?? 0) + 1);
  assert.ok([...porEq.values()].every((n) => n <= 3));
  const c = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  for (const i of o.ids) c[mapa.get(i)!.pos]++;
  assert.equal(c.POR, 1);
  assert.ok(c.DEF >= 3 && c.MED >= 2 && c.DEL >= 1 && c.DEL <= 3);
});

test("con el tope de 3, Maatsen (cuarto de su equipo) no entra aunque empate en puntos", () => {
  const o = onceDeLaJornada(JS)!;
  assert.ok(!nombres(o.ids).includes("Maatsen"));
});

test("un equipo «fuera» no se ficha y sin puntos tampoco aparece primero", () => {
  const conFuera = JS.map((x) => (x.nombre === "Jackson" ? { ...x, estado: "fuera" } : x));
  const o = onceDeLaJornada(conFuera)!;
  assert.ok(!o.ids.includes(JS.find((x) => x.nombre === "Jackson")!.id));
  assert.ok(!nombres(onceDeLaJornada(JS)!.ids).includes("Kevin"));
});

test("las opciones respetan posición, tope por equipo y van de más a menos puntos", () => {
  const o = onceDeLaJornada(JS)!;
  const mings = JS.find((x) => x.nombre === "Mings")!.id;
  const op = opcionesPara(o, mings, JS).map((x) => x.nombre);
  assert.deepEqual(op, ["Maatsen", "Gomez", "Saliba"]); // van den Berg no: Brentford ya tiene 3
});

test("cambiar al capitán le pasa el gafete al que más sumó", () => {
  const o = onceDeLaJornada(JS)!;
  const jackson = JS.find((x) => x.nombre === "Jackson")!.id, kevin = JS.find((x) => x.nombre === "Kevin")!.id;
  const n = cambiar(o, jackson, kevin, mapa);
  assert.equal(mapa.get(n.capitan)!.nombre === "Lewis-Potter" || mapa.get(n.capitan)!.nombre === "Ødegaard", true);
  assert.equal(puntosDe(n, mapa), 118 - 28 + 12);
});

test("sin jugadores suficientes no hay once", () => {
  assert.equal(onceDeLaJornada(JS.slice(0, 5)), null);
});
