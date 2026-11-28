import { en } from "./en";
import { es, type Textos } from "./es";

export type Idioma = "es" | "en";

/** El idioma del aparato; lo que no sea inglés se atiende en español. */
export function idiomaDelAparato(): Idioma {
  const local = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
  return local.startsWith("en") ? "en" : "es";
}

export const idioma: Idioma = idiomaDelAparato();
export const t: Textos = idioma === "en" ? en : es;
export type ClaveAviso = keyof Textos["aviso"];
