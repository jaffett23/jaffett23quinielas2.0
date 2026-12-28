import assert from "node:assert/strict";
import { test } from "node:test";
import { conCoin } from "./coin.ts";
import { en } from "./en.ts";
import { es } from "./es.ts";
import { TEXTOS } from "./index.ts";

const CUALES = ["terminos", "privacidad", "reglas"] as const;
const con = { es: conCoin(es, "es"), en: conCoin(en, "en") };
/** La forma de un texto, sin sus palabras: qué secciones, qué bloques y de qué tamaño. */
const forma = (t: (typeof es)["terminos"]) => t.secciones.map((s) => [s.id, s.juego ?? null, s.titulo.match(/^\d+\./)?.[0] ?? null,
  s.bloques.map((b) => "p" in b ? "p" : "lista" in b ? `lista ${b.lista.length}` : "numerada" in b ? `numerada ${b.numerada.length}` : `tabla ${b.tabla.filas.map((f) => f.length)}`)]);

test("con Coin, el español y el inglés tienen la misma forma y la negrita cierra", () => {
  for (const c of CUALES) assert.deepEqual(forma(con.en[c]), forma(con.es[c]), c);
  for (const i of ["es", "en"] as const) for (const c of CUALES) for (const s of con[i][c].secciones)
    for (const b of s.bloques) {
      const textos = "p" in b ? [b.p] : "lista" in b ? b.lista : "numerada" in b ? b.numerada : b.tabla.filas.flat();
      for (const x of textos) assert.equal((x.match(/\*\*/g) ?? []).length % 2, 0, `${i}/${c}/${s.id}`);
    }
});

test("Coin es la sección 5 y las demás se recorren sin saltos", () => {
  for (const i of ["es", "en"] as const) {
    assert.equal(con[i].terminos.secciones[4]!.id, "coin");
    con[i].terminos.secciones.forEach((s, n) => assert.ok(s.titulo.startsWith(`${n + 1}. `), s.titulo));
  }
  assert.equal(con.es.terminos.secciones.length, es.terminos.secciones.length + 1);
});

test("con Coin ya no se promete que todo es gratis ni que no hay reembolsos", () => {
  assert.doesNotMatch(JSON.stringify(con.es), /Hoy el servicio es gratuito|tampoco hay reembolsos|servicio gratuito|juego gratuito|de forma gratuita/);
  assert.doesNotMatch(JSON.stringify(con.en), /Today the service is free|no refunds to claim|free service|free game|free of charge/);
});

test("no están publicados: lo que enseñan la app y el sitio sigue sin Coin", () => {
  // El día del encendido, esta prueba se cambia por su contraria.
  assert.doesNotMatch(JSON.stringify(TEXTOS), /\bCoin\b/);
});
