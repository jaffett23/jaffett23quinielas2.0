import assert from "node:assert/strict";
import { test } from "node:test";
import { avisarIncidencias, correoDeIncidencias } from "./incidencias.ts";

test("una incidencia: el asunto es ella", () => {
  const c = correoDeIncidencias([{ titulo: "LaLiga sin ingesta buena en 30 min", detalle: "Última corrida buena: 30/11 14:00" }], "https://x/panel/salud");
  assert.equal(c.asunto, "Jaffett23: LaLiga sin ingesta buena en 30 min");
  assert.match(c.texto, /Última corrida buena/);
  assert.match(c.texto, /https:\/\/x\/panel\/salud/);
});
test("varias: el asunto las cuenta", () => {
  assert.equal(correoDeIncidencias([{ titulo: "a", detalle: null }, { titulo: "b", detalle: null }], "u").asunto, "Jaffett23: 2 incidencias");
});
test("sin llave de correo no se pregunta a la base", async () => {
  delete process.env.RESEND_API_KEY;
  const r = await avisarIncidencias({ url: "http://no-debe-llamarse.invalid", llave: "x" });
  assert.deepEqual(r, { enviadas: 0, a: 0, omitido: "sin_correo" });
});
