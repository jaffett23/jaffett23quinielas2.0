import assert from "node:assert/strict";
import { test } from "node:test";
import { ACEPTAR, INSTALAR, correoPruebaAndroid } from "./correo-prueba-android.ts";

test("lleva la cuenta, el correo y los dos enlaces, en HTML y en texto", () => {
  const c = correoPruebaAndroid({ usuario: "ana23", correo: "ana@example.com" });
  for (const v of [c.html, c.texto]) for (const x of ["ana23", "ana@example.com", ACEPTAR, INSTALAR]) assert.ok(v.includes(x), x);
  assert.ok(c.texto.indexOf(ACEPTAR) < c.texto.indexOf(INSTALAR), "primero se acepta, luego se instala");
});

test("lo que escribió la persona no se vuelve HTML", () => {
  const c = correoPruebaAndroid({ usuario: "<b>x</b>", correo: '"a&b"@example.com' });
  assert.ok(!c.html.includes("<b>x</b>"));
  assert.ok(c.html.includes("&lt;b&gt;x&lt;/b&gt;") && c.html.includes("&quot;a&amp;b&quot;@example.com"));
});

test("no promete premios ni habla de apuestas", () => {
  const { texto } = correoPruebaAndroid({ usuario: "ana23", correo: "ana@example.com" });
  assert.doesNotMatch(texto, /premio|apuesta|momio|dinero/i);
});
