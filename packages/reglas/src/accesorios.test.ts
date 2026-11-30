import assert from "node:assert/strict";
import { test } from "node:test";
import { CATALOGO, capasDeAccesorios, PIEZA, RANURAS, tieneDibujo, unaPorRanura } from "./accesorios.ts";
import { adn, silueta } from "./blobatar.ts";

const f = silueta(adn(3421250591));

test("el catálogo: 42 piezas, claves únicas, todas dibujadas y en una ranura que existe", () => {
  assert.equal(CATALOGO.length, 42);
  assert.equal(new Set(CATALOGO.map((p) => p.clave)).size, 42);
  for (const p of CATALOGO) { assert.ok(tieneDibujo(p.clave), p.clave); assert.ok(RANURAS.includes(p.ranura), p.clave); }
});
test("las cinco de antes siguen y las 37 elegidas están", () => {
  for (const c of ["gorra", "lentes", "marco", "efecto", "corona", "banda", "antifaz", "capa", "estadio", "veterano", "chispas_doradas"]) assert.ok(PIEZA[c], c);
  for (const c of ["casco", "silbato", "bufanda", "guantes", "marco_cancha"]) assert.equal(PIEZA[c], undefined, `${c} no se eligió`);
});
test("una por ranura: gana la última, y lo desconocido se ignora", () => {
  assert.deepEqual(unaPorRanura(["gorra", "lentes", "corona", "nada"]).sort(), ["corona", "lentes"]);
  assert.deepEqual(unaPorRanura(["balon", "globo", "capa"]).sort(), ["capa", "globo"]);
});
test("cada pieza cae en su capa", () => {
  const solo = (c: string) => capasDeAccesorios(f, [c]);
  assert.ok(solo("gorra").delante.includes("<path") && solo("gorra").detras === "");
  assert.ok(solo("marco").detras.includes("url(#aro)") && solo("marco").detras.includes("<defs>") && solo("marco").delante === "");
  assert.ok(solo("estadio").detras.length > 0 && solo("serpentinas").delante === "");
  assert.ok(solo("capa").detras.length > 0, "la capa va detrás del cuerpo");
});
test("sin puestos no hay capas", () => {
  assert.deepEqual(capasDeAccesorios(f, []), { detras: "", delante: "" });
});
test("en chico, lo de alrededor y la mano se acercan al cuerpo; la cabeza no", () => {
  assert.ok(capasDeAccesorios(f, ["marco"], true).detras.includes("scale(0.8)"));
  assert.ok(capasDeAccesorios(f, ["balon"], true).delante.includes("scale(0.8)"));
  assert.ok(!capasDeAccesorios(f, ["gorra"], true).delante.includes("scale(0.8)"));
});
test("ningún número sale como NaN", () => {
  for (const s of [1, 23, 99999, 4294967295]) {
    const g = silueta(adn(s)), c = capasDeAccesorios(g, CATALOGO.map((p) => p.clave));
    assert.ok(!/NaN|undefined/.test(c.detras + c.delante));
  }
});
