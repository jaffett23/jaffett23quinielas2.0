import assert from "node:assert/strict";
import { test } from "node:test";
import { elegirPronosUep, probabilidadesDe, sinLineaUep, tocaElegirUep, type PartidoUep } from "./pronos-uep.ts";

const AHORA = Date.parse("2026-12-12T12:00:00Z");
const enHoras = (h: number) => new Date(AHORA + h * 3_600_000).toISOString();
const m = (local: number, empate: number | null, visitante: number) => ({ local, empate, visitante });

function partido(id: number, local: number, visitante: number, horas: number, mercado: PartidoUep["mercado"], proveedor: PartidoUep["proveedor"] = null): PartidoUep {
  return { partidoId: id, localId: local, visitanteId: visitante, iniciaEn: enHoras(horas), mercado, proveedor };
}

const jornada: PartidoUep[] = [
  partido(1, 10, 11, 6, m(0.45, 0.28, 0.27)),
  partido(2, 12, 13, 8, m(0.18, 0.22, 0.60)),
  partido(3, 14, 15, 30, m(0.72, 0.17, 0.11)),
  partido(4, 16, 17, 50, m(0.38, 0.30, 0.32)),
];

test("elige al favorito más claro de la jornada, sea local o visitante", () => {
  const e = elegirPronosUep(jornada, [], AHORA);
  assert.equal(e?.equipoId, 14);
  assert.equal(e?.partidoId, 3);
  assert.equal(e?.probabilidad, 0.72);
  assert.equal(e?.fuente, "mercado");
  assert.equal(e?.reinicia, false);
  assert.deepEqual(e?.alternativas.map((a) => a.equipoId), [13, 10, 16]);
});

test("cuenta la probabilidad de GANAR: no elige al que solo «no pierde»", () => {
  // El 20 casi no pierde (0.10) pero gana menos que el 23.
  const e = elegirPronosUep([partido(1, 20, 21, 5, m(0.40, 0.50, 0.10)), partido(2, 22, 23, 5, m(0.35, 0.20, 0.45))], [], AHORA);
  assert.equal(e?.equipoId, 23);
});

test("no repite un equipo del ciclo: pasa al siguiente favorito", () => {
  const e = elegirPronosUep(jornada, [14, 99], AHORA);
  assert.equal(e?.equipoId, 13);
  assert.equal(e?.reinicia, false);
});

test("con todos los que juegan ya usados, reinicia el ciclo y vuelve al favorito", () => {
  const usados = [10, 11, 12, 13, 14, 15, 16, 17];
  const e = elegirPronosUep(jornada, usados, AHORA);
  assert.equal(e?.equipoId, 14);
  assert.equal(e?.reinicia, true);
});

test("un partido que ya empezó no se elige, aunque tenga al favorito", () => {
  const e = elegirPronosUep(jornada, [], Date.parse(enHoras(31)));
  assert.equal(e?.equipoId, 16);
});

test("sin línea usa la predicción del proveedor; sin ninguna, el partido no cuenta", () => {
  const partidos = [
    partido(1, 10, 11, 5, null, m(0.66, 0.2, 0.14)),
    partido(2, 12, 13, 5, null, null),
    partido(3, 14, 15, 5, m(0.5, 0.25, 0.25), m(0.9, 0.05, 0.05)),
  ];
  const e = elegirPronosUep(partidos, [], AHORA);
  assert.equal(e?.equipoId, 10);
  assert.equal(e?.fuente, "proveedor");
  // Con línea, manda la línea aunque el proveedor diga otra cosa.
  assert.equal(probabilidadesDe(partidos[2]!)?.prob.local, 0.5);
});

test("sin datos de ningún partido no elige", () => {
  assert.equal(elegirPronosUep([partido(1, 10, 11, 5, null)], [], AHORA), null);
  assert.equal(elegirPronosUep([], [], AHORA), null);
});

test("probabilidades imposibles no cuentan como datos", () => {
  assert.equal(probabilidadesDe({ mercado: m(0, 0.5, 0.5), proveedor: null }), null);
  assert.equal(probabilidadesDe({ mercado: m(Number.NaN, 0.5, 0.5), proveedor: null }), null);
  assert.equal(probabilidadesDe({ mercado: m(1, 0, 0), proveedor: null }), null);
});

test("en la NFL no hay empate: la probabilidad de ganar decide igual", () => {
  const e = elegirPronosUep([partido(1, 30, 31, 5, m(0.31, null, 0.69)), partido(2, 32, 33, 5, m(0.64, null, 0.36))], [], AHORA);
  assert.equal(e?.equipoId, 31);
});

test("un empate de probabilidades lo rompe el que menos empata, luego el que juega antes", () => {
  const porEmpate = elegirPronosUep([partido(1, 10, 11, 5, m(0.6, 0.25, 0.15)), partido(2, 12, 13, 5, m(0.6, 0.2, 0.2))], [], AHORA);
  assert.equal(porEmpate?.equipoId, 12);
  const porHora = elegirPronosUep([partido(1, 10, 11, 9, m(0.6, 0.2, 0.2)), partido(2, 12, 13, 5, m(0.6, 0.2, 0.2))], [], AHORA);
  assert.equal(porHora?.equipoId, 12);
});

test("la ventana: a más de 24 horas del primer partido todavía no elige", () => {
  assert.equal(tocaElegirUep([partido(1, 10, 11, 25, m(0.5, 0.25, 0.25))], AHORA), false);
});

test("entre 24 y 12 horas espera a tener datos de todos los partidos", () => {
  const incompleta = [partido(1, 10, 11, 20, m(0.5, 0.25, 0.25)), partido(2, 12, 13, 70, null)];
  assert.equal(tocaElegirUep(incompleta, AHORA), false);
  const completa = [partido(1, 10, 11, 20, m(0.5, 0.25, 0.25)), partido(2, 12, 13, 70, null, m(0.4, 0.3, 0.3))];
  assert.equal(tocaElegirUep(completa, AHORA), true);
});

test("a 12 horas o menos elige con lo que haya", () => {
  assert.equal(tocaElegirUep([partido(1, 10, 11, 12, m(0.5, 0.25, 0.25)), partido(2, 12, 13, 70, null)], AHORA), true);
});

test("los partidos ya empezados no abren ni detienen la ventana", () => {
  const conEmpezado = [partido(1, 10, 11, -2, null), partido(2, 12, 13, 30, m(0.5, 0.25, 0.25))];
  assert.equal(tocaElegirUep(conEmpezado, AHORA), false);
  assert.equal(tocaElegirUep([partido(1, 10, 11, -2, m(0.5, 0.25, 0.25))], AHORA), false);
});

test("pide línea solo para los partidos por jugar que no la tienen", () => {
  const partidos = [partido(1, 10, 11, -1, null), partido(2, 12, 13, 5, m(0.5, 0.25, 0.25)), partido(3, 14, 15, 60, null, m(0.4, 0.3, 0.3))];
  assert.deepEqual(sinLineaUep(partidos, AHORA), [3]);
});
