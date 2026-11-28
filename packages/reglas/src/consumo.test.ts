import { test } from "node:test";
import assert from "node:assert/strict";
import { medir, nivelDe, type RespuestaConsumo } from "./consumo.ts";

const dia = (d: string, api: "futbol" | "americano", usadas: number) => ({ dia: d, api, usadas, limite: 7500, plan: "Pro", vence: "2026-12-28T20:06:29+00:00", actualizado_en: `${d}T12:00:00+00:00` });
const r = (ahora: string, dias: RespuestaConsumo["dias"]): RespuestaConsumo => ({ ahora, reinicia: `${ahora.slice(0, 10)}T24:00:00+00:00`.replace("T24:00:00", "T23:59:59"), dias });

test("a mediodía UTC, el ritmo es el doble de lo gastado", () => {
  const m = medir({ ahora: "2026-11-29T12:00:00+00:00", reinicia: "2026-11-30T00:00:00+00:00", dias: [dia("2026-11-28", "futbol", 1500), dia("2026-11-29", "futbol", 600), dia("2026-11-29", "americano", 90)] }, "futbol")!;
  assert.equal(m.usadas, 600);
  assert.equal(m.ritmo, 1200);
  assert.equal(m.maximo, 1500);
  assert.equal(m.parte, 0.08);
  assert.equal(m.nivel, "bien");
  assert.deepEqual(m.historia.map((h) => h.usadas), [1500, 600]);
});

test("el nivel mira también el ritmo: poco gastado pero a paso de rebasar es alto", () => {
  const m = medir({ ahora: "2026-11-29T06:00:00+00:00", reinicia: "2026-11-30T00:00:00+00:00", dias: [dia("2026-11-29", "americano", 2000)] }, "americano")!;
  assert.equal(m.ritmo, 8000);
  assert.equal(m.nivel, "alto");
});

test("recién reiniciado el día, el ritmo no se dispara", () => {
  const m = medir({ ahora: "2026-11-29T00:05:00+00:00", reinicia: "2026-11-30T00:00:00+00:00", dias: [dia("2026-11-29", "futbol", 10)] }, "futbol")!;
  assert.equal(m.ritmo, 240);
});

test("sin fila de hoy va en cero con el cupo del último día; sin nada, no hay medidor", () => {
  const m = medir(r("2026-11-30T03:00:00+00:00", [dia("2026-11-29", "futbol", 900)]), "futbol")!;
  assert.equal(m.usadas, 0);
  assert.equal(m.limite, 7500);
  assert.equal(medir(r("2026-11-30T03:00:00+00:00", []), "futbol"), null);
});

test("umbrales", () => {
  assert.equal(nivelDe(0.59), "bien");
  assert.equal(nivelDe(0.6), "atento");
  assert.equal(nivelDe(0.85), "alto");
});
