import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FUERZA_NFL, fuerzaNfl, probabilidadLocal } from "./fuerza.ts";

test("iguales en casa: el local tiene la ventaja de 48 puntos de Elo (~57 %)", () => {
  assert.ok(Math.abs(probabilidadLocal(1500, 1500) - 0.5684) < 0.001);
  assert.ok(Math.abs(probabilidadLocal(1500, 1500, { ...FUERZA_NFL, local: 0 }) - 0.5) < 1e-12);
});

test("ganar sube, perder baja, y lo que uno gana el otro lo pierde", () => {
  const r = fuerzaNfl([{ local: "A", visita: "B", puntosLocal: 27, puntosVisita: 10 }]);
  assert.ok(r.get("A")! > 1500 && r.get("B")! < 1500);
  assert.ok(Math.abs(r.get("A")! + r.get("B")! - 3000) < 1e-9);
});

test("una paliza mueve más que un juego cerrado", () => {
  const cerrado = fuerzaNfl([{ local: "A", visita: "B", puntosLocal: 20, puntosVisita: 17 }]).get("A")!;
  const paliza = fuerzaNfl([{ local: "A", visita: "B", puntosLocal: 41, puntosVisita: 3 }]).get("A")!;
  assert.ok(paliza > cerrado);
});

test("calibración 2023–2025: mejor que tirar una moneda (Brier < 0.23, acierta más del 60 %)", () => {
  // Medido el 14 de diciembre de 2026: Brier 0.2206 y 63.3 % en 624 partidos (desde la semana 5, sin empates).
  const F = JSON.parse(readFileSync(new URL("./datos-prueba/nfl-2023-2025.json", import.meta.url), "utf8"));
  let brier = 0, n = 0, bien = 0;
  for (const s of ["2023", "2024", "2025"]) {
    const hechos: { local: string; visita: string; puntosLocal: number; puntosVisita: number }[] = [];
    let r = new Map<string, number>();
    F.temporadas[s].reg.forEach(([l, v, pl, pv]: [string, string, number, number], i: number) => {
      if (i >= 64 && pl !== pv) {
        const p = probabilidadLocal(r.get(l) ?? 1500, r.get(v) ?? 1500);
        brier += (p - (pl > pv ? 1 : 0)) ** 2; n++;
        if (p >= 0.5 === pl > pv) bien++;
      }
      hechos.push({ local: l, visita: v, puntosLocal: pl, puntosVisita: pv });
      r = fuerzaNfl(hechos);
    });
  }
  assert.ok(brier / n < 0.23, `Brier ${brier / n}`);
  assert.ok(bien / n > 0.6, `acierto ${bien / n}`);
});
