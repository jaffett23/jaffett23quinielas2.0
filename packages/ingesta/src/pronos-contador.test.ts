import assert from "node:assert/strict";
import { test } from "node:test";
import { contadorDe } from "./pronos-corrida.ts";

const base = { url: "https://ejemplo.invalid", llave: "x" };
function conFetch(respuesta: (url: string, cuerpo: unknown) => Response) {
  const original = globalThis.fetch, llamadas: { url: string; cuerpo: unknown }[] = [];
  globalThis.fetch = (async (url: string, o: { body: string }) => { const cuerpo = JSON.parse(o.body); llamadas.push({ url, cuerpo }); return respuesta(url, cuerpo); }) as typeof fetch;
  return { llamadas, fin: () => { globalThis.fetch = original; } };
}

test("el contador calla a Pronos solo al llegar al tope", async () => {
  const f = conFetch(() => Response.json({ gastado: 20.1, tope: 20, puede: false, pct: 100 }));
  try { assert.equal(await contadorDe(base).puede(), false); } finally { f.fin(); }
  const g = conFetch(() => new Response("no existe", { status: 404 }));
  try { assert.equal(await contadorDe(base).puede(), true); } finally { g.fin(); }
});

test("anotar manda los tokens y no avisa si la 078 aún no está", async () => {
  const avisos: string[] = [];
  const f = conFetch(() => new Response("{}", { status: 404 }));
  try {
    await contadorDe(base, (e) => avisos.push(e)).anotar("razones", { input_tokens: 1200, output_tokens: 300, cache_read_input_tokens: null }, "3 marcadores");
    assert.deepEqual(f.llamadas[0]!.cuerpo, { p_uso: "razones", p_modelo: "claude-opus-5-5", p_entrada: 1200, p_salida: 300, p_cache_lectura: 0, p_cache_escritura: 0, p_detalle: "3 marcadores" });
    assert.equal(avisos.length, 0);
  } finally { f.fin(); }
  const g = conFetch(() => new Response("boom", { status: 500 }));
  try { await contadorDe(base, (e) => avisos.push(e)).anotar("resumen", { input_tokens: 1, output_tokens: 1 }, "x"); assert.equal(avisos.length, 1); } finally { g.fin(); }
});
