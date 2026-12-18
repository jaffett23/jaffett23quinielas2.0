/**
 * Los accesorios del Blobatar: el catálogo y su dibujo. Puro.
 *
 * Cada pieza devuelve texto SVG sobre el mismo lienzo de 120×120 que el cuerpo,
 * repartido en tres capas: `fon` (el fondo, detrás de todo), `det` (detrás del
 * cuerpo: marcos, efectos, capa) y `del` (delante: lo que se lleva puesto). Las
 * piezas de cabeza, cara y cuello se anclan a la silueta (`tope`, `fondo`, `izq`,
 * `der`); las de mano, al final del brazo. Es el dibujo validado en
 * docs/etapa-4/20-accesorios.html, sin cambios.
 *
 * Una pieza por RANURA: cabeza, cara, cuello, mano, marco, efecto y fondo. Lo
 * decide Postgres al equipar (`equipar`); aquí `unaPorRanura` lo repite para
 * dibujar, por si llegara una lista vieja.
 */
import type { Silueta } from "./blobatar.ts";
import { anclar, CAPA_POR_RANURA, coloresDe, recolorear, resanear, type PiezaExtra } from "./piezas-extra.ts";

export type Ranura = "cabeza" | "cara" | "cuello" | "mano" | "marco" | "efecto" | "fondo";
export type Rareza = "comun" | "raro" | "epico" | "logro";
export type Pieza = { clave: string; ranura: Ranura; rareza: Rareza };
type Capas = { fon?: string; det?: string; del?: string };

export const RANURAS: Ranura[] = ["cabeza", "cara", "cuello", "mano", "marco", "efecto", "fondo"];
export const PRECIOS: Record<Exclude<Rareza, "logro">, number> = { comun: 60, raro: 250, epico: 500 };

/** El catálogo, en el orden de la tienda dentro de cada ranura. Lo de logro no se compra: se gana. */
export const CATALOGO: Pieza[] = [
  ["gorra", "cabeza", "comun"], ["banda", "cabeza", "comun"], ["visera", "cabeza", "comun"], ["gorro_fiesta", "cabeza", "comun"], ["cuernitos", "cabeza", "comun"],
  ["sombrero_copa", "cabeza", "raro"], ["audifonos", "cabeza", "raro"], ["aureola", "cabeza", "raro"], ["antena", "cabeza", "raro"],
  ["corona", "cabeza", "logro"], ["laureles", "cabeza", "logro"], ["estrella", "cabeza", "logro"],
  ["lentes", "cara", "comun"], ["antifaz", "cara", "comun"], ["bigote", "cara", "comun"], ["lentes_estrella", "cara", "raro"],
  ["mono", "cuello", "comun"], ["corbata", "cuello", "comun"], ["medalla", "cuello", "raro"], ["capa", "cuello", "epico"], ["corazon", "cuello", "logro"],
  ["balon", "mano", "comun"], ["ovoide", "mano", "comun"], ["banderin", "mano", "comun"], ["globo", "mano", "comun"], ["manopla", "mano", "raro"], ["megafono", "mano", "raro"],
  ["trofeo", "mano", "logro"], ["anillo", "mano", "logro"],
  ["marco", "marco", "raro"], ["marco_luces", "marco", "raro"], ["marco_dorado", "marco", "epico"], ["veterano", "marco", "logro"],
  ["confeti", "efecto", "raro"], ["efecto", "efecto", "epico"], ["fuegos", "efecto", "epico"], ["rayo", "efecto", "epico"], ["aura", "efecto", "epico"],
  ["llamas", "efecto", "logro"], ["chispas_doradas", "efecto", "logro"],
  ["serpentinas", "fondo", "comun"], ["estadio", "fondo", "epico"],
].map(([clave, ranura, rareza]) => ({ clave, ranura, rareza }) as Pieza);
export const PIEZA: Record<string, Pieza> = Object.fromEntries(CATALOGO.map((p) => [p.clave, p]));

/** De una lista de puestos, una por ranura: gana la última. Lo desconocido se ignora. */
export type Extras = Readonly<Record<string, PiezaExtra>>;
export function unaPorRanura(puestos: readonly string[], extras?: Extras): string[] {
  const por = new Map<Ranura, string>();
  for (const c of puestos) { const r = PIEZA[c]?.ranura ?? extras?.[c]?.ranura; if (r) por.set(r, c); }
  return [...por.values()];
}

