/**
 * Pozo Social · cómo se reparte.
 * La misma regla vive en `pozos_resolver()` (migración 040), que es la que paga; esto es lo que
 * la app usa para enseñar «si terminara ahora». Si cambia una, cambia la otra.
 *   · Con tres o más dentro: 60 · 30 · 10. Con dos: todo al primero. Con menos no hay pozo.
 *   · Quienes empatan juntan las casillas de sus lugares y las parten por igual.
 *   · Lo que sobre del redondeo va al mejor colocado (a igualdad, por orden alfabético).
 */
export const POZO = { cuotaMinima: 10, cuotaMaxima: 200, paso: 10, minimo: 2 } as const;

export type EnPozo = { usuario: string; puntos: number };

/** Los porcentajes que tocan según cuánta gente entró. */
export function repartoDe(dentro: number): number[] {
  return dentro >= 3 ? [60, 30, 10] : dentro === 2 ? [100] : [];
}

export const cuotaValida = (cuota: number) =>
  Number.isInteger(cuota) && cuota >= POZO.cuotaMinima && cuota <= POZO.cuotaMaxima && cuota % POZO.paso === 0;

/** Cuánto le toca a cada quien. Solo salen quienes cobran algo. */
export function repartirPozo(cuota: number, dentro: EnPozo[]): Record<string, number> {
  const n = dentro.length;
  if (n < POZO.minimo) return {};
  const bote = cuota * n;
  const pct = repartoDe(n);
  const orden = [...dentro].sort((a, b) => b.puntos - a.puntos || a.usuario.toLowerCase().localeCompare(b.usuario.toLowerCase()));
  const casilla = orden.map((_, i) => Math.floor(((pct[i] ?? 0) * bote) / 100));
  const premio = orden.map((x) => {
    const iguales = orden.map((y, i) => (y.puntos === x.puntos ? i : -1)).filter((i) => i >= 0);
    return Math.floor(iguales.reduce((s, i) => s + casilla[i]!, 0) / iguales.length);
  });
  premio[0]! += bote - premio.reduce((s, x) => s + x, 0);
  return Object.fromEntries(orden.map((x, i) => [x.usuario, premio[i]!] as const).filter(([, p]) => p > 0));
}
