import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { azar, queNecesita, simularNfl } from "./simulacion-nfl.ts";
import type { EquipoNfl, ResultadoNfl } from "./postemporada-nfl.ts";

const F = JSON.parse(readFileSync(new URL("./datos-prueba/nfl-2023-2025.json", import.meta.url), "utf8"));
const EQ: EquipoNfl[] = Object.entries(F.divisiones as Record<string, string>).map(([id, division]) => ({ id, division, conferencia: division.slice(0, 3) as "AFC" | "NFC" }));
const reg: [string, string, number, number][] = F.temporadas["2025"].reg;
const aRes = ([local, visita, pl, pv]: [string, string, number, number]): ResultadoNfl => ({ local, visita, puntosLocal: pl, puntosVisita: pv, ganador: pl > pv ? local : pv > pl ? visita : null });

test("el azar con semilla se repite", () => {
  const a = azar("x"), b = azar("x");
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test("sin partidos pendientes, la simulación es la siembra real: 100 % o 0 %", () => {
  const sim = simularNfl({ equipos: EQ, jugados: reg.map(aRes), pendientes: [], vueltas: 20 });
  assert.equal(sim.equipos.DEN!.primero, 1);
  assert.equal(sim.equipos.GB!.playoffs, 1);
  assert.equal(sim.equipos.MIA!.playoffs, 0);
  assert.equal(Object.values(sim.equipos).reduce((s, e) => s + e.playoffs, 0), 14);
});

test("misma semilla, misma salida; y cada vuelta reparte 14 lugares", () => {
  const jugados = reg.slice(0, 240).map(aRes);
  const pendientes = reg.slice(240).map(([local, visita]) => ({ local, visita, probLocal: 0.55 }));
  const a = simularNfl({ equipos: EQ, jugados, pendientes, vueltas: 300, semilla: "s" });
  const b = simularNfl({ equipos: EQ, jugados, pendientes, vueltas: 300, semilla: "s" });
  assert.deepEqual(a, b);
  assert.ok(Math.abs(Object.values(a.equipos).reduce((s, e) => s + e.playoffs, 0) - 14) < 0.05);
  for (const e of Object.values(a.equipos)) assert.ok(Math.abs(e.lugares.reduce((s, x) => s + x, 0) - e.playoffs) < 0.01);
});

test("qué necesita: ganar su propio partido nunca le baja la probabilidad a un equipo", () => {
  const jugados = reg.slice(0, 240).map(aRes);
  const pendientes = reg.slice(240).map(([local, visita]) => ({ local, visita, probLocal: 0.5 }));
  const sim = simularNfl({ equipos: EQ, jugados, pendientes, vueltas: 1500, semilla: "n" });
  let vistos = 0;
  for (const id of Object.keys(sim.equipos)) {
    const q = queNecesita(sim, id, pendientes.map((_, i) => i));
    if (!q.propio) continue;
    vistos++;
    assert.ok(q.propio.con >= q.propio.sin - 0.02, `${id}: ${q.propio.con} contra ${q.propio.sin}`);
    for (let i = 1; i < q.ayudas.length; i++) assert.ok(q.ayudas[i - 1]!.con - q.ayudas[i - 1]!.sin >= q.ayudas[i]!.con - q.ayudas[i]!.sin);
  }
  assert.ok(vistos > 0);
});
