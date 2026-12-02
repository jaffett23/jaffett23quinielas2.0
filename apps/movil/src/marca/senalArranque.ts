/**
 * ¿Ya terminó el arranque? Lo marca `Arranque` al irse (o en cuanto sabe que no sale,
 * como en la web). La pantalla de entrar lo espera para soltar la pelota del 23 desde
 * el mismo punto donde el arranque la dejó, y para subir su panel.
 */
import { useSyncExternalStore } from "react";

let terminado = false;
const oyentes = new Set<() => void>();

export function marcarArranqueTerminado(): void {
  if (terminado) return;
  terminado = true;
  for (const o of oyentes) o();
}

export function useArranqueTerminado(): boolean {
  return useSyncExternalStore(
    (o) => { oyentes.add(o); return () => oyentes.delete(o); },
    () => terminado,
    () => terminado,
  );
}
