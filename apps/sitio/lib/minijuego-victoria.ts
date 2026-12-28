/**
 * ¿Ganó de verdad? Vuelve a jugar la partida que anotó la base (093) con los toques que mandó el
 * teléfono. Puro y con su prueba: la ruta /api/minijuego solo pregunta aquí y le dice a la base.
 */
import { HILO, MOTOR_HILO, quienesHilo, repiteHilo, type ToqueHilo } from "@jaffett23/reglas";

export type PartidaBase = { modo: "mueve" | "tiros"; pelotas: number; de_pronos: number; semilla: number; motor: number; estado: string };
export type Veredicto = { resultado: "gano" | "perdio" | "no_coincide"; pasos: number };

/** Con la recarga no caben más toques que estos en una partida entera. */
const TOPE_TOQUES = Math.ceil(HILO.tope / HILO.recarga) + 1;

/** Los toques vienen como [paso, x, y]. null: el cuerpo no tiene esa forma. */
export function leerToques(v: unknown): ToqueHilo[] | null {
  if (!Array.isArray(v) || v.length > TOPE_TOQUES) return null;
  const toques: ToqueHilo[] = [];
  for (const t of v) {
    if (!Array.isArray(t) || t.length !== 3 || !t.every((n) => Number.isInteger(n))) return null;
    toques.push({ paso: t[0], x: t[1], y: t[2] });
  }
  return toques;
}

export function revisarVictoria(p: PartidaBase, toques: ToqueHilo[]): Veredicto {
  // Con otro motor la partida sale distinta: no se puede afirmar nada, y no se paga.
  if (p.motor !== MOTOR_HILO) return { resultado: "no_coincide", pasos: 0 };
  const r = repiteHilo(p.semilla, quienesHilo(p.modo, p.pelotas, 0, p.de_pronos), p.modo, 0, toques);
  if (!r.valida) return { resultado: "no_coincide", pasos: 0 };
  return { resultado: r.lugar === 1 ? "gano" : "perdio", pasos: r.pasos };
}
