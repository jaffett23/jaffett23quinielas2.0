/**
 * JAFFETT23 · Fuerza 23: el índice propio de cada equipo
 * ---------------------------------------------------------------------------
 * Función pura. Un Elo con margen de victoria, alimentado SOLO con los
 * resultados de la temporada que ya guardamos. Decidido el 14 de diciembre de
 * 2026 (docs/etapa-6/decisiones.md §9, D3): rellena los partidos del
 * simulador que no tienen tu quiniela (la NFL no tiene predicción del proveedor), y
 * mueve la simulación de la temporada.
 *
 * **Nunca usa la línea del mercado** (es solo de Pronos y no sale a la app) ni
 * el marcador de Pronos. Por eso se puede enseñar, rotulado «Fuerza 23».
 *
 * ── LOS NÚMEROS ─────────────────────────────────────────────────────────────
 *
 * Base 1500, K 20, ventaja de local 48 y el multiplicador de margen
 *   ln(|margen| + 1) · 2.2 / (diferencia del ganador · 0.001 + 2.2)
 * son los del Elo de la NFL que publicó FiveThirtyEight. Arrancar a todos en
 * 1500 cada temporada es lo más simple y lo único que permite la base (no
 * guarda temporadas pasadas); con 13 semanas jugadas ya pesa poco.
 *
 * Medido el 14 de diciembre de 2026 con las temporadas 2023–2025 (cada
 * partido pronosticado con el Elo de antes de jugarlo, semanas 5 a 18):
 * ver la prueba «calibración». Un empate en la NFL pasa en ~0.3 % de los
 * partidos: el modelo no lo da (D5: el empate lo elige la persona).
 */

export type ParametrosFuerza = { base: number; k: number; local: number };
export const FUERZA_NFL: ParametrosFuerza = { base: 1500, k: 20, local: 48 };

export type PartidoFuerza = { local: string; visita: string; puntosLocal: number; puntosVisita: number };

/** Probabilidad de que gane el local, con la ventaja de jugar en casa. */
export function probabilidadLocal(eloLocal: number, eloVisita: number, p: ParametrosFuerza = FUERZA_NFL): number {
  return 1 / (1 + 10 ** (-(eloLocal + p.local - eloVisita) / 400));
}

/** El Elo de cada equipo después de los partidos dados, EN ORDEN de fecha. */
export function fuerzaNfl(partidos: PartidoFuerza[], p: ParametrosFuerza = FUERZA_NFL): Map<string, number> {
  const r = new Map<string, number>();
  const de = (id: string) => r.get(id) ?? p.base;
  for (const x of partidos) {
    const l = de(x.local), v = de(x.visita);
    const esperado = probabilidadLocal(l, v, p);
    const margen = x.puntosLocal - x.puntosVisita;
    const real = margen > 0 ? 1 : margen < 0 ? 0 : 0.5;
    const difGanador = (l + p.local - v) * (margen >= 0 ? 1 : -1);
    const mult = margen === 0 ? 1 : (Math.log(Math.abs(margen) + 1) * 2.2) / (difGanador * 0.001 + 2.2);
    const cambio = p.k * mult * (real - esperado);
    r.set(x.local, l + cambio);
    r.set(x.visita, v - cambio);
  }
  return r;
}
