/**
 * JAFFETT23 · El reparto de puntos de un partido de americano
 * ---------------------------------------------------------------------------
 * Función pura. No toca red ni base.
 *
 * ── POR QUÉ NO SIRVE EL MODELO DEL FUTBOL ───────────────────────────────────
 *
 * Porque en el americano los puntos no llegan de uno en uno. Un Poisson de
 * media 23 reparte masa en el 22, el 23 y el 24 por igual, y eso es
 * exactamente lo que no pasa en un campo: **el 23 es raro y el 24 es común**,
 * porque los puntos vienen en paquetes de 7 y de 3.
 *
 * Esto no es teoría. El primer modelo de la NFL que corrí a mano era un
 * Poisson escalado y escupía marcadores como 10-17 con demasiada frecuencia
 * porque dividía frecuencias empíricas por una normal simétrica, lo que
 * exageraba la cola baja. Se reconstruyó desde la mecánica del juego y la
 * mejora fue inmediata: la semana 4 de 2026 cerró en 12 de 48 contra un 26.1%
 * proyectado, la mejor calibración de las dos temporadas.
 *
 * ── LA MECÁNICA ─────────────────────────────────────────────────────────────
 *
 *   puntos = 7 · touchdowns + 3 · field goals
 *
 * con los touchdowns y los goles de campo repartidos cada uno como un Poisson.
 * El 7 es la aproximación de un touchdown con su patada buena —el reparto
 * exacto entre 6, 7 y 8 puntos añade ruido y no cambia la elección— y el
 * 77/23 es cómo se divide la anotación de la liga entre las dos vías.
 *
 * El resultado tiene la forma correcta sin que nadie se la imponga: picos
 * naturales en 3, 7, 10, 13, 14, 17, 20, 21, 24, 27 y 31, y **1, 2, 4, 5, 8 y
 * 11 puntos imposibles**, que es justo lo que pasa en el americano de verdad.
 *
 * ── LO QUE ESTE MODELO HACE PEOR, Y ESTÁ ANOTADO ────────────────────────────
 *
 * Supone que los dos equipos anotan independientemente, y eso dispersa el
 * margen más de lo que se dispersa en la realidad (~16.5 puntos de desviación
 * contra ~13.5 medidos). Un margen demasiado disperso abarata al favorito, y
 * en la NFL el punto del ganador es el 76–83% del valor de un partido.
 *
 * No se corrige aquí: lo corrige `pronos.ts` imponiendo las vías del
 * mercado sobre la rejilla ya construida. Así el error queda en un sitio y con
 * nombre, en vez de repartido en una constante mágica.
 */

/** Qué fracción de la anotación llega por touchdown. El resto, por patada. */
const PARTE_TOUCHDOWN = 0.77;

/** Puntos de un touchdown con su conversión. Ver la cabecera. */
const PUNTOS_TOUCHDOWN = 7;

/** Puntos de un gol de campo. */
const PUNTOS_PATADA = 3;

/**
 * Hasta cuántos puntos por equipo se calcula.
 *
 * `deportes.marcador_max` vale 100 porque es el límite de lo que la base
 * acepta, no de lo que vale la pena calcular: el récord de la NFL moderna
 * está en 72 y con una media de 24 la probabilidad de pasar de 70 es
 * despreciable. Setenta deja la rejilla en 71×71 y cubre todo lo que tiene
 * masa.
 */
export const TECHO_NFL = 70;

/** Las dos medias de punto de un partido. */
export type Medias = { mediaLocal: number; mediaVisita: number };

function factorial(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function poisson(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
}

/**
 * De la línea del mercado a las dos medias de punto.
 *
 * ⚠️ `lineaLocal` ES LA LÍNEA DEL LOCAL, no la del favorito. −3 significa que
 * el local da tres puntos; +3, que los recibe. Leerlo como «lo que da el
 * favorito» acierta en la mitad de los partidos y falla en la otra sin que
 * nada avise — en la v1 lo demostraron cuatro partidos del 21 de agosto de
 * 2026.
 *
 *   margen esperado (local − visitante) = −lineaLocal
 *   total                               = mediaLocal + mediaVisita
 */
export function mediasDeLaLinea(total: number, lineaLocal: number): Medias {
  return {
    mediaLocal: (total - lineaLocal) / 2,
    mediaVisita: (total + lineaLocal) / 2,
  };
}

/**
 * El reparto de puntos de UN equipo, por la mecánica del juego.
 *
 * Devuelve un vector `p[puntos]` de longitud `techo + 1`, sin normalizar: lo
 * normaliza la rejilla conjunta.
 */
export function repartoDeUnEquipo(media: number, techo: number = TECHO_NFL): number[] {
  const porTouchdown = (PARTE_TOUCHDOWN * media) / PUNTOS_TOUCHDOWN;
  const porPatada = ((1 - PARTE_TOUCHDOWN) * media) / PUNTOS_PATADA;

  const p = new Array<number>(techo + 1).fill(0);
  const maxTd = Math.floor(techo / PUNTOS_TOUCHDOWN);
  const maxFg = Math.floor(techo / PUNTOS_PATADA);

  for (let td = 0; td <= maxTd; td++) {
    const pTd = poisson(td, porTouchdown);
    if (pTd < 1e-12) continue;
    for (let fg = 0; fg <= maxFg; fg++) {
      const puntos = PUNTOS_TOUCHDOWN * td + PUNTOS_PATADA * fg;
      if (puntos > techo) break;
      p[puntos] = p[puntos]! + pTd * poisson(fg, porPatada);
    }
  }

  return p;
}

/**
 * La rejilla conjunta: `dist[local][visitante]`, sumando 1.
 *
 * El producto de los dos repartos. La independencia es la aproximación que la
 * cabecera reconoce, y la arregla el ajuste de vías de `pronos.ts`.
 */
export function distribucion(
  { mediaLocal, mediaVisita }: Medias,
  techo: number = TECHO_NFL,
): number[][] {
  const pLocal = repartoDeUnEquipo(mediaLocal, techo);
  const pVisita = repartoDeUnEquipo(mediaVisita, techo);

  const dist: number[][] = [];
  let suma = 0;

  for (let a = 0; a <= techo; a++) {
    const fila: number[] = [];
    dist[a] = fila;
    for (let b = 0; b <= techo; b++) {
      const celda = pLocal[a]! * pVisita[b]!;
      fila[b] = celda;
      suma += celda;
    }
  }

  if (suma > 0) {
    for (const fila of dist) {
      for (let b = 0; b < fila.length; b++) fila[b] = fila[b]! / suma;
    }
  }

  return dist;
}
