/** Un reloj que avanza cada segundo, compartido por toda la pantalla. */
import { useSyncExternalStore } from "react";

let ahora = Date.now();
const oyentes = new Set<() => void>();
let intervalo: ReturnType<typeof setInterval> | null = null;

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  if (!intervalo) intervalo = setInterval(() => { ahora = Date.now(); oyentes.forEach((o) => o()); }, 1000);
  return () => { oyentes.delete(oyente); if (oyentes.size === 0 && intervalo) { clearInterval(intervalo); intervalo = null; } };
}

export const useAhora = () => useSyncExternalStore(suscribir, () => ahora, () => ahora);

/** «02:14:36» con menos de un día; «1 d 03:10» con menos de tres; «4 d» con más. */
export function restante(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const dos = (n: number) => String(n).padStart(2, "0");
  if (d >= 3) return `${d} d`;
  if (d >= 1) return `${d} d ${dos(h)}:${dos(m)}`;
  return `${dos(h)}:${dos(m)}:${dos(x)}`;
}
