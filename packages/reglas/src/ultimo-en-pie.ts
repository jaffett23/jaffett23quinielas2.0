/**
 * JAFFETT23 · Último en pie
 * ---------------------------------------------------------------------------
 * REGLAS (v2, noviembre de 2026)
 *   · Cada jornada eliges UN equipo. Si gana, sigues igual. Si empata o
 *     pierde, pierdes una vida. Sin elegir, también.
 *   · Cinco vidas por temporada; se pueden comprar más con moneda virtual.
 *   · La vida se cobra cuando TERMINA el partido de tu equipo, no al cierre
 *     de la jornada.
 *   · No se repite equipo. Si ya usaste todos los elegibles, se reinician.
 *   · Un partido aplazado anula la elección: no cuesta nada y el equipo
 *     vuelve a estar disponible.
 *   · Si todos se quedan sin vidas no hay excepción: la tabla queda como
 *     terminó, se reconoce a los tres primeros y vuelve la temporada siguiente.
 *   · Orden: más vidas; después, mayor diferencia de goles sumada de los
 *     equipos elegidos. Entre eliminados, quien cayó más tarde va arriba.
 */

export const VIDAS_INICIALES = 5;

export type Cobro = "gano" | "fallo" | "sin_elegir" | "anulada";

/** El equipo elegido tenía que GANAR: el empate es fallo. */
export function resultadoEleccion(golesEquipo: number, golesRival: number): "gano" | "fallo" {
  return golesEquipo > golesRival ? "gano" : "fallo";
}

export function vidasTras(vidas: number, cobro: Cobro): number {
  if (cobro === "gano" || cobro === "anulada") return vidas;
  return Math.max(0, vidas - 1);
}

/**
 * Qué equipos se pueden elegir. `usados` son los del ciclo en curso; si ya no
 * queda ninguno elegible entre los que juegan, el ciclo se reinicia.
 */
export function equiposElegibles(
  juegan: number[],
  usados: number[],
): { elegibles: number[]; reinicia: boolean } {
  const gastados = new Set(usados);
  const libres = juegan.filter((id) => !gastados.has(id));
  if (libres.length > 0 || juegan.length === 0) return { elegibles: libres, reinicia: false };
  return { elegibles: [...juegan], reinicia: true };
}

export type FilaUep = {
  usuarioId: string;
  vidas: number;
  diferenciaGoles: number;
  /** ISO 8601 del momento en que perdió su última vida; null si sigue en pie. */
  eliminadoEn: string | null;
};

export type FilaUepConPuesto<T extends FilaUep> = T & { puesto: number };

function comparar(a: FilaUep, b: FilaUep): number {
  if (a.vidas !== b.vidas) return b.vidas - a.vidas;
  if (a.vidas === 0 && a.eliminadoEn !== b.eliminadoEn) {
    // Entre eliminados, aguantar más es ir más arriba.
    return (a.eliminadoEn ?? "") > (b.eliminadoEn ?? "") ? -1 : 1;
  }
  return b.diferenciaGoles - a.diferenciaGoles;
}

export function ordenarUep<T extends FilaUep>(filas: T[]): FilaUepConPuesto<T>[] {
  const orden = [...filas].sort(comparar);
  const salida: FilaUepConPuesto<T>[] = [];
  orden.forEach((fila, i) => {
    const previa = salida[i - 1];
    const puesto = previa && comparar(previa, fila) === 0 ? previa.puesto : i + 1;
    salida.push({ ...fila, puesto });
  });
  return salida;
}

export function sigueEnPie(fila: Pick<FilaUep, "vidas">): boolean {
  return fila.vidas > 0;
}

/** Con nadie en pie la temporada termina para ese ámbito: queda el podio. */
export function temporadaTerminada(filas: Pick<FilaUep, "vidas">[]): boolean {
  return filas.length > 0 && filas.every((f) => f.vidas === 0);
}