// ── El dibujo ──────────────────────────────────────────────────────────────
const T = "#1B1030", ORO = "#FFC53D", ORO2 = "#B8860B", ROSA = "#EF3093", ROSA2 = "#C81F78", AZUL = "#1F86EA", HIELO = "#5CB0FF", VERDE = "#2E9E5B";
const estrella = (cx: number, cy: number, R: number, r = R * 0.45) => {
  let p = "";
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r : R; p += `${k ? "L" : "M"}${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`; }
  return `${p}z`;
};
const espejo = (s: string) => `<g transform="translate(120 0) scale(-1 1)">${s}</g>`;
const DEST: [number, number, number][] = [[14, 26, 5], [104, 34, 4], [100, 92, 5], [18, 88, 4], [60, 8, 4.5]];
const destello = (x: number, y: number, r: number) =>
  `M${x} ${y - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z`;

type Anclas = { t: number; f: number; i: number; d: number };
const DIBUJO: Record<string, (a: Anclas) => Capas> = {
  gorra: (a) => ({ del: `<path d="M40 ${a.t + 8}c0-14 9-20 20-20s20 6 20 20z" fill="${ROSA}"/><path d="M58 ${a.t + 8}h34c0-5-6-8-14-8z" fill="${ROSA2}"/><circle cx="60" cy="${a.t - 12}" r="2.4" fill="${ROSA2}"/>` }),
  corona: (a) => ({ del: `<path d="M44 ${a.t + 4}l-3-15 9 7 10-12 10 12 9-7-3 15z" fill="${ORO}" stroke="${ORO2}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="${a.t - 1}" r="2.2" fill="${ROSA}"/>` }),
  lentes: () => ({ del: `<g transform="translate(0 -2)"><rect x="38" y="56" width="20" height="13" rx="5" fill="${T}"/><rect x="62" y="56" width="20" height="13" rx="5" fill="${T}"/><path d="M58 61h4" stroke="${T}" stroke-width="2.5"/><path d="M42 59h5M66 59h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></g>` }),
  marco: () => ({ det: `<circle cx="60" cy="62" r="55" fill="none" stroke="url(#aro)" stroke-width="5"/>` }),
  efecto: () => ({ det: DEST.map(([x, y, r]) => `<path d="${destello(x, y, r)}" fill="${ROSA}"/>`).join("") }),

  banda: (a) => ({ del: `<path d="M37 ${a.t + 14}Q60 ${a.t + 4} 83 ${a.t + 14}" fill="none" stroke="${ROSA}" stroke-width="7.5" stroke-linecap="round"/><path d="M37 ${a.t + 14}Q60 ${a.t + 4} 83 ${a.t + 14}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>` }),
  visera: (a) => ({ del: `<path d="M38 ${a.t + 13}Q60 ${a.t + 3} 82 ${a.t + 13}" fill="none" stroke="${AZUL}" stroke-width="6" stroke-linecap="round"/><path d="M56 ${a.t + 12}h37c0-6-7-9-16-9z" fill="${HIELO}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>` }),
  medalla: () => ({ del: `<path d="M49 79l11 11 11-11" fill="none" stroke="${ROSA}" stroke-width="4" stroke-linejoin="round"/><circle cx="60" cy="94" r="6" fill="${ORO}" stroke="${ORO2}" stroke-width="1.5"/><path d="${estrella(60, 94, 3.2)}" fill="${ORO2}"/>` }),
  balon: (a) => { const x = a.d + 11, y = 84; return { del: `<circle cx="${x}" cy="${y}" r="8.5" fill="#fff" stroke="${T}" stroke-width="2"/><path d="${estrella(x, y, 4, 3.2)}" fill="${T}"/>` }; },
  ovoide: (a) => { const x = a.d + 11, y = 83; return { del: `<g transform="rotate(-32 ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="10.5" ry="6.5" fill="#9A5A32" stroke="${T}" stroke-width="2"/><path d="M${x - 4.5} ${y}h9M${x - 2.5} ${y - 2}v4M${x} ${y - 2}v4M${x + 2.5} ${y - 2}v4" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/></g>` }; },
  manopla: (a) => { const x = a.d + 9; return { del: `<path d="M${x - 7} 88v-13h4.5V58a2.5 2.5 0 0 1 5 0v17h4.5v13z" fill="${ROSA}" stroke="${T}" stroke-width="1.8" stroke-linejoin="round"/><path d="M${x - 1.2} 79.5l1.7-1.5v7" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` }; },
  megafono: (a) => { const x = a.i - 6; return { del: `<path d="M${x} 74l-15-8v20l15-8z" fill="${ORO}" stroke="${T}" stroke-width="1.8" stroke-linejoin="round"/><rect x="${x}" y="73" width="5.5" height="9" rx="1.5" fill="${T}"/>` }; },
  banderin: (a) => { const x = a.i - 9; return { del: `<path d="M${x} 86V44" stroke="${T}" stroke-width="2.6" stroke-linecap="round"/><path d="M${x} 45l19 6.5-19 6.5z" fill="${ROSA}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round" transform="translate(${2 * x} 0) scale(-1 1)"/>` }; },

  gorro_fiesta: (a) => ({ del: `<path d="M46 ${a.t + 8}L60 ${a.t - 22}L74 ${a.t + 8}z" fill="${ORO}" stroke="${T}" stroke-width="1.8" stroke-linejoin="round"/><path d="M52.5 ${a.t - 5}l10-6M49 ${a.t + 3}l18-11" stroke="${ROSA}" stroke-width="2.8"/><circle cx="60" cy="${a.t - 23}" r="4" fill="${ROSA}" stroke="${T}" stroke-width="1.2"/>` }),
  sombrero_copa: (a) => ({ del: `<rect x="46" y="${a.t - 17}" width="28" height="22" rx="2.5" fill="${T}"/><rect x="46" y="${a.t - 3}" width="28" height="5" fill="${ROSA}"/><rect x="39" y="${a.t + 3}" width="42" height="5.5" rx="2.7" fill="${T}"/>` }),
  audifonos: (a) => ({ del: `<path d="M${a.i + 2} 58C${a.i + 2} ${a.t - 13} ${a.d - 2} ${a.t - 13} ${a.d - 2} 58" fill="none" stroke="${T}" stroke-width="3.6" stroke-linecap="round"/><rect x="${a.i - 4}" y="52" width="10" height="17" rx="4.5" fill="${ROSA}" stroke="${T}" stroke-width="1.8"/><rect x="${a.d - 6}" y="52" width="10" height="17" rx="4.5" fill="${ROSA}" stroke="${T}" stroke-width="1.8"/>` }),
  aureola: (a) => ({ del: `<ellipse cx="60" cy="${a.t - 8}" rx="15" ry="4.8" fill="none" stroke="${ORO2}" stroke-width="5"/><ellipse cx="60" cy="${a.t - 8}" rx="15" ry="4.8" fill="none" stroke="${ORO}" stroke-width="3"/>` }),
  cuernitos: (a) => { const c = `<path d="M46 ${a.t + 10}c-6-3-8-10-5-16 2 5 6 8 11 9z" fill="#E5484D" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>`; return { del: c + espejo(c) }; },
  antena: (a) => ({ del: `<path d="M60 ${a.t + 3}v-13" stroke="${T}" stroke-width="2.8" stroke-linecap="round"/><circle cx="60" cy="${a.t - 14}" r="4.6" fill="${ROSA}" stroke="${T}" stroke-width="1.6"/>` }),
  antifaz: () => ({ del: `<path fill-rule="evenodd" d="M35 55q25-9 50 0q1 13-11 14q-9 0-14-5q-5 5-14 5q-12-1-11-14zM42.5 61a6.5 5.5 0 1 0 13 0a6.5 5.5 0 1 0-13 0zM64.5 61a6.5 5.5 0 1 0 13 0a6.5 5.5 0 1 0-13 0z" fill="#7C5CFF" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>` }),
  bigote: () => ({ del: `<path d="M60 67c-3-3.5-10-2.5-13 2 5 2.5 10 2 13-1 3 3 8 3.5 13 1-3-4.5-10-5.5-13-2z" fill="${T}"/>` }),
  lentes_estrella: () => ({ del: `<path d="M58 61h4" stroke="${T}" stroke-width="2.2"/><path d="${estrella(49, 61, 10.5, 5.6)}" fill="${ORO}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/><path d="${estrella(71, 61, 10.5, 5.6)}" fill="${ORO}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="49" cy="61.5" r="3.6" fill="${T}"/><circle cx="71" cy="61.5" r="3.6" fill="${T}"/>` }),
  mono: () => ({ del: `<path d="M60 86l-10-5.5v11zM60 86l10-5.5v11z" fill="${ROSA}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="86" r="2.8" fill="${ROSA2}" stroke="${T}" stroke-width="1"/>` }),
  corbata: () => ({ del: `<path d="M56.5 80h7l-1.8 4.5 4 11-5.7 5-5.7-5 4-11z" fill="${AZUL}" stroke="${T}" stroke-width="1.4" stroke-linejoin="round"/><path d="M57.5 90l5 3" stroke="#fff" stroke-width="1.6" opacity=".8"/>` }),
  globo: (a) => { const x = a.i - 9; return { del: `<path d="M${x} 78Q${x - 4} 62 ${x + 2} 49" fill="none" stroke="${T}" stroke-width="1.3"/><ellipse cx="${x + 2}" cy="37" rx="9.5" ry="11.5" fill="${ROSA}" stroke="${T}" stroke-width="1.8"/><path d="M${x - 2} 32q1-4 5-5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>` }; },
  confeti: () => ({ det: ([[12, 20, 20, ROSA], [26, 8, -30, AZUL], [100, 14, 40, ORO], [110, 44, -15, "#9BE15D"], [8, 56, 60, ORO], [104, 78, 25, ROSA], [14, 96, -40, HIELO], [92, 104, 10, "#7C5CFF"], [44, 6, 15, "#9BE15D"], [78, 6, -50, ROSA], [112, 100, 70, AZUL], [4, 78, 5, "#7C5CFF"]] as [number, number, number, string][]).map(([x, y, g, c]) => `<rect x="${x}" y="${y}" width="6.5" height="3.6" rx="1" fill="${c}" transform="rotate(${g} ${x + 3} ${y + 2})"/>`).join("") }),
  fuegos: () => ({ det: ([[18, 22, ROSA, 11], [102, 18, AZUL, 10], [104, 72, ORO2, 9]] as [number, number, string, number][]).map(([x, y, c, R]) => Array.from({ length: 8 }, (_, k) => { const g = (k * Math.PI) / 4; return `<path d="M${(x + Math.cos(g) * R * 0.35).toFixed(1)} ${(y + Math.sin(g) * R * 0.35).toFixed(1)}L${(x + Math.cos(g) * R).toFixed(1)} ${(y + Math.sin(g) * R).toFixed(1)}" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`; }).join("")).join("") }),
  marco_luces: () => ({ det: `<circle cx="60" cy="62" r="55" fill="none" stroke="${T}" stroke-width="1.5" opacity=".3"/>` + Array.from({ length: 18 }, (_, k) => { const g = (k * Math.PI) / 9; return `<circle cx="${(60 + Math.cos(g) * 55).toFixed(1)}" cy="${(62 + Math.sin(g) * 55).toFixed(1)}" r="3.4" fill="${[ORO, ROSA, HIELO][k % 3]}" stroke="${T}" stroke-width=".9"/>`; }).join("") }),
  serpentinas: () => ({ fon: `<path d="M4 26c9-8 13 8 22 0s13 8 20 0" fill="none" stroke="${ROSA}" stroke-width="3.2" stroke-linecap="round"/><path d="M76 16c8-7 12 7 20 0s12 7 19 0" fill="none" stroke="${AZUL}" stroke-width="3.2" stroke-linecap="round"/><path d="M2 84c8-7 11 7 19 0M98 98c7-6 10 6 18 0" fill="none" stroke="${ORO}" stroke-width="3.2" stroke-linecap="round"/>` }),

  laureles: (a) => { const h = (cx: number, cy: number, g: number) => `<ellipse cx="${cx}" cy="${cy}" rx="5.2" ry="2.5" fill="${VERDE}" stroke="#1F7A43" stroke-width=".9" transform="rotate(${g} ${cx} ${cy})"/>`; const l = h(35, a.t + 24, -75) + h(37, a.t + 15, -58) + h(42, a.t + 7, -40) + h(49, a.t + 1, -22) + h(56, a.t - 2, -8); return { del: l + espejo(l) }; },
  capa: () => ({ det: `<path d="M42 72C24 82 18 102 12 111h96c-6-9-12-29-30-39z" fill="#E5484D" stroke="${T}" stroke-width="2" stroke-linejoin="round"/><path d="M30 108q6-14 14-22M90 108q-6-14-14-22" fill="none" stroke="#B42318" stroke-width="1.6" stroke-linecap="round"/>` }),
  trofeo: (a) => { const x = a.d + 10, y = 80; return { del: `<path d="M${x - 7} ${y - 15}q-6 0-5 5 1 4 6 4M${x + 7} ${y - 15}q6 0 5 5-1 4-6 4" fill="none" stroke="${ORO2}" stroke-width="1.8"/><path d="M${x - 7.5} ${y - 18}h15v6a7.5 7.5 0 0 1-15 0z" fill="${ORO}" stroke="${ORO2}" stroke-width="1.5" stroke-linejoin="round"/><rect x="${x - 1.5}" y="${y - 5}" width="3" height="5" fill="${ORO2}"/><rect x="${x - 6.5}" y="${y}" width="13" height="4" rx="1.5" fill="${ORO}" stroke="${ORO2}" stroke-width="1.2"/>` }; },
  anillo: (a) => { const x = a.i - 9, y = 81; return { del: `<circle cx="${x}" cy="${y}" r="5.5" fill="none" stroke="${ORO2}" stroke-width="4.4"/><circle cx="${x}" cy="${y}" r="5.5" fill="none" stroke="${ORO}" stroke-width="2.8"/><path d="M${x} ${y - 11}l4 4-4 4-4-4z" fill="${ROSA}" stroke="${T}" stroke-width="1"/>` }; },
  llamas: () => { const f = `<path d="M15 104c-8-13 3-20 1-33 9 6 13 16 10 25 4-3 6-8 5-13 7 8 6 17 0 21z" fill="#FF8A4C" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/><path d="M18 102c-4-7 1-11 1-17 5 4 6 10 5 14 2-1 3-3 3-5 3 4 2 7 0 8z" fill="${ORO}"/>`; return { det: f + espejo(f) }; },
  rayo: () => { const r = `<path d="M17 20l-9 17h7.5l-4 15 14-20h-7.5l5-12z" fill="${ORO}" stroke="${T}" stroke-width="1.5" stroke-linejoin="round"/>`; return { det: r + espejo(r) }; },
  aura: () => ({ det: `<circle cx="60" cy="62" r="58" fill="url(#aura)"/>` }),
  chispas_doradas: () => ({ det: ([[10, 18, 1], [98, 22, 0.85], [100, 84, 1], [8, 80, 0.85], [54, 0, 0.8]] as [number, number, number][]).map(([x, y, s]) => `<path d="M9 1L3 9h4l-1 6 6-8H8l1-6z" fill="${ORO}" stroke="${ORO2}" stroke-width=".9" stroke-linejoin="round" transform="translate(${x} ${y}) scale(${s})"/>`).join("") }),
  marco_dorado: () => ({ det: `<circle cx="60" cy="62" r="55" fill="none" stroke="${ORO2}" stroke-width="7"/><circle cx="60" cy="62" r="55" fill="none" stroke="${ORO}" stroke-width="4.6"/><circle cx="60" cy="62" r="49.5" fill="none" stroke="${ORO2}" stroke-width="1.2"/>` }),
  veterano: () => ({ det: `<circle cx="60" cy="62" r="55" fill="none" stroke="#9AA0B4" stroke-width="6.5"/><circle cx="60" cy="62" r="55" fill="none" stroke="#E4E7EF" stroke-width="4.2"/>` + Array.from({ length: 12 }, (_, k) => { const g = (k * Math.PI) / 6; return `<path d="M${(60 + Math.cos(g) * 52.5).toFixed(1)} ${(62 + Math.sin(g) * 52.5).toFixed(1)}L${(60 + Math.cos(g) * 57.5).toFixed(1)} ${(62 + Math.sin(g) * 57.5).toFixed(1)}" stroke="${T}" stroke-width="1.6"/>`; }).join("") }),
  estrella: (a) => ({ del: `<path d="${estrella(60, a.t - 8, 11)}" fill="${ORO}" stroke="${ORO2}" stroke-width="1.6" stroke-linejoin="round"/>` }),
  corazon: () => ({ del: `<path d="M73 91c-7-4.5-9-9-6-12 2.2-2 5-.6 6 1.6 1-2.2 3.8-3.6 6-1.6 3 3 1 7.5-6 12z" fill="#E5484D" stroke="${T}" stroke-width="1.4" stroke-linejoin="round"/>` }),
  estadio: () => { const l = `<path d="M10 8L44 70H-14z" fill="${ORO}" opacity=".28"/><rect x="2" y="2" width="16" height="8" rx="2" fill="${T}"/><circle cx="6.5" cy="6" r="1.8" fill="${ORO}"/><circle cx="13.5" cy="6" r="1.8" fill="${ORO}"/>`; return { fon: l + espejo(l) }; },
};

