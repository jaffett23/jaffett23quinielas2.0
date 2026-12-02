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

export type Seccion = { id: string; titulo: string; bloques: Bloque[] };

export type TextoLegal = { titulo: string; entrada?: string; secciones: Seccion[] };

export type Cual = "terminos" | "privacidad" | "reglas";
export type Idioma = "es" | "en";

/** Partir un texto en trozos normales y en negrita. */
export function trozos(texto: string): { t: string; negrita: boolean }[] {
  return texto.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((t) =>
    t.startsWith("**") && t.endsWith("**") ? { t: t.slice(2, -2), negrita: true } : { t, negrita: false });
}
