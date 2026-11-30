/**
 * JAFFETT23 · Tests del reparto de puntos del americano
 * ---------------------------------------------------------------------------
 * Estas pruebas son la razón de que este modelo exista. Un Poisson pasaría la
 * mitad de ellas y fallaría la que importa: **que 1, 2, 4, 5, 8 y 11 puntos
 * son imposibles.** Si alguien sustituye la mecánica por algo más simple, aquí
 * se entera.
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  distribucion,
  mediasDeLaLinea,
  repartoDeUnEquipo,
  TECHO_NFL,
} from "./pronos-nfl.ts";

/** Lo que de verdad no se puede anotar en futbol americano. */
const IMPOSIBLES = [1, 2, 4, 5, 8, 11];

/** Marcadores comunes. Todos son 7a + 3b con a, b enteros ≥ 0. */
const POSIBLES = [0, 3, 6, 7, 9, 10, 12, 13, 14, 16, 17, 20, 21, 23, 24, 27, 28, 31];

test("1, 2, 4, 5, 8 y 11 puntos son imposibles", () => {
  const p = repartoDeUnEquipo(24);
  for (const puntos of IMPOSIBLES) {
    assert.equal(p[puntos]!, 0, `${puntos} puntos debería ser imposible`);
  }
});

test("los marcadores comunes del americano sí tienen masa", () => {
  const p = repartoDeUnEquipo(24);
  for (const puntos of POSIBLES) {
    assert.ok(p[puntos]! > 0, `${puntos} puntos debería ser posible`);
  }
});

test("el reparto de un equipo tiene la media pedida", () => {
  // Sale SIN normalizar —lo normaliza la rejilla conjunta— así que la media se
  // comprueba sobre el reparto ya normalizado, que es como lo consume la
  // rejilla.
  //
  // El rango es el de la NFL de verdad: con totales de 36 a 54 y líneas de
  // hasta 13 puntos, la media de un equipo va de ~12 a ~30. Lo que pasa por
  // encima lo documenta la prueba siguiente.
  for (const media of [12, 13, 17.5, 20, 23.5, 27, 30]) {
    const p = repartoDeUnEquipo(media);
    const masa = p.reduce((t, x) => t + x, 0);
    const esperanza = p.reduce((t, x, puntos) => t + x * puntos, 0) / masa;

    assert.ok(
      Math.abs(esperanza - media) < 0.25,
      `media pedida ${media}, obtenida ${esperanza}`,
    );
  }
});

test("el techo se come masa, y está medido · no es un error de redondeo", () => {
  /**
   * ── LA LIMITACIÓN, ESCRITA EN VEZ DE ESCONDIDA ────────────────────────────
   *
   * `TECHO_NFL` descarta los marcadores por encima de 70 puntos, y cuanto más
   * alta es la media más masa se queda fuera. Medido el 16 de octubre de 2026:
   *
   *   media 20 → 0.019%    media 27 → 0.229%    media 35 → 1.533%
   *   media 24 → 0.089%    media 31 → 0.651%
   *
   * Un equipo con media 31 sale de un partido de ~62 puntos de total, que pasa
   * pero es raro. Y aun así NO cambia la elección: comprobado subiendo el
   * techo a 84 y a 98 en un total de 62 con línea −7, los tres dan 27-20 y los
   * puntos esperados difieren en la cuarta cifra. La masa descartada vive toda
   * en marcadores que no pueden ser el óptimo.
   *
   * Por eso el techo se queda en 70: subirlo costaría casi el doble de tiempo
   * de cómputo y no movería una sola predicción.
   */
  const descartada = (media: number) =>
    1 - repartoDeUnEquipo(media).reduce((t, x) => t + x, 0);

  assert.ok(descartada(24) < 0.001, `media 24 pierde ${descartada(24)}`);
  assert.ok(descartada(31) < 0.01, `media 31 pierde ${descartada(31)}`);
  // Y crece con la media, que es lo que la hace predecible en vez de sorpresa.
  assert.ok(descartada(35) > descartada(31));
  assert.ok(descartada(31) > descartada(24));
  assert.ok(descartada(20) < descartada(24));

  // El sesgo que eso mete en la media, por si alguien lo necesita en números:
  // con media 35 el reparto normalizado promedia 34.34, seis décimas menos.
  // En el rango real de la NFL —hasta 30— no pasa de un cuarto de punto.
  const sesgo = (media: number) => {
    const p = repartoDeUnEquipo(media);
    const masa = p.reduce((t, x) => t + x, 0);
    return media - p.reduce((t, x, puntos) => t + x * puntos, 0) / masa;
  };
  assert.ok(sesgo(30) < 0.25, `media 30 se sesga ${sesgo(30)}`);
  assert.ok(sesgo(35) > 0.5, `media 35 se sesga ${sesgo(35)}`);
});

