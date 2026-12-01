import { getLocales } from "expo-localization";
import { en } from "./en";
import { es, type Textos } from "./es";

export type Idioma = "es" | "en";

/**
 * El idioma del aparato; lo que no sea inglés se atiende en español.
 * Se lee la lista de idiomas del teléfono (expo-localization) y no `Intl`: en iOS,
 * `Intl` da el idioma de la APP, y una app que no declara español recibe inglés
 * aunque el teléfono esté en español. app.json declara las dos (CFBundleLocalizations).
 */
export function idiomaDelAparato(): Idioma {
  let codigo = "";
  try { codigo = getLocales()[0]?.languageCode ?? ""; } catch { /* sin el módulo nativo */ }
  if (!codigo) codigo = Intl.DateTimeFormat().resolvedOptions().locale;
  return codigo.toLowerCase().startsWith("en") ? "en" : "es";
}

export const idioma: Idioma = idiomaDelAparato();
export const t: Textos = idioma === "en" ? en : es;
/** Para formatear fechas y horas en el idioma de la app, no en el que iOS le dé por defecto. */
export const localeApp = idioma === "en" ? "en-US" : "es-MX";
export type ClaveAviso = keyof Textos["aviso"];
