/**
 * El orden de las ligas en Inicio: primero la que cierra antes. Puro y con el reloj por
 * argumento (orden-cierre.test.ts).
 *   · El cierre de una liga es el MÁS PRÓXIMO de los que le quedan por delante: el de su
 *     jornada o el de sus adelantados y aplazados, que van aparte (033).
 *   · Un cierre que ya pasó no cuenta: esa liga no tiene nada que se acabe.
 *   · Las ligas sin cierre van al final, en el orden del catálogo (`orden`), que también
 *     desempata a dos que cierran a la vez. Así la lista no baila sin motivo.
 */
type ConCierre = { orden: number };

/** El cierre más próximo que sigue por delante, en milisegundos; null si no queda ninguno. */
export function proximoCierre(cierres: readonly (string | null | undefined)[], ahora: number): number | null {
  let mejor: number | null = null;
  for (const c of cierres) {
    if (!c) continue;
    const ms = Date.parse(c);
    if (Number.isFinite(ms) && ms > ahora && (mejor === null || ms < mejor)) mejor = ms;
  }
  return mejor;
}

export function ordenarPorCierre<L extends ConCierre>(ligas: readonly L[], ahora: number, cierresDe: (l: L) => readonly (string | null | undefined)[]): L[] {
  return ligas
    .map((l) => ({ l, cierre: proximoCierre(cierresDe(l), ahora) }))
    .sort((a, b) => {
      if (a.cierre !== null && b.cierre !== null && a.cierre !== b.cierre) return a.cierre - b.cierre;
      if ((a.cierre === null) !== (b.cierre === null)) return a.cierre === null ? 1 : -1;
      return a.l.orden - b.l.orden;
    })
    .map((x) => x.l);
}

/**
 * El orden de las ligas de Fantasy en Inicio (pedido por Braulio el 21 dic 2026): primero las que
 * están jugando, luego la que empieza antes su próximo partido y al final las que no tienen
 * ninguno por delante. Empates, en el orden del catálogo.
 */
export function ordenarFantasy<L extends ConCierre>(ligas: readonly L[], ahora: number, enJuego: (l: L) => boolean, proximoDe: (l: L) => string | null | undefined): L[] {
  const grupo = (x: { vivo: boolean; prox: number | null }) => (x.vivo ? 0 : x.prox !== null ? 1 : 2);
  return ligas
    .map((l) => ({ l, vivo: enJuego(l), prox: proximoCierre([proximoDe(l)], ahora) }))
    .sort((a, b) => grupo(a) - grupo(b) || (grupo(a) === 1 && a.prox !== b.prox ? a.prox! - b.prox! : 0) || a.l.orden - b.l.orden)
    .map((x) => x.l);
}