const DEFS = `<defs><linearGradient id="aro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5CB0FF"/><stop offset="1" stop-color="#EF3093"/></linearGradient>`
  + `<radialGradient id="aura"><stop offset=".45" stop-color="#EF3093" stop-opacity=".5"/><stop offset=".8" stop-color="#5CB0FF" stop-opacity=".28"/><stop offset="1" stop-color="#5CB0FF" stop-opacity="0"/></radialGradient></defs>`;

/**
 * Las dos capas de accesorios, listas para pintar encima y debajo del cuerpo.
 * `chico`: el Blobatar de las listas, recortado al cuerpo; lo que va alrededor
 * (fondo, marcos, efectos) y lo que se lleva en la mano se acerca al cuerpo para
 * que quepa en el recorte. Una capa vacía es "".
 */
export function capasDeAccesorios(f: Silueta, puestos: readonly string[], chico = false, extras?: Extras): { detras: string; delante: string } {
  const a: Anclas = { t: f.tope, f: f.fondo, i: f.izq, d: f.der };
  let fon = "", det = "", del = "", mano = "";
  for (const c of unaPorRanura(puestos, extras)) {
    const r = DIBUJO[c]?.(a) ?? dibujoExtra(extras?.[c], a);
    if (!r) continue;
    fon += r.fon ?? ""; det += r.det ?? "";
    if ((PIEZA[c]?.ranura ?? extras?.[c]?.ranura) === "mano") mano += r.del ?? ""; else del += r.del ?? "";
  }
  const cerca = (s: string) => (chico && s ? `<g transform="translate(60 56) scale(0.8) translate(-60 -62)">${s}</g>` : s);
  const envolver = (s: string, defs = false) => (s ? `<svg viewBox="${chico ? CAJA_CHICA : CAJA_ENTERA}" xmlns="http://www.w3.org/2000/svg">${defs ? DEFS : ""}${s}</svg>` : "");
  return { detras: envolver(cerca(fon) + cerca(det), true), delante: envolver(del + cerca(mano)) };
}

