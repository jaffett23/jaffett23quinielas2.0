/**
 * JAFFETT23 · Pronos en Último en pie
 * ---------------------------------------------------------------------------
 * Decidido por Braulio el 7 de diciembre de 2026 (opción 1 de tres): Pronos
 * juega Último en pie como uno más. Cinco vidas, sin repetir equipo, en la
 * tabla del país y en la de cada grupo que lo tenga, y se le puede eliminar.
 *
 * Función pura: no toca red ni base y no lee el reloj (`ahora` llega de fuera).
 *
 * ── CÓMO ELIGE ──────────────────────────────────────────────────────────────
 *
 * El favorito más claro que todavía tenga libre: el equipo con la mayor
 * probabilidad de GANAR su partido (el empate cuesta vida, así que la que
 * cuenta es la de ganar, no la de «no perder»). Es avaro a propósito: no
 * guarda equipos fuertes para después. Si con eso se queda sin favoritos a
 * media edición, es justo lo que la opción 1 acepta y lo que hay que medir.
 *
 * La probabilidad sale, en este orden:
 *   1. la línea del mercado, sin margen (la misma que usa para sus marcadores
 *      y que nunca sale a la app);
 *   2. si no hay línea, los porcentajes de la predicción del proveedor.
 * Un partido sin ninguna de las dos no se considera.
 *
 * ── CUÁNDO ELIGE ────────────────────────────────────────────────────────────
 *
 * Una vez por jornada y no cambia lo ya elegido, igual que con sus marcadores.
 * La ventana se abre cuando el primer partido por jugar de la jornada empieza
 * en 24 horas o menos. Dentro de ella espera a tener datos de TODOS los
 * partidos, salvo que el primero empiece en 12 horas o menos: entonces elige
 * con lo que haya, porque esperar más le cuesta opciones (cada partido que
 * empieza sale de la lista).
 *
 * Los equipos repetidos: `usados` son los del ciclo en curso. Si ya no queda
 * ninguno libre entre los que juegan, se reinicia el ciclo como para
 * cualquiera (`equiposElegibles`) y la base abre el ciclo nuevo.
 */
import { equiposElegibles } from "./ultimo-en-pie.ts";

export const UEP_PRONOS_VENTANA_HORAS = 24;
export const UEP_PRONOS_SIN_ESPERA_HORAS = 12;

/** Probabilidades de 0 a 1. `empate` es null o 0 donde no se puede empatar. */
export type ProbabilidadesUep = { local: number; empate: number | null; visitante: number };

export type PartidoUep = {
  partidoId: number;
  localId: number;
  visitanteId: number;
  /** ISO 8601. */
  iniciaEn: string;
  /** La línea del mercado, ya sin margen. */
  mercado: ProbabilidadesUep | null;
  /** La predicción del proveedor, ya en 0 a 1. */
  proveedor: ProbabilidadesUep | null;
};

export type EleccionPronosUep = {
  partidoId: number;
  equipoId: number;
  /** La probabilidad de ganar con la que eligió. */
  probabilidad: number;
  fuente: "mercado" | "proveedor";
  /** Si el ciclo se reinició para poder elegir. */
  reinicia: boolean;
  /** Los otros tres mejores que tenía libres, por si hay que explicar la elección. */
  alternativas: { partidoId: number; equipoId: number; probabilidad: number }[];
};

function valida(p: ProbabilidadesUep | null): p is ProbabilidadesUep {
  return !!p && Number.isFinite(p.local) && Number.isFinite(p.visitante) && p.local > 0 && p.visitante > 0
    && p.local < 1 && p.visitante < 1;
}

/** Las probabilidades que cuentan para un partido, con su fuente; null si no hay datos. */
export function probabilidadesDe(p: Pick<PartidoUep, "mercado" | "proveedor">): { prob: ProbabilidadesUep; fuente: "mercado" | "proveedor" } | null {
  if (valida(p.mercado)) return { prob: p.mercado, fuente: "mercado" };
  if (valida(p.proveedor)) return { prob: p.proveedor, fuente: "proveedor" };
  return null;
}

/** Los partidos que todavía se pueden elegir: no han empezado. */
function porJugar(partidos: PartidoUep[], ahora: number): PartidoUep[] {
  return partidos.filter((p) => new Date(p.iniciaEn).getTime() > ahora);
}

/**
 * ¿Ya toca elegir? Sí dentro de la ventana, con datos de todos los partidos por
 * jugar, o en cuanto el primero esté a 12 horas o menos.
 */
export function tocaElegirUep(partidos: PartidoUep[], ahora: number): boolean {
  const vivos = porJugar(partidos, ahora);
  if (!vivos.length) return false;
  const primero = Math.min(...vivos.map((p) => new Date(p.iniciaEn).getTime()));
  const faltan = (primero - ahora) / 3_600_000;
  if (faltan > UEP_PRONOS_VENTANA_HORAS) return false;
  if (faltan <= UEP_PRONOS_SIN_ESPERA_HORAS) return true;
  return vivos.every((p) => probabilidadesDe(p) !== null);
}

/** Los partidos por jugar que todavía no tienen línea del mercado: a esos se les pide. */
export function sinLineaUep(partidos: PartidoUep[], ahora: number): number[] {
  return porJugar(partidos, ahora).filter((p) => !valida(p.mercado)).map((p) => p.partidoId);
}

/**
 * El favorito más claro que tenga libre. Desempate, por si dos equipos tienen la
 * misma probabilidad: el de menos probabilidad de empate (perder la vida por un
 * empate es lo que más se evita), después el partido que empieza antes y al
 * final el id más chico, para que dos corridas elijan lo mismo.
 */
export function elegirPronosUep(partidos: PartidoUep[], usados: number[], ahora: number): EleccionPronosUep | null {
  const vivos = porJugar(partidos, ahora);
  const juegan = vivos.flatMap((p) => [p.localId, p.visitanteId]);
  const { elegibles, reinicia } = equiposElegibles(juegan, usados);
  const libres = new Set(elegibles);

  const opciones: { partidoId: number; equipoId: number; probabilidad: number; empate: number; inicia: number; fuente: "mercado" | "proveedor" }[] = [];
  for (const p of vivos) {
    const datos = probabilidadesDe(p);
    if (!datos) continue;
    const empate = datos.prob.empate ?? 0;
    const inicia = new Date(p.iniciaEn).getTime();
    if (libres.has(p.localId)) opciones.push({ partidoId: p.partidoId, equipoId: p.localId, probabilidad: datos.prob.local, empate, inicia, fuente: datos.fuente });
    if (libres.has(p.visitanteId)) opciones.push({ partidoId: p.partidoId, equipoId: p.visitanteId, probabilidad: datos.prob.visitante, empate, inicia, fuente: datos.fuente });
  }
  opciones.sort((a, b) => b.probabilidad - a.probabilidad || a.empate - b.empate || a.inicia - b.inicia || a.equipoId - b.equipoId);
  const [mejor, ...resto] = opciones;
  if (!mejor) return null;
  return {
    partidoId: mejor.partidoId,
    equipoId: mejor.equipoId,
    probabilidad: mejor.probabilidad,
    fuente: mejor.fuente,
    reinicia,
    alternativas: resto.slice(0, 3).map(({ partidoId, equipoId, probabilidad }) => ({ partidoId, equipoId, probabilidad })),
  };
}
