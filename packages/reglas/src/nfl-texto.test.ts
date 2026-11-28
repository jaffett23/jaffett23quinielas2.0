import { test } from "node:test";
import assert from "node:assert/strict";
import { traducirAnotacion, traducirReloj, traducirTipoAnotacion } from "./nfl-texto.ts";

const casos: [string, string][] = [
  ["Jake Moody 28 Yd Field Goal", "Gol de campo de 28 yardas"],
  ["Emmett Johnson 12 Yd pass from Patrick Mahomes (Harrison Butker Kick)", "Pase de 12 yardas de Patrick Mahomes (extra de Harrison Butker)"],
  ["Aaron Jones Sr. 1 Yd Rush (Will Reichard Kick)", "Carrera de 1 yarda (extra de Will Reichard)"],
  ["Josh Allen 1 Yd Run (Tyler Bass Kick)", "Carrera de 1 yarda (extra de Tyler Bass)"],
  ["George Pickens 5 Yd pass from Dak Prescott (Two-Point Pass Conversion Failed)", "Pase de 5 yardas de Dak Prescott (falló la conversión de dos puntos por pase)"],
  ["CeeDee Lamb 1 Yd pass from Dak Prescott (Dak Prescott Run for Two-Point Conversion)", "Pase de 1 yarda de Dak Prescott (conversión de dos puntos: carrera de Dak Prescott)"],
  ["Christian McCaffrey 66 Yd pass from Brock Purdy (Brock Purdy Pass to Christian McCaffrey for Two-Point Conversion)", "Pase de 66 yardas de Brock Purdy (conversión de dos puntos: pase de Brock Purdy a Christian McCaffrey)"],
  ["Ja'Quan McMillian 35 Yd Interception Return (Wil Lutz Kick)", "Regreso de intercepción de 35 yardas (extra de Wil Lutz)"],
  ["Chris Johnson 59 Yd Interception Return (Zane Gonzalez PAT Failed)", "Regreso de intercepción de 59 yardas (Zane Gonzalez falló el extra)"],
  ["Adetomiwa Adebawore Fumble Recovery in End Zone (Spencer Shrader Kick)", "Balón suelto recuperado en la zona de anotación (extra de Spencer Shrader)"],
  ["Devontez Walker 86 Yd Kickoff Return (Riley Patterson Kick)", "Regreso de patada de salida de 86 yardas (extra de Riley Patterson)"],
  ["Kenny Moore II 3 Yd return of blocked punt. (Jake Elliott Kick)", "Regreso de despeje bloqueado de 3 yardas (extra de Jake Elliott)"],
  ["Daniel Jones Sacked by Will Anderson Jr. For 7 Yd Loss for Safety", "Captura a Daniel Jones en su zona de anotación"],
  ["Team Safety", "Safety"],
  ["Alex Singleton Safety", "Safety"],
];

test("anotaciones reales de 2026, una por cada forma que manda el proveedor", () => {
  for (const [ingles, espanol] of casos) assert.equal(traducirAnotacion(ingles), espanol);
});

test("lo que no se reconoce se queda como llegó", () => {
  assert.equal(traducirAnotacion("Something nobody has seen before"), "Something nobody has seen before");
  assert.equal(traducirAnotacion("X 12 Yd Flea Flicker Lateral"), "X 12 Yd Flea Flicker Lateral");
  assert.equal(traducirAnotacion(null), null);
  // La jugada se entiende aunque el paréntesis sea nuevo: se traduce lo que se sabe.
  assert.equal(traducirAnotacion("X 3 Yd Rush (Algo Nuevo)"), "Carrera de 3 yardas (Algo Nuevo)");
});

test("tipo y reloj", () => {
  assert.equal(traducirTipoAnotacion("FG"), "GC");
  assert.equal(traducirTipoAnotacion("TD"), "TD");
  assert.equal(traducirReloj("Q3 08:12"), "3C 08:12");
  assert.equal(traducirReloj("HT"), "MT");
  assert.equal(traducirReloj("OT 02:10"), "TE 02:10");
  assert.equal(traducirReloj(null), null);
});