test("el 24 es más probable que el 23 · los puntos vienen en paquetes", () => {
  // La diferencia con un Poisson, en un solo número. Un Poisson de media 24
  // daría P(23) ≈ P(24); aquí el 24 es 7·3+3·1 y el 23 es 7·2+3·3, que pide
  // una patada más.
  const p = repartoDeUnEquipo(24);
  assert.ok(p[24]! > p[23]!, `P(24)=${p[24]!} debería superar P(23)=${p[23]!}`);
  assert.ok(p[21]! > p[22]!, `P(21)=${p[21]!} debería superar P(22)=${p[22]!}`);
  assert.ok(p[17]! > p[18]!, `P(17)=${p[17]!} debería superar P(18)=${p[18]!}`);
});

test("la línea del local manda, y su signo también", () => {
  // ⚠️ docs/TRAMPAS.md: en ESPN el spread es del LOCAL aunque el texto nombre
  // al favorito. −3 = el local da tres puntos.
  const localFavorito = mediasDeLaLinea(44, -3);
  assert.equal(localFavorito.mediaLocal, 23.5);
  assert.equal(localFavorito.mediaVisita, 20.5);

  const visitaFavorita = mediasDeLaLinea(44, +3);
  assert.equal(visitaFavorita.mediaLocal, 20.5);
  assert.equal(visitaFavorita.mediaVisita, 23.5);

  // El total se conserva en los dos casos.
  for (const m of [localFavorito, visitaFavorita]) {
    assert.equal(m.mediaLocal + m.mediaVisita, 44);
  }
});

test("el total mueve las medias tanto como la línea", () => {
  // El hallazgo de la semana 4 de 2026: con el mismo spread, un total de 38 y
  // uno de 54 son dos partidos distintos. Si alguien decidiera leer solo el
  // spread, esta prueba se cae.
  const bajo = mediasDeLaLinea(38, -7);
  const alto = mediasDeLaLinea(54, -7);

  assert.equal(bajo.mediaLocal - bajo.mediaVisita, 7);
  assert.equal(alto.mediaLocal - alto.mediaVisita, 7);
  assert.ok(alto.mediaLocal > bajo.mediaLocal + 7);
});

test("la rejilla conjunta suma 1 y llega al techo", () => {
  const dist = distribucion(mediasDeLaLinea(47, -3.5));
  const total = dist.reduce((t, f) => t + f.reduce((s, p) => s + p, 0), 0);
  assert.ok(Math.abs(total - 1) < 1e-6, `suma ${total}`);
  assert.equal(dist.length, TECHO_NFL + 1);
});

test("un marcador imposible sigue siendo imposible en la rejilla conjunta", () => {
  const dist = distribucion(mediasDeLaLinea(47, -3.5));
  // Ni el local ni el visitante pueden anotar 5.
  for (let b = 0; b <= TECHO_NFL; b++) assert.equal(dist[5]![b]!, 0);
  for (let a = 0; a <= TECHO_NFL; a++) assert.equal(dist[a]![5]!, 0);
  // Pero 24-17 sí.
  assert.ok(dist[24]![17]! > 0);
});

test("el empate existe aunque el mercado no lo cotice", () => {
  // La NFL no vende precio de empate porque es raro, no porque sea imposible.
  // El ajuste de vías de pronos.ts cuenta con que esta masa no es
  // cero.
  const dist = distribucion(mediasDeLaLinea(44, -1));
  let empate = 0;
  for (let a = 0; a <= TECHO_NFL; a++) empate += dist[a]![a]!;
  assert.ok(empate > 0, "tiene que haber masa en la diagonal");
  assert.ok(empate < 0.05, "pero poca");
});
