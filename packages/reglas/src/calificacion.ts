/**
 * JAFFETT23 · Motor de calificación de la quiniela
 * ---------------------------------------------------------------------------
 * Funciones puras, sin base de datos ni red. Las usan la app (En Vivo), el
 * sitio y el cron que califica al final. El mismo marcador da siempre los
 * mismos puntos, pregunte quien pregunte.
 *
 * REGLAS (v2, noviembre de 2026)
 *   +1  por acertar los goles o puntos del local
 *   +1  por acertar los goles o puntos del visitante
 *   +1  por acertar el resultado: quién gana, o el empate
 *   Máximo 3 por partido, sin bono por marcador exacto: el exacto se guarda
 *   como estadística y criterio de desempate.
 *
 *   En eliminatorias puntúa el marcador al final de la prórroga. Si deciden
 *   los penales, el marcador sigue siendo el empate, y el punto de resultado
 *   lo gana quien dijo EMPATE o quien dijo que ganaba el que pasó en la tanda.
 *   Así el empate exacto vale 3, como cualquier otro marcador exacto.
 */

export type Lado = "local" | "visitante";
export type Estado = "vivo" | "logrado" | "perdido" | "pendiente";

export type Desglose = {
  local: 0 | 1;
  visitante: 0 | 1;
  resultado: 0 | 1;
  total: number;
  /** Acertó los dos marcadores. No suma: es desempate y logro visible. */
  exacto: boolean;
};

type Signo = -1 | 0 | 1;

const signo = (local: number, visitante: number): Signo =>
  Math.sign(local - visitante) as Signo;

/**
 * ¿Acertó el resultado? Sin penales, mismo signo. Con penales el partido
 * terminó empatado: acierta quien dijo empate y quien dijo al que pasó.
 */
export function aciertaResultado(
  realLocal: number,
  realVisitante: number,
  predLocal: number,
  predVisitante: number,
  ganadorPenales?: Lado | null,
): boolean {
  const real = signo(realLocal, realVisitante);
  const pred = signo(predLocal, predVisitante);
  if (real === pred) return true;
  if (real !== 0 || !ganadorPenales) return false;
  return pred === (ganadorPenales === "local" ? 1 : -1);
}

/** Calificación definitiva de un partido terminado. */
export function calificar(
  realLocal: number,
  realVisitante: number,
  predLocal: number,
  predVisitante: number,
  ganadorPenales?: Lado | null,
): Desglose {
  const local = realLocal === predLocal ? 1 : 0;
  const visitante = realVisitante === predVisitante ? 1 : 0;
  const resultado = aciertaResultado(realLocal, realVisitante, predLocal, predVisitante, ganadorPenales) ? 1 : 0;
  return {
    local,
    visitante,
    resultado,
    total: local + visitante + resultado,
    exacto: local === 1 && visitante === 1,
  };
}

/**
 * Lo que hace posible En Vivo: LOS MARCADORES SOLO SUBEN. Si el equipo ya
 * rebasó tu número, ese punto está muerto; si aún no llega, sigue vivo.
 */
export function estadoMarcador(real: number | null, pred: number | null): Estado {
  if (pred == null || real == null) return "pendiente";
  if (real === pred) return "logrado";
  return real > pred ? "perdido" : "vivo";
}

/** El resultado solo se resuelve al final: marcarlo antes sería mentir. */
export function estadoResultado(
  realLocal: number | null,
  realVisitante: number | null,
  predLocal: number | null,
  predVisitante: number | null,
  final: boolean,
  ganadorPenales?: Lado | null,
): Estado {
  if (predLocal == null || predVisitante == null) return "pendiente";
  if (realLocal == null || realVisitante == null) return "pendiente";
  if (!final) return "vivo";
  return aciertaResultado(realLocal, realVisitante, predLocal, predVisitante, ganadorPenales)
    ? "logrado"
    : "perdido";
}

/** Puntos ya asegurados y puntos que todavía pueden caer. */
export function contarPuntos(estados: Estado[]) {
  return {
    asegurados: estados.filter((e) => e === "logrado").length,
    enJuego: estados.filter((e) => e === "logrado" || e === "vivo").length,
  };
}
