import { test } from "node:test";
import assert from "node:assert/strict";
import { cuotaValida, repartirPozo, repartoDe } from "./pozo.ts";

const g = (usuario: string, puntos: number) => ({ usuario, puntos });

test("con tres o más es 60 · 30 · 10; con dos, todo al primero; con menos no hay reparto", () => {
  assert.deepEqual(repartoDe(5), [60, 30, 10]);
  assert.deepEqual(repartoDe(3), [60, 30, 10]);
  assert.deepEqual(repartoDe(2), [100]);
  assert.deepEqual(repartoDe(1), []);
});

test("cinco dentro con cuota de 50: 150, 75 y 25", () => {
  assert.deepEqual(repartirPozo(50, [g("a", 11), g("b", 9), g("c", 8), g("d", 6), g("e", 5)]), { a: 150, b: 75, c: 25 });
});

test("dos dentro: el primero se lleva todo", () => {
  assert.deepEqual(repartirPozo(10, [g("a", 1), g("b", 4)]), { b: 20 });
});

test("uno solo no reparte: se cancela y se devuelve", () => {
  assert.deepEqual(repartirPozo(50, [g("a", 9)]), {});
});

test("empate en primero: juntan 60 y 30 y lo parten; el tercero cobra su 10", () => {
  // El mismo caso del ensayo de la 040 contra la base.
  assert.deepEqual(repartirPozo(50, [g("a", 9), g("b", 9), g("c", 5), g("d", 2)]), { a: 90, b: 90, c: 20 });
});

test("empate en tercero: parten el 10", () => {
  assert.deepEqual(repartirPozo(50, [g("a", 9), g("b", 7), g("c", 5), g("d", 5)]), { a: 120, b: 60, c: 10, d: 10 });
});

test("empate de dos: mitad y mitad", () => {
  assert.deepEqual(repartirPozo(30, [g("a", 3), g("b", 3)]), { a: 30, b: 30 });
});

test("lo que sobra del redondeo va al mejor colocado, y nunca se pierde ni se crea una Chispa", () => {
  const r = repartirPozo(10, [g("b", 5), g("a", 5), g("c", 5)]); // 30 entre tres: 10 cada uno
  assert.deepEqual(r, { a: 10, b: 10, c: 10 });
  const s = repartirPozo(10, [g("zeta", 5), g("Alfa", 5), g("c", 5), g("d", 1)]); // 40: casillas 24, 12, 4 → 13 cada uno, sobra 1
  assert.deepEqual(s, { Alfa: 14, zeta: 13, c: 13 });
  for (const n of [2, 3, 4, 7, 23, 100]) for (const cuota of [10, 50, 200]) {
    const gente = Array.from({ length: n }, (_, i) => g(`u${i}`, i % 4));
    assert.equal(Object.values(repartirPozo(cuota, gente)).reduce((x, y) => x + y, 0), cuota * n);
  }
});

test("la cuota va de 10 a 200, de 10 en 10", () => {
  assert.ok(cuotaValida(10) && cuotaValida(200) && cuotaValida(50));
  assert.ok(!cuotaValida(0) && !cuotaValida(210) && !cuotaValida(55) && !cuotaValida(10.5));
});