/** El lienzo del Blobatar de cuerpo entero y el recorte del de las listas. */
export const CAJA_ENTERA = "0 0 120 120";
export const CAJA_CHICA = "10 2 100 100";
export const tieneDibujo = (clave: string, extras?: Extras) => clave in DIBUJO || dibujoExtra(extras?.[clave], { t: 29, f: 92, i: 26, d: 94 }) !== null;

/** Lo que pinta una pieza del panel (078): el dibujo de su base con otros colores, o su SVG saneado y anclado. */
function dibujoExtra(p: PiezaExtra | undefined, a: Anclas): Capas | null {
  if (!p) return null;
  if (p.base && DIBUJO[p.base] && !PIEZA[p.clave]) {
    const r = DIBUJO[p.base]!(a);
    return { fon: r.fon && recolorear(r.fon, p.colores), det: r.det && recolorear(r.det, p.colores), del: r.del && recolorear(r.del, p.colores) };
  }
  if (p.dibujo?.svg) {
    const limpio = resanear(p.dibujo.svg, `pz-${p.clave}-`);
    if (!limpio) return null;
    const capa = p.dibujo.capa ?? CAPA_POR_RANURA[p.ranura];
    return { [capa]: anclar(limpio, p.dibujo.ancla ?? "fijo", a) };
  }
  return null;
}

/** Los colores que un recolor puede cambiar en una pieza del código (los de su dibujo, no los degradados compartidos). */
export function coloresRecoloreables(clave: string): string[] {
  const r = DIBUJO[clave]?.({ t: 29, f: 92, i: 26, d: 94 });
  return r ? coloresDe(`${r.fon ?? ""}${r.det ?? ""}${r.del ?? ""}`).slice(0, 8) : [];
}
