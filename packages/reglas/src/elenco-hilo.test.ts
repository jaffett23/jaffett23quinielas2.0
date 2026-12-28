import assert from "node:assert/strict";
import test from "node:test";
import { HILO_PRONOS, rivalesHilo, tintesHilo } from "./elenco-hilo.ts";

const e = (id: string, c1: string, c2: string) => ({ id, c1, c2 });
const LISTA = [
  e("ame", "#ffe600", "#0a2d6e"), e("uanl", "#fdb913", "#0b2c6e"), e("gdl", "#ffffff", "#d3132a"), e("caz", "#0047ab", "#003a8c"),
  e("tol", "#d00e2c", "#b00b24"), e("leo", "#00704a", "#005c3c"), e("san", "#ffffff", "#00a650"), e("pue", "#ffffff", "#0032a0"), e("jua", "#111111", "#89c541"),
];
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];

test("los rivales no se repiten, no te incluyen y son los que se pidieron", () => {
  for (let n = 2; n <= 7; n++) {
    const r = rivalesHilo(LISTA, LISTA[0]!, n).map((x) => x.id);
    assert.equal(r.length, n);
    assert.equal(new Set(r).size, n);
    assert.ok(!r.includes("ame"));
  }
});

test("con pocos rivales no sale el que se confunde contigo", () => {
  assert.ok(!rivalesHilo(LISTA, LISTA[0]!, 3).some((x) => x.id === "uanl"));
});

test("si la lista es corta, salen los que hay", () => {
  assert.equal(rivalesHilo(LISTA.slice(0, 3), LISTA[0]!, 7).length, 2);
});

test("ningún hilo se pierde en la arena negra", () => {
  for (const x of tintesHilo(LISTA)) {
    const [r, g, b] = rgb(x);
    assert.ok(r * 0.3 + g * 0.59 + b * 0.11 >= 80, x);
  }
});

test("dos equipos de blanco no llevan el mismo hilo", () => {
  const [a, b] = tintesHilo([LISTA[2]!, LISTA[6]!]);
  assert.notEqual(a, b);
});

test("Pronos lleva siempre su rosa y un color roto no truena", () => {
  assert.deepEqual(tintesHilo([null])[0], HILO_PRONOS.toLowerCase());
  assert.match(tintesHilo([e("x", "", "rojo")])[0]!, /^#[0-9a-f]{6}$/);
});
