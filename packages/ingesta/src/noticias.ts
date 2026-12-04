/**
 * Noticias por RSS. API-Sports no trae noticias, así que salen de los feeds
 * públicos de medios en español, con enlace a la nota y el crédito de la foto.
 *
 * - La imagen NO se copia: se guarda la dirección que manda la fuente y la app
 *   la pinta desde el servidor de la fuente (decisión I1, 30 de noviembre de 2026).
 * - Fuera lo que sea de apuestas: la casa no las tiene ni las anuncia.
 * - Una fuente que falla no detiene a las demás.
 * - Las fuentes viven en `noticias_fuentes` (027) y se encienden y apagan desde el
 *   panel. Si la tabla no contesta, se usan las de `FEEDS`, que son las de arranque.
 * La Serie A va con Mundo Deportivo (042): Marca y AS no tienen un feed suyo que se actualice.
 */
import { rpc, type Base } from "./base.ts";

export type Feed = { liga: string; fuente: string; url: string };
/** Las de arranque: la misma lista que siembran la 027 y la 042. Solo se usan si la tabla no contesta. */
export const FEEDS: Feed[] = [
  { liga: "nfl", fuente: "Marca", url: "https://www.marca.com/mx/rss/nfl.xml" },
  { liga: "liga-mx", fuente: "Marca", url: "https://www.marca.com/mx/rss/futbol/liga-mx.xml" },
  { liga: "premier", fuente: "Marca", url: "https://www.marca.com/mx/rss/futbol/premier-league.xml" },
  { liga: "laliga", fuente: "AS", url: "https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/primera/" },
  { liga: "champions", fuente: "AS", url: "https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/champions/" },
  { liga: "serie-a", fuente: "Mundo Deportivo", url: "https://www.mundodeportivo.com/feed/rss/futbol/serie-a" },
];

export type Noticia = { liga: string; titular: string; resumen: string | null; fuente: string; url: string; imagen: string | null; credito: string | null; publicada: string };

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", iexcl: "¡", iquest: "¿", ntilde: "ñ", Ntilde: "Ñ",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", uuml: "ü", laquo: "«", raquo: "»" };

/** El texto de una etiqueta: sin CDATA, sin HTML, con las entidades resueltas. */
export function limpiar(crudo: string | undefined | null): string {
  if (!crudo) return "";
  return crudo
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(\w+);/g, (m, n) => ENTIDADES[n] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

const etiqueta = (item: string, nombre: string) => item.match(new RegExp(`<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)</${nombre}>`))?.[1];
const atributo = (tag: string, nombre: string) => tag.match(new RegExp(`\\s${nombre}="([^"]*)"`))?.[1];

/** La imagen de una nota: la primera etiqueta de medios que sea imagen y vaya por https. Un video no cuenta. */
export function imagenDe(item: string): string | null {
  for (const tag of item.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/g) ?? []) {
    const url = limpiar(atributo(tag, "url")), tipo = atributo(tag, "type") ?? "", medio = atributo(tag, "medium") ?? "";
    if (!url.startsWith("https://")) continue;
    const esImagen = tipo.startsWith("image/") || medio === "image" || (tag.startsWith("<media:thumbnail") && !tipo) || (!tipo && !medio && /\.(jpe?g|png|webp)(\?|$)/i.test(url));
    if (esImagen && !/\.(mp4|m3u8)(\?|$)/i.test(url)) return url;
  }
  return null;
}

// Apuestas, momios y quinielas de pago (Progol, loterías): la casa no las tiene ni las anuncia.
const DE_APUESTAS = /apuesta|momio|pron[oó]stico.*(cuota|apost)|casino|\bbet\b|progol|protouch|loter[ií]a|melate|quiniela ganadora/i;

/** Las notas de un feed. Sin titular, sin enlace https o sin fecha legible, la nota no entra. */
export function leerFeed(xml: string, feed: Feed, ahora = Date.now()): Noticia[] {
  const notas: Noticia[] = [];
  for (const item of xml.match(/<item\b[\s\S]*?<\/item>/g) ?? []) {
    const titular = limpiar(etiqueta(item, "title")), url = limpiar(etiqueta(item, "link"));
    const fecha = Date.parse(limpiar(etiqueta(item, "pubDate")));
    if (!titular || !url.startsWith("https://") || Number.isNaN(fecha)) continue;
    if (DE_APUESTAS.test(url) || DE_APUESTAS.test(titular)) continue;
    // Un reloj adelantado en la fuente no pone una nota «dentro de dos horas».
    const publicada = new Date(Math.min(fecha, ahora)).toISOString();
    const imagen = imagenDe(item);
    const credito = imagen ? limpiar(etiqueta(item, "media:credit")) || null : null;
    notas.push({ liga: feed.liga, titular, resumen: limpiar(etiqueta(item, "description")).slice(0, 600) || null, fuente: feed.fuente, url, imagen, credito, publicada });
  }
  return notas;
}

/** Pide un feed y lo lee. Lo usa la ingesta y el panel, para probar una dirección antes de guardarla. */
export async function traerFeed(feed: Feed): Promise<Noticia[]> {
  const res = await fetch(feed.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; lector-rss)", Accept: "application/rss+xml, application/xml, text/xml" }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(String(res.status));
  return leerFeed(await res.text(), feed);
}

export type ResultadoNoticias = { feeds: number; guardadas: number; errores: string[] };

/** Trae los feeds y guarda lo que haya. Se salta si lo último guardado tiene menos de `cadaMin` minutos. */
export async function correrNoticias(base: Base, cadaMin = 30, porFeed = 20): Promise<ResultadoNoticias> {
  const r: ResultadoNoticias = { feeds: 0, guardadas: 0, errores: [] };
  const edad = await rpc<string | null>(base, "noticias_edad").catch(() => null);
  // Postgres contesta un intervalo «HH:MM:SS»; con días delante, ya pasó de sobra.
  const m = typeof edad === "string" ? edad.match(/^(\d+):(\d+):/) : null;
  if (m && !/day/.test(edad!) && Number(m[1]) * 60 + Number(m[2]) < cadaMin) return r;
  const todas: Noticia[] = [];
  const fuentes = await rpc<Feed[]>(base, "noticias_fuentes_activas").catch(() => null);
  for (const feed of Array.isArray(fuentes) ? fuentes : FEEDS) {
    try {
      todas.push(...(await traerFeed(feed)).slice(0, porFeed));
      r.feeds += 1;
    } catch (e) { r.errores.push(`${feed.liga}/${feed.fuente}: ${e instanceof Error ? e.message : String(e)}`); }
  }
  // La misma nota puede venir en dos feeds: gana la primera.
  const unicas = [...new Map(todas.map((n) => [n.url, n])).values()];
  if (unicas.length) r.guardadas = await rpc<number>(base, "guardar_noticias", { p: unicas });
  return r;
}
