/**
 * La forma de un texto legal: secciones con bloques. El mismo dato lo pintan la app
 * (React Native) y el sitio (Next): ninguno guarda su propia copia del texto.
 * Dentro de un texto, **así** es negrita; no hay más marcado.
 */
export type Bloque =
  | { p: string }
  | { lista: string[] }
  | { numerada: string[] }
  | { tabla: { encabezados: string[]; filas: string[][] } };

/** Un juego de las reglas oficiales (artefacto 57 · B, elegido el 11 dic 2026): la app y el sitio las separan por juego. */
export type Juego = { id: string; nombre: string };

/** `juego`: a qué juego pertenece; sin él, la sección vale para todos y va al final de cada uno. */
export type Seccion = { id: string; titulo: string; juego?: string; bloques: Bloque[] };

/** `paraTodos`: el título de las secciones sin juego, donde se ven todas juntas (el sitio). */
export type TextoLegal = { titulo: string; entrada?: string; juegos?: Juego[]; paraTodos?: string; secciones: Seccion[] };

/** Las secciones que se ven con un juego elegido: las suyas y, después, las de todos. */
export const seccionesDe = (t: TextoLegal, juego: string | null): Seccion[] =>
  juego == null || !t.juegos?.length ? t.secciones : [...t.secciones.filter((s) => s.juego === juego), ...t.secciones.filter((s) => !s.juego)];

export type Cual = "terminos" | "privacidad" | "reglas";
export type Idioma = "es" | "en";

/** Partir un texto en trozos normales y en negrita. */
export function trozos(texto: string): { t: string; negrita: boolean }[] {
  return texto.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((t) =>
    t.startsWith("**") && t.endsWith("**") ? { t: t.slice(2, -2), negrita: true } : { t, negrita: false });
}
