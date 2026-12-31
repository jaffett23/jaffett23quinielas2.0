import assert from "node:assert/strict";
import { test } from "node:test";
import { enlaceLlegada, esRed, nombreLlegada, opcionesLlegada } from "./panel-llegadas.ts";

test("el sello junta los enlaces y la ficha dice cuál fue", () => {
  assert.deepEqual(["ig", "igh", "igh-personal"].map(nombreLlegada), ["Instagram", "Instagram", "Instagram"]);
  assert.equal(enlaceLlegada("igh-personal"), "Instagram · tu historia");
  assert.equal(enlaceLlegada("pauta-ligamx-1"), "Anuncios · pauta-ligamx-1");
  assert.equal(enlaceLlegada("tt"), "TikTok");
  assert.equal(enlaceLlegada("directo"), "Sin enlace");
  assert.equal(enlaceLlegada(null), "Sin dato");
  assert.equal(nombreLlegada("radio"), "radio");
  assert.deepEqual([esRed("fbg"), esRed("directo"), esRed("tester")], [true, false, false]);
});

test("el menú suma por red y deja «Sin dato» al final", () => {
  assert.deepEqual(opcionesLlegada({ "sin-dato": { n: 9 }, ig: { n: 1 }, igh: { n: 2 }, tt: { n: 1 } }).map((o) => [o.nombre, o.n]), [["Instagram", 3], ["TikTok", 1], ["Sin dato", 9]]);
  assert.deepEqual(opcionesLlegada(undefined), []);
});
