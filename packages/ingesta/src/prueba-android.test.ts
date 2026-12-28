import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { avisarPruebaAndroid, correoDePeticiones } from "./prueba-android.ts";

const ana = { usuario_id: "u1", usuario: "ana", correo: "ana@gmail.com", pedido_en: "2026-12-26T23:43:02Z" };
const BASE = { url: "http://base.invalid", llave: "x" };
const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; delete process.env.RESEND_API_KEY; delete process.env.CORREO_REMITENTE; });

function simular(peticiones: unknown[], resend = 200) {
  const llamadas: { url: string; init: RequestInit }[] = [];
  process.env.RESEND_API_KEY = "r"; process.env.CORREO_REMITENTE = "Jaffett23 <x@x.com>";
  globalThis.fetch = (async (u: string | URL | Request, init: RequestInit = {}) => {
    const url = String(u); llamadas.push({ url, init });
    if (url.includes("resend")) return new Response("{}", { status: resend });
    return Response.json(url.includes("por_avisar") ? { leido_en: "2026-12-28T16:00:00Z", peticiones, a: ["jefe@x.com"] } : 1);
  }) as typeof fetch;
  return llamadas;
}

test("una petición: el asunto dice quién y el texto trae correo, hora de México y panel", () => {
  const c = correoDePeticiones([ana], "https://x/panel/android");
  assert.equal(c.asunto, "Jaffett23: ana quiere entrar a la prueba de Android");
  assert.match(c.texto, /ana@gmail\.com/); assert.match(c.texto, /26 dic.*5:43/); assert.match(c.texto, /https:\/\/x\/panel\/android/);
});
test("varias: el asunto las cuenta", () => {
  assert.equal(correoDePeticiones([ana, { ...ana, usuario: "beto" }], "u").asunto, "Jaffett23: 2 personas quieren entrar a la prueba de Android");
});
test("manda y luego marca", async () => {
  const l = simular([ana]);
  assert.deepEqual(await avisarPruebaAndroid(BASE), { avisadas: 1 });
  assert.deepEqual(l.map((x) => x.url.split("/").pop()), ["prueba_android_por_avisar", "emails", "prueba_android_avisada"]);
  assert.ok(new Headers(l[1]!.init.headers).get("Idempotency-Key"));
});
test("si Resend falla no se marca", async () => {
  const l = simular([ana], 500);
  assert.deepEqual(await avisarPruebaAndroid(BASE), { avisadas: 0, error: "resend 500" });
  assert.equal(l.length, 2);
});
test("sin peticiones no se manda nada; sin llave ni se pregunta", async () => {
  const l = simular([]);
  assert.deepEqual(await avisarPruebaAndroid(BASE), { avisadas: 0 });
  assert.equal(l.length, 1);
  delete process.env.RESEND_API_KEY;
  assert.deepEqual(await avisarPruebaAndroid(BASE), { avisadas: 0, omitido: "sin_correo" });
});
