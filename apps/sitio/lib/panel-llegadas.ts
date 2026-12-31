/**
 * De qué red llegó cada cuenta (099 y 100, artefacto 100 · A): el sello junta los enlaces de una misma
 * red y la ficha dice cuál fue. Puro y con su prueba.
 */
import { redDe } from "@jaffett23/reglas";
import { LLEGADA as T } from "./panel-textos.ts";

const DE_RED = new Set(["ig", "fb", "wa", "tt", "yt", "pauta", "inv", "qr"]);
/** ¿La trajo un enlace nuestro? Decide el color del sello. */
export const esRed = (llegada: string) => DE_RED.has(redDe(llegada));

/** El nombre del sello y del menú. Un enlace nuevo, sin nombre aquí, se lee con su código. */
export const nombreLlegada = (llegada: string | null | undefined): string => T.redes[redDe(llegada ?? "sin-dato")] ?? llegada!;

/** El de la ficha: la red y, si tiene varios enlaces, cuál. */
export function enlaceLlegada(llegada: string | null | undefined): string {
  const red = nombreLlegada(llegada);
  const cual = llegada ? T.enlaces[llegada] ?? (redDe(llegada) !== llegada ? llegada : null) : null;
  return cual ? `${red} · ${cual}` : red;
}

/** Las opciones del menú, de la que más cuentas trajo a la que menos. «Sin dato», al final. */
export function opcionesLlegada(llegadas: Record<string, { n: number }> | undefined): { clave: string; nombre: string; n: number }[] {
  const suma = new Map<string, number>();
  for (const [k, v] of Object.entries(llegadas ?? {})) suma.set(redDe(k), (suma.get(redDe(k)) ?? 0) + v.n);
  return [...suma].map(([clave, n]) => ({ clave, nombre: nombreLlegada(clave), n }))
    .sort((a, b) => Number(a.clave === "sin-dato") - Number(b.clave === "sin-dato") || b.n - a.n || a.nombre.localeCompare(b.nombre, "es"));
}
