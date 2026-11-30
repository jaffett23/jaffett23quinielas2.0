/**
 * JAFFETT23 · Tests del reparto de goles
 * ---------------------------------------------------------------------------
 * Los momios son reales, de la 6ª jornada de la Serie A y de la 2ª de la
 * Champions de octubre de 2026, ya como probabilidades sin margen, que es lo que
 * guarda la v2.
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  calibrar,
  calibrarConTotal,
  distribucion,
  vias,
  RHO,
  TECHO_FUTBOL,
} from "./pronos-futbol.ts";

const suma = (dist: number[][]) =>
  dist.reduce((t, fila) => t + fila.reduce((s, p) => s + p, 0), 0);

test("la rejilla es una distribución: suma 1 y no tiene negativos", () => {
  for (const [lambdaLocal, lambdaVisita] of [
    [1.37, 1.34],
    [0.71, 1.68],
    [3.56, 0.81],
    [0.05, 0.05],
  ] as [number, number][]) {
    const dist = distribucion({ lambdaLocal, lambdaVisita });
    assert.ok(Math.abs(suma(dist) - 1) < 1e-12, `suma ${suma(dist)}`);
    for (const fila of dist) for (const p of fila) assert.ok(p >= 0);
  }
});

test("la rejilla llega hasta el techo y no más", () => {
  const dist = distribucion({ lambdaLocal: 1.5, lambdaVisita: 1.5 });
  assert.equal(dist.length, TECHO_FUTBOL + 1);
  assert.equal(dist[0]!.length, TECHO_FUTBOL + 1);
});

test("Dixon–Coles infla 0-0 y 1-1 y deprime 1-0 y 0-1", () => {
  // La razón de ser de la corrección. Se compara contra el producto de los
  // dos Poisson independientes, que es lo que habría sin τ.
  const lambdaLocal = 1.4;
  const lambdaVisita = 1.3;
  const dist = distribucion({ lambdaLocal, lambdaVisita });

  const pois = (k: number, l: number) => {
    let f = 1;
    for (let i = 2; i <= k; i++) f *= i;
    return (Math.exp(-l) * Math.pow(l, k)) / f;
  };
  const independiente = (a: number, b: number) =>
    pois(a, lambdaLocal) * pois(b, lambdaVisita);

  // La rejilla está normalizada y el producto no, así que se comparan razones
  // contra una celda que τ no toca.
  const ancla = dist[2]![2]! / independiente(2, 2);

  assert.ok(dist[0]![0]! / independiente(0, 0) > ancla, "0-0 debería subir");
  assert.ok(dist[1]![1]! / independiente(1, 1) > ancla, "1-1 debería subir");
  assert.ok(dist[1]![0]! / independiente(1, 0) < ancla, "1-0 debería bajar");
  assert.ok(dist[0]![1]! / independiente(0, 1) < ancla, "0-1 debería bajar");
});

test("rho es negativo · en positivo haría lo contrario", () => {
  // No es una tautología: es la comprobación de que el signo no se cambió sin
  // querer en un refactor. Con rho positivo el modelo dejaría de predecir el
  // 0-0 donde el mercado lo pone por encima de los dos equipos.
  assert.ok(RHO < 0);
});

test("las tres vías suman 1", () => {
  const v = vias(distribucion({ lambdaLocal: 1.87, lambdaVisita: 0.87 }));
  assert.ok(Math.abs(v.local + v.empate + v.visita - 1) < 1e-12);
  assert.ok(v.local > v.visita, "el que más marca gana más veces");
});

test("calibración A · reproduce el 1 y el 2 del mercado", () => {
  // Lazio–Monza, Serie A jornada 6: 1.60 / 4.15 / 5.80 decimal.
  // Sin margen: 60.2% / 23.2% / 16.6%.
  const medias = calibrar(0.602, 0.166);
  const v = vias(distribucion(medias));

  assert.ok(Math.abs(v.local - 0.602) < 0.003, `P(1) = ${v.local}`);
  assert.ok(Math.abs(v.visita - 0.166) < 0.003, `P(2) = ${v.visita}`);
  // Y el empate sale por complemento, sin haberlo pedido.
  assert.ok(Math.abs(v.empate - 0.232) < 0.006, `P(X) = ${v.empate}`);
});

test("calibración A · un favorito extremo también cuadra", () => {
  // Viking–Bayern, Champions jornada 2: 4.5% / 8.9% / 86.6%.
  const medias = calibrar(0.045, 0.866);
  const v = vias(distribucion(medias));

  assert.ok(Math.abs(v.local - 0.045) < 0.005, `P(1) = ${v.local}`);
  assert.ok(Math.abs(v.visita - 0.866) < 0.005, `P(2) = ${v.visita}`);
  assert.ok(medias.lambdaVisita > medias.lambdaLocal * 3);
});

test("calibración B · el total queda clavado y el favorito también", () => {
  // Hull–Everton, Premier jornada 6: el Under 2.5 a 1.80 pedía 2.20 goles,
  // y los cinco partidos del Hull promediaban 2.0. El 1X2 implicaba 2.68.
  const medias = calibrarConTotal(2.2, 0.255);

  assert.ok(
    Math.abs(medias.lambdaLocal + medias.lambdaVisita - 2.2) < 1e-9,
    "el total es exacto por construcción",
  );
  const v = vias(distribucion(medias));
  assert.ok(Math.abs(v.local - 0.255) < 0.003, `P(1) = ${v.local}`);
});

test("calibración B · es monótona en el reparto", () => {
  // Lo que hace válida la bisección: más probabilidad para el local pide más
  // goles del local.
  const flojo = calibrarConTotal(3.0, 0.25);
  const fuerte = calibrarConTotal(3.0, 0.55);
  assert.ok(fuerte.lambdaLocal > flojo.lambdaLocal);
  assert.ok(fuerte.lambdaVisita < flojo.lambdaVisita);
});

test("un partido simétrico da un reparto simétrico", () => {
  // Shakhtar–AEK con el primer precio que encontré era 36.5 / 27.1 / 36.5, y
  // dejó dos marcadores empatados hasta la tercera cifra. La simetría tiene
  // que salir del modelo, no de la suerte del redondeo.
  const medias = calibrarConTotal(2.7, 0.365);
  assert.ok(Math.abs(medias.lambdaLocal - medias.lambdaVisita) < 0.02);
});

test("medias minúsculas no revientan la rejilla", () => {
  // τ en 0-0 vale `1 - λL·λV·ρ`, que con λ chicas se acerca a 1 por arriba;
  // el riesgo está en que alguna celda salga negativa y contamine la suma.
  const dist = distribucion({ lambdaLocal: 0.01, lambdaVisita: 0.01 });
  assert.ok(Math.abs(suma(dist) - 1) < 1e-12);
  assert.ok(dist[0]![0]! > 0.9, "casi todo tiene que ser 0-0");
});
