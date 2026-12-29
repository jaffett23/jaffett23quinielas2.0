/**
 * De dónde llega la gente (marketing, docs/etapa-6/73, D1–D9 validadas el 21 de diciembre de 2026).
 * Cada red enlaza con `?r=<origen>` (`jaffett23.com/app?r=tt`). El sitio guarda el origen en la
 * cookie `jf_origen` y suma una visita; la app suma el alta al crear el perfil. El conteo
 * solo guarda números (080, `conteo_origen`). Desde la 099, la cuenta creada en la web guarda además su
 * red (`perfiles_privado.origen`, `guardar_origen`): decidido el 29 de diciembre de 2026, aviso v11.
 *
 * Lo usan el proxy del sitio (visita, cookie y campaña de la tienda) y la app web (el alta).
 * Puro: el día y el aparato llegan como argumentos.
 */

export const COOKIE_ORIGEN = "jf_origen";
/** 30 días, como en la v1. */
export const DIAS_COOKIE_ORIGEN = 30;
/** El origen de quien llega sin enlace: el alta igual se cuenta, para tener el total. */
export const ORIGEN_DIRECTO = "directo";

const FORMA = /^[a-z0-9][a-z0-9_-]{0,31}$/;

/** El origen limpio (minúsculas, sin espacios) o null si no tiene la forma de la 080. */
export function origenDe(valor: string | null | undefined): string | null {
  const o = (valor ?? "").trim().toLowerCase();
  return FORMA.test(o) ? o : null;
}

/**
 * Lo que pide un enlace al pintar su tarjeta (WhatsApp, Facebook, TikTok, X, Telegram…) no es una
 * persona: no cuenta (D4). Los buscadores tampoco.
 */
export function esRastreador(agente: string | null | undefined): boolean {
  const a = agente ?? "";
  if (!a) return true;
  // Ojo: los navegadores DENTRO de TikTok, Instagram y Facebook sí son personas (llevan «musical_ly»,
  // «Instagram» o «FBAN»); lo que no cuenta son sus rastreadores, que se llaman distinto.
  return /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp|skypeuripreview|slack-imgproxy|embedly|preview|bytespider|headless|lighthouse|^curl|^wget|python|node-fetch|undici|axios|go-http/i.test(a);
}

/** La cookie guarda «origen.AAAA-MM-DD»: qué red y qué día se contó por última vez. */
export function leerCookieOrigen(valor: string | null | undefined): { origen: string; dia: string } | null {
  const m = /^([a-z0-9][a-z0-9_-]{0,31})\.(\d{4}-\d{2}-\d{2})$/.exec(valor ?? "");
  return m ? { origen: m[1]!, dia: m[2]! } : null;
}

export const escribirCookieOrigen = (origen: string, dia: string): string => `${origen}.${dia}`;

/**
 * Una visita con `?r=`: si cuenta y qué cookie queda. Una por origen, por navegador y por día (D5);
 * el último enlace gana (D8). `dia` es el día de México (AAAA-MM-DD).
 */
export function visitaConOrigen(
  parametro: string | null | undefined,
  cookie: string | null | undefined,
  dia: string,
  agente: string | null | undefined,
): { cuenta: boolean; cookie: string | null; origen: string | null } {
  const origen = origenDe(parametro);
  if (!origen || esRastreador(agente)) return { cuenta: false, cookie: null, origen: null };
  const previa = leerCookieOrigen(cookie);
  const yaContada = previa?.origen === origen && previa.dia === dia;
  return { cuenta: !yaContada, cookie: escribirCookieOrigen(origen, dia), origen };
}

/** El origen que trae alguien: el del enlace de ahora o, si no, el de la cookie (D8). */
export const origenVigente = (parametro: string | null | undefined, cookie: string | null | undefined): string | null =>
  origenDe(parametro) ?? leerCookieOrigen(cookie)?.origen ?? null;

/**
 * La ficha de la tienda con la campaña puesta (D7). App Store: `pt` (número de proveedor) y `ct`
 * (el origen), sin `pt` no hay campaña. Google Play: `referrer` con `utm_source`.
 */
export function fichaConCampana(tienda: "apple" | "google", ficha: string, origen: string | null, proveedor?: string | null): string {
  if (!origen) return ficha;
  const url = new URL(ficha);
  if (tienda === "apple") {
    const pt = (proveedor ?? "").trim();
    if (!/^\d+$/.test(pt)) return ficha;
    url.searchParams.set("pt", pt);
    url.searchParams.set("ct", origen);
    url.searchParams.set("mt", "8");
  } else {
    url.searchParams.set("referrer", `utm_source=${origen}&utm_medium=social`);
  }
  return url.toString();
}

/** El día de México de un instante, AAAA-MM-DD (lo mismo que `conteo_origen.dia`). */
export function diaDeMexico(ahora: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

export type DestinoVisita = "tienda_apple" | "tienda_google" | "app_web" | "pagina";
export type DetalleVisita = DestinoVisita | "web_android" | "pagina_android";

/** A dónde llegó la visita. Lo que abre la web desde un teléfono Android va aparte (091). */
export function detalleDeVisita(destino: DestinoVisita, android: boolean): DetalleVisita {
  if (!android) return destino;
  return destino === "app_web" ? "web_android" : destino === "pagina" ? "pagina_android" : destino;
}

/** En la app: desde qué vía nació la cuenta (D6). La web de un teléfono Android va aparte (091). */
export function viaDeAlta(plataforma: string, telefonoAndroid = false): "web" | "web_android" | "app_ios" | "app_android" {
  return plataforma === "ios" ? "app_ios" : plataforma === "android" ? "app_android" : telefonoAndroid ? "web_android" : "web";
}

const FAMILIAS: [RegExp, string][] = [
  [/^igh?(-|$)/, "ig"], [/^fbg?(-|$)/, "fb"], [/^wac?(-|$)/, "wa"], [/^tt(-|$)/, "tt"], [/^yt(-|$)/, "yt"], [/^pauta(-|$)/, "pauta"],
];
/** La red a la que pertenece un enlace: Instagram, Facebook y WhatsApp tienen varios. Gemela de `red_de` (100). */
export const redDe = (llegada: string): string => FAMILIAS.find(([r]) => r.test(llegada))?.[1] ?? llegada;
