import assert from "node:assert/strict";
import { test } from "node:test";
import { adn, COLORES, mezclar, silueta } from "./blobatar.ts";

test("la misma semilla da siempre la misma cara", () => {
  assert.deepEqual(adn(3421250591), adn(3421250591));
  assert.notDeepEqual(adn(1).radios, adn(2).radios);
});
test("el ADN cae dentro de lo que se sabe dibujar", () => {
  for (const s of [0, 1, 23, 545047051, 3421250591, 4294967295]) {
    const d = adn(s);
    assert.ok(COLORES.includes(d.color));
    assert.ok(d.ojos >= 0 && d.ojos < 4 && d.boca >= 0 && d.boca < 4);
    assert.equal(d.radios.length, 8);
    assert.ok(d.radios.every((r) => r >= 0.86 && r <= 1.14));
    assert.ok(d.ritmo >= 2.2 && d.ritmo <= 3.4 && d.parpadeo >= 3.4 && d.parpadeo <= 5.8);
  }
});
test("la silueta cabe en el lienzo de 120", () => {
  for (const s of [1, 23, 99999]) {
    const f = silueta(adn(s));
    assert.ok(f.tope > 15 && f.fondo < 105 && f.izq > 15 && f.der < 105);
    assert.ok(f.ruta.startsWith("M") && f.ruta.endsWith("Z"));
  }
});
test("mezclar es un promedio por canal", () => {
  assert.equal(mezclar("#ffffff", "#000000", 50), "#808080");
  assert.equal(mezclar("#ff0000", "#0000ff", 100), "#ff0000");
});
