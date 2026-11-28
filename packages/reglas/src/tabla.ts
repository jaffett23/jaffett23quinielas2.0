/**
 * JAFFETT23 · El orden de una tabla de jugadores
 * ---------------------------------------------------------------------------
 * Una sola regla para país, grupos y amigos:
 *   1. más puntos
 *   2. más marcadores exactos
 *   3. más resultados acertados
 *   4. quien envió antes su primera predicción
 * Quien empata en los cuatro comparte puesto, y el siguiente puesto se salta
 * (1, 2, 2, 4).
 */

export type FilaTabla = {
  usuarioId: string;
  puntos: number;
  exactos: number;
  resultados: number;
  /** ISO 8601. Sin predicciones, null: va al final de su empate. */
  primeraPrediccionEn: string | null;
};

export type FilaConPuesto<T extends FilaTabla> = T & { puesto: number };

function comparar(a: FilaTabla, b: FilaTabla): number {
  if (a.puntos !== b.puntos) return b.puntos - a.puntos;
  if (a.exactos !== b.exactos) return b.exactos - a.exactos;
  if (a.resultados !== b.resultados) return b.resultados - a.resultados;
  if (a.primeraPrediccionEn === b.primeraPrediccionEn) return 0;
  if (a.primeraPrediccionEn == null) return 1;
  if (b.primeraPrediccionEn == null) return -1;
  return a.primeraPrediccionEn < b.primeraPrediccionEn ? -1 : 1;
}

export function ordenarTabla<T extends FilaTabla>(filas: T[]): FilaConPuesto<T>[] {
  const orden = [...filas].sort(comparar);
  const salida: FilaConPuesto<T>[] = [];
  orden.forEach((fila, i) => {
    const previa = salida[i - 1];
    const puesto = previa && comparar(previa, fila) === 0 ? previa.puesto : i + 1;
    salida.push({ ...fila, puesto });
  });
  return salida;
}

/** El podio corta por PUESTO, no por número de filas: un empate en el tercero entra completo. */
export function podio<T extends FilaTabla>(filas: T[], puestos = 3): FilaConPuesto<T>[] {
  return ordenarTabla(filas).filter((f) => f.puesto <= puestos);
}
