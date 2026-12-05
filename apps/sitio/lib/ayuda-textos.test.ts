import { test } from "node:test";
import assert from "node:assert/strict";
import { CORREO_AYUDA, textoAyuda } from "./ayuda-textos.ts";

test("la ayuda tiene las mismas secciones en español y en inglés", () => {
  const es = textoAyuda("es"), en = textoAyuda("en");
  assert.deepEqual(en.secciones.map((s) => s.id), es.secciones.map((s) => s.id));
  es.secciones.forEach((s, i) => assert.equal(en.secciones[i]!.bloques.length, s.bloques.length, s.id));
});

test("la ayuda da el correo de contacto en la primera sección, en los dos idiomas", () => {
  for (const idioma of ["es", "en"] as const) {
    const primera = textoAyuda(idioma).secciones[0]!;
    assert.equal(primera.id, "contacto");
    assert.ok(JSON.stringify(primera.bloques).includes(CORREO_AYUDA), idioma);
  }
});

test("la ayuda no promete premios ni dinero", () => {
  for (const idioma of ["es", "en"] as const) {
    const todo = JSON.stringify(textoAyuda(idioma)).toLowerCase();
    assert.ok(!/gana dinero|premios en efectivo|win money|cash prize/.test(todo), idioma);
  }
});
