/**
 * JAFFETT23 · Fuerza 23 de futbol: el índice propio, con empate
 * ---------------------------------------------------------------------------
 * Función pura. Decidido el 15 de diciembre de 2026 (doc 65, D5): un Elo por
 * liga que da las TRES probabilidades (local, empate, visita) y los goles
 * esperados, porque en el futbol la diferencia de goles decide casi todos los
 * desempates. **Nunca usa la línea del mercado ni el marcador de Pronos.**
 *
 * ── EL MODELO ───────────────────────────────────────────────────────────────
 *
 * Cada equipo tiene un Elo (base 1500). Para un partido, d = Elo local +
 * ventaja de local − Elo visita, y los goles de cada lado son Poisson:
 *
 *   λ local = μ/2 · e^( c·d )      λ visita = μ/2 · e^( −c·d )
 *
 * μ son los goles por partido de la liga. De ahí salen las tres
 * probabilidades, y el empate aparece solo (≈ 25–28 %, como en la realidad).
 * Después del partido, el Elo se mueve como en el Elo mundial de selecciones:
 * K · G · (resultado − esperado), con G = 1, 1.5 o (11 + margen)/8 según el
 * margen, y esperado = P(local) + P(empate)/2.
 *
 * Entre torneos (Liga MX) el Elo no vuelve a 1500: conserva una parte de su
 * distancia a la media (`arrastre`: 0.8 en la Liga MX). En la Champions, la `previa` de cada equipo puede venir
 * de su liga o de la edición anterior; sin previa, 1500.
 *
 * Los parámetros se eligieron el 16 de diciembre de 2026 contra los partidos
 * reales de 2023–2026 (datos-prueba/futbol-2023-2026.json): ver la prueba
 * «calibración» para el Brier y la pérdida logarítmica de cada liga.
 */

export type ParametrosFutbol = { base: number; k: number; local: number; c: number; mu: number; arrastre: number };

/** Liga MX: 882 partidos de 2023–2026 pronosticados antes de jugarse (log 1.015 contra 1.064 sin modelo). */
export const FUERZA_LIGA_MX: ParametrosFutbol = { base: 1500, k: 24, local: 70, c: 0.0018, mu: 2.84, arrastre: 0.8 };
/**
 * Champions: 252 partidos de la fase de liga 2024-25 y 2025-26 (log 0.932 contra 1.013). La K es
 * alta porque cada equipo juega solo ocho: con una buena previa (su liga) bajaría.
 */
export const FUERZA_CHAMPIONS: ParametrosFutbol = { base: 1500, k: 50, local: 50, c: 0.0028, mu: 3.32, arrastre: 0.67 };

export type PartidoFuerzaFutbol = { local: string; visita: string; gl: number; gv: number };
export type Probabilidades = { local: number; empate: number; visita: number; lambdaLocal: number; lambdaVisita: number };

const MAX_GOLES = 10;
function poisson(l: number): number[] {
  const p = new Array<number>(MAX_GOLES + 1);
  p[0] = Math.exp(-l);
  for (let k = 1; k <= MAX_GOLES; k++) p[k] = (p[k - 1]! * l) / k;
  return p;
}

/** Las tres probabilidades y los goles esperados de un partido. `neutral`: sin ventaja de local (una final). */
export function probabilidadesFutbol(eloLocal: number, eloVisita: number, p: ParametrosFutbol, neutral = false): Probabilidades {
  const d = eloLocal + (neutral ? 0 : p.local) - eloVisita;
  const lambdaLocal = (p.mu / 2) * Math.exp(p.c * d), lambdaVisita = (p.mu / 2) * Math.exp(-p.c * d);
  const a = poisson(lambdaLocal), b = poisson(lambdaVisita);
  let local = 0, empate = 0, visita = 0;
  for (let i = 0; i <= MAX_GOLES; i++) for (let j = 0; j <= MAX_GOLES; j++) {
    const q = a[i]! * b[j]!;
    if (i > j) local += q; else if (i < j) visita += q; else empate += q;
  }
  const s = local + empate + visita;
  return { local: local / s, empate: empate / s, visita: visita / s, lambdaLocal, lambdaVisita };
}

const multiplicador = (margen: number) => { const m = Math.abs(margen); return m <= 1 ? 1 : m === 2 ? 1.5 : (11 + m) / 8; };

/**
 * El Elo de cada equipo después de los partidos dados, EN ORDEN de fecha.
 * `inicio`: el Elo con que arranca cada uno (otro torneo, otra liga); el que
 * no está, arranca en la base.
 */
export function fuerzaFutbol(partidos: PartidoFuerzaFutbol[], p: ParametrosFutbol, inicio?: Map<string, number>): Map<string, number> {
  const r = new Map<string, number>(inicio ?? []);
  const de = (id: string) => r.get(id) ?? p.base;
  for (const x of partidos) {
    const l = de(x.local), v = de(x.visita);
    const pr = probabilidadesFutbol(l, v, p);
    const esperado = pr.local + pr.empate / 2;
    const real = x.gl > x.gv ? 1 : x.gl < x.gv ? 0 : 0.5;
    const cambio = p.k * multiplicador(x.gl - x.gv) * (real - esperado);
    r.set(x.local, l + cambio);
    r.set(x.visita, v - cambio);
  }
  return r;
}

/** El Elo con que arranca el torneo siguiente: un paso hacia la media. */
export function arrastrar(elo: Map<string, number>, p: ParametrosFutbol): Map<string, number> {
  return new Map([...elo].map(([id, e]) => [id, p.base + (e - p.base) * p.arrastre]));
}
