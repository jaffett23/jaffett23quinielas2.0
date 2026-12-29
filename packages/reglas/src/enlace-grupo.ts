/**
 * El enlace de un grupo (pedido de Braulio, 18 de diciembre de 2026 · docs/etapa-6/77): compartir
 * un grupo manda jaffett23.com/g/<código>. Lo usan la app (el texto de compartir, la ruta
 * g/[codigo] y el código que espera mientras alguien entra) y el sitio (la página /g/[codigo]).
 *
 * El código de un grupo son 8 letras mayúsculas o números (017). Se acepta como lo teclea o lo
 * pega una persona: minúsculas, espacios o un guion en medio («ab12-cd34»).
 */

export const SITIO_GRUPO = "https://jaffett23.com";

/** El código limpio, o null si no son exactamente 8 letras o números. */
export function codigoDeGrupo(texto: string | null | undefined): string | null {
  const c = (texto ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === 8 ? c : null;
}

/** El enlace que se comparte. */
export function enlaceDeGrupo(codigo: string, sitio: string = SITIO_GRUPO): string {
  const c = codigoDeGrupo(codigo);
  if (!c) throw new Error(`código de grupo inválido: ${codigo}`);
  return `${sitio}/g/${c}`;
}

/** El código para leerlo: «AB12 CD34». */
export const codigoALaVista = (codigo: string): string => `${codigo.slice(0, 4)} ${codigo.slice(4)}`;

/** Lo que abre la app desde la página, mientras no haya enlaces universales: su esquema. */
export const esquemaDeGrupo = (codigo: string): string => `jaffett23://g/${codigo}`;

/**
 * En Android, un «intent» de Chrome: abre la app si está instalada y, si no, va a `respaldo`
 * (la app web o la tienda). Dentro de la propia página el App Link no salta (Android solo lo
 * usa cuando el enlace llega de otra app), así que el botón de la página va por aquí (29 dic 2026).
 */
export const intentDeGrupo = (codigo: string, respaldo: string): string =>
  `intent://g/${codigo}#Intent;scheme=jaffett23;package=com.jaffett23.app;S.browser_fallback_url=${encodeURIComponent(respaldo)};end`;

/** Un código guardado mientras alguien entra o se registra caduca a las 24 horas. */
export const PENDIENTE_HORAS = 24;
export function pendienteVigente(guardado: { codigo: string; en: number } | null | undefined, ahora: number): string | null {
  if (!guardado || typeof guardado.en !== "number") return null;
  if (ahora - guardado.en > PENDIENTE_HORAS * 3_600_000 || ahora < guardado.en - 60_000) return null;
  return codigoDeGrupo(guardado.codigo);
}

/** El color de la sigla de un grupo sale de su nombre: siempre el mismo (la app y la página del enlace). */
function grafemas(texto: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: "grapheme" }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  return Seg ? Array.from(new Seg(undefined, { granularity: "grapheme" }).segment(texto), (x) => x.segment) : Array.from(texto);
}
const TONOS_SIGLA = ["#EF3093", "#1F86EA", "#18A058", "#E5484D", "#8E7CFF", "#E8A100", "#0C0B12", "#3ED6A6"];
export function siglaDeGrupo(nombre: string): { letras: string; tono: string } {
  // Por grafemas y no por unidades de UTF-16: un emoji partido a la mitad rompía la sigla.
  const palabras = nombre.trim().split(/\s+/).filter(Boolean).map(grafemas);
  const primera = palabras[0] ?? [], ultima = palabras[palabras.length - 1] ?? [];
  const letras = ((primera[0] ?? "") + (palabras.length > 1 ? ultima[0] ?? "" : primera[1] ?? "")).toUpperCase();
  let h = 0; for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { letras, tono: TONOS_SIGLA[h % TONOS_SIGLA.length]! };
}
