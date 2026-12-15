import assert from "node:assert/strict";
import { test } from "node:test";
import type { Tablero } from "../app/panel/tipos.ts";
import { adherencia, barritas, cambio, dias30, pct, tarjetas } from "./panel-tablero.ts";

// Lo que contestó la consulta de la 076 contra producción el 15 dic 2026 (solo lectura).
const real: Tablero = {
  ahora: "2026-12-15T19:58:38Z", hoy: "2026-12-15",
  registradas: { total: 28, antes: 28, nuevas_7d: 0, de_v1: 26, paises: [{ codigo: "MX", nombre: "México", n: 24 }, { codigo: "CO", nombre: "Colombia", n: 2 }, { codigo: "CL", nombre: "Chile", n: 1 }, { codigo: "PE", nombre: "Perú", n: 1 }], serie: Array(30).fill(28) },
  activas: { hoy: 2, hoy_antes: 3, semana: 6, semana_antes: 7, mes: 8, dia_promedio: 1.7, vuelven: 5, serie: [0, 0, 0, 2, 0, 1, 2, 1, 2, 2, 2, 2, 1, 1, 2, 1, 2, 2, 1, 4, 2, 4, 3, 2, 1, 2, 2, 3, 2, 2], con_visitas_desde: null },
  predicciones: { semana: 78, semana_antes: 144, llenaron: 4, llenaron_antes: 3, serie: Array(30).fill(0) },
  grupos: { total: 8, nuevos_7d: 2, miembros_promedio: 3 },
  juegos: { uep: 3, uep_vivas: 3, fantasy: 2 },
  avisos: { personas: 4, ios: 2, android: 2 },
};

test("el cambio va en número, con su signo, y «igual» cuando no se mueve", () => {
  assert.deepEqual(cambio(7, 6), { texto: "+1", clase: "sube" });
  assert.deepEqual(cambio(78, 144), { texto: "−66", clase: "baja" });
  assert.deepEqual(cambio(3, 3), { texto: "igual", clase: "igual" });
  assert.deepEqual(cambio(2500, 1000), { texto: "+1,500", clase: "sube" });
});

test("un porcentaje sin base es cero, no un error", () => {
  assert.equal(pct(5, 7), 71);
  assert.equal(pct(3, 0), 0);
  assert.equal(adherencia(1.7, 8), 21);
  assert.equal(adherencia(0, 0), 0);
  assert.equal(adherencia(9, 8), 100);
});

test("los 30 días acaban hoy y cruzan meses y años sin saltarse uno", () => {
  const d = dias30("2027-01-10");
  assert.equal(d.length, 30);
  assert.equal(d[0], "2026-12-12");
  assert.equal(d[29], "2027-01-10");
  assert.ok(d.includes("2026-12-31") && d.includes("2027-01-01"));
});

test("las barritas: la más alta llena, un cero se queda en trazo y cada una dice su día", () => {
  const g = barritas([0, 5, 10, ...Array(27).fill(1)], "2026-12-15", (n) => `${n}`);
  assert.equal(g.tipo, "barritas");
  if (g.tipo !== "barritas") return;
  assert.equal(g.barras.length, 30);
  assert.equal(g.barras[0]?.alto, 0);
  assert.equal(g.barras[1]?.alto, 50);
  assert.equal(g.barras[2]?.alto, 100);
  assert.equal(g.barras[3]?.alto, 10);
  assert.equal(g.barras[29]?.titulo, "15 dic · 1");
  assert.equal(barritas(Array(30).fill(0), "2026-12-15", String).tipo, "barritas");
});

test("las diez tarjetas, en el orden del artefacto, con las cifras de producción", () => {
  const t = tarjetas(real);
  assert.deepEqual(t.map((x) => x.clave), ["registradas", "hoy", "semana", "mes", "vuelven", "predicciones", "llenaron", "grupos", "juegos", "avisos"]);
  const de = (c: string) => t.find((x) => x.clave === c)!;
  assert.equal(de("registradas").cifra, "28");
  assert.equal(de("registradas").cambio?.clase, "igual");
  assert.equal(de("registradas").pie2, "México 24 · Colombia 2 · Chile 1 · Perú 1");
  assert.equal(de("hoy").pie, "contra el martes pasado");
  assert.equal(de("semana").cambio?.texto, "−1");
  assert.equal(de("semana").pie, "21 % de las registradas");
  assert.equal(de("vuelven").cifra, "71 %");
  assert.equal(de("predicciones").cambio?.texto, "−66");
  assert.equal(de("llenaron").pie, "67 % de las activas de la semana");
  assert.equal(de("grupos").chip, "+2 nuevos");
  assert.equal(de("avisos").pie, "14 % de las registradas · iPhone 2 · Android 2");
});

test("sin nadie la semana pasada, «vuelven» no inventa un porcentaje", () => {
  const t = tarjetas({ ...real, activas: { ...real.activas, semana_antes: 0, vuelven: 0 }, grupos: { total: 0, nuevos_7d: 0, miembros_promedio: null } });
  const v = t.find((x) => x.clave === "vuelven")!;
  assert.equal(v.cifra, "—");
  assert.equal(v.pie, "La semana pasada no vino nadie");
  assert.equal(t.find((x) => x.clave === "grupos")!.chip, undefined);
});
