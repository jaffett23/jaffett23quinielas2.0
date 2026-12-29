/**
 * Lo que dice cada jornada pasada en el menú de jornadas de Último en pie: «libra» si conservaste la
 * vida, «vida» si la perdiste y nada si no contó. No elegir también cuesta una vida, igual que en
 * `recalcular_uep` y `uep_vidas_desde`: por eso un hueco se marca, pero solo desde que juegas y
 * mientras te quedaban vidas.
 */
export type PasoUep = { numero: number; resultado: "gano" | "fallo" | "anulada" | null };
export type MarcaUep = "libra" | "vida";

/**
 * @param jornadas los números de las jornadas ya pasadas, en cualquier orden
 * @param pasos tus elecciones; una jornada puede traer una anulada y la que la reemplazó
 * @param desde la primera jornada que te cuenta; `null` si es la de tu primera elección
 */
export function marcasUep(jornadas: number[], pasos: PasoUep[], vidas: number, desde: number | null = null): Map<number, MarcaUep> {
  const marcas = new Map<number, MarcaUep>();
  const inicio = desde ?? (pasos.length ? Math.min(...pasos.map((p) => p.numero)) : Infinity);
  let quedan = vidas;
  for (const n of [...jornadas].sort((a, b) => a - b)) {
    if (n < inicio || quedan <= 0) continue;
    const mios = pasos.filter((p) => p.numero === n);
    const vale = mios.find((p) => p.resultado !== "anulada");
    if (vale?.resultado === "gano") marcas.set(n, "libra");
    else if (vale?.resultado === "fallo" || mios.length === 0) { marcas.set(n, "vida"); quedan--; }
  }
  return marcas;
}
