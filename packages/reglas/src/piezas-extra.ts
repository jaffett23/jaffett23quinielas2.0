/**
 * Las piezas del Blobatar que nacen en el panel, no en el código. Puro.
 *
 * Decidido el 18 de diciembre de 2026 (artefacto 69, D6; docs/etapa-6/decisiones.md §13):
 * una pieza nueva nace de dos maneras, y las dos viven en la base (`articulos`, 078):
 *
 *   · Recolor: el dibujo de una pieza del código (`base`) con otros colores (`colores`,
 *     un mapa «#RRGGBB de antes» → «#RRGGBB de ahora»).
 *   · Dibujo propio: un SVG subido desde el panel, dibujado sobre el lienzo de 120×120
 *     del Blobatar, con su capa (delante, detrás o fondo) y su ancla (se mueve con la
 *     cabeza, con una mano o se queda fija).
 *
 * El SVG subido es contenido de fuera: `sanearSvg` lo reduce a formas y degradados, con
 * una lista cerrada de elementos y atributos, sin scripts, sin enlaces, sin imágenes y
 * sin estilos. Se sanea al subirlo (el panel) y otra vez al dibujarlo (la app y el
 * panel), así que un dibujo que llegara a la base por otro camino tampoco pinta nada
 * fuera de la lista.
 */

export type Capa = "del" | "det" | "fon";
export type Ancla = "cabeza" | "mano_der" | "mano_izq" | "fijo";
export type DibujoPropio = { svg: string; capa: Capa; ancla: Ancla };
/** Lo que la app necesita para dibujar una pieza que no está en el código. */
export type PiezaExtra = {
  clave: string;
  ranura: "cabeza" | "cara" | "cuello" | "mano" | "marco" | "efecto" | "fondo";
  base?: string | null;
  colores?: Record<string, string> | null;
  dibujo?: DibujoPropio | null;
};

export const SVG_MAXIMO = 8192;          // lo guardado, ya saneado
export const SVG_SUBIDA_MAXIMA = 65536;  // el archivo como llega
const ELEMENTOS_MAXIMOS = 300;

/** Dónde está cada ancla en el Blobatar de referencia (la mediana de 5,000 siluetas). */
export const ANCLA_REFERENCIA = { tope: 29, der: 94, izq: 26 } as const;
export const CAPA_POR_RANURA: Record<PiezaExtra["ranura"], Capa> = { cabeza: "del", cara: "del", cuello: "del", mano: "del", marco: "det", efecto: "det", fondo: "fon" };
export const ANCLA_POR_RANURA: Record<PiezaExtra["ranura"], Ancla> = { cabeza: "cabeza", cara: "fijo", cuello: "fijo", mano: "mano_der", marco: "fijo", efecto: "fijo", fondo: "fijo" };

// ── El saneador ─────────────────────────────────────────────────────────────
const FORMAS = new Set(["g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon"]);
const DEFINICIONES = new Set(["defs", "linearGradient", "radialGradient", "stop"]);
const PERMITIDOS = new Set([...FORMAS, ...DEFINICIONES]);

const NUMERO = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?(px|%)?$/i;
const COLOR = /^(none|transparent|currentColor|#[0-9a-f]{3}|#[0-9a-f]{6}|[a-z]{3,20}|rgba?\(\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*,\s*\d{1,3}%?\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/i;
const RUTA = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]*$/;
const PUNTOS = /^[0-9eE.,\s+-]*$/;
const TRANSFORMA = /^(\s*(matrix|translate|scale|rotate|skewX|skewY)\s*\(\s*[-0-9eE.,\s]*\)\s*,?)*\s*$/;
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,40}$/;
/** La capa de guía de la plantilla: se dibuja para orientarse y nunca entra en la pieza. */
const REFERENCIA_PLANTILLA = /\sid\s*=\s*["']?referencia["'\s/>]|\sid\s*=\s*["']?referencia$/;
const REFERENCIA = /^url\(\s*#([A-Za-z][A-Za-z0-9_-]{0,60})\s*\)$/;

type Regla = "numero" | "color" | "pintura" | "ruta" | "puntos" | "transforma" | "palabra" | "id";
const ATRIBUTOS: Record<string, Regla> = {
  d: "ruta", points: "puntos", transform: "transforma", gradientTransform: "transforma",
  cx: "numero", cy: "numero", r: "numero", rx: "numero", ry: "numero", x: "numero", y: "numero", x1: "numero", y1: "numero", x2: "numero", y2: "numero",
  width: "numero", height: "numero", fx: "numero", fy: "numero", offset: "numero",
  "stroke-width": "numero", "stroke-miterlimit": "numero", opacity: "numero", "fill-opacity": "numero", "stroke-opacity": "numero", "stop-opacity": "numero",
  fill: "pintura", stroke: "pintura", "stop-color": "color",
  "stroke-linecap": "palabra", "stroke-linejoin": "palabra", "fill-rule": "palabra", "clip-rule": "palabra", gradientUnits: "palabra", spreadMethod: "palabra",
  "stroke-dasharray": "puntos", id: "id",
};
const PALABRAS = new Set(["butt", "round", "square", "miter", "bevel", "arcs", "miter-clip", "nonzero", "evenodd", "userSpaceOnUse", "objectBoundingBox", "pad", "reflect", "repeat"]);

const decodificar = (v: string) => v.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&");
const escapar = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function valorLimpio(nombre: string, regla: Regla, crudo: string, prefijo: string): string | null {
  void nombre;
  const v = decodificar(crudo).trim();
  if (v.length === 0 || v.length > 4000) return null;
  switch (regla) {
    case "numero": return NUMERO.test(v) ? v : null;
    case "color": return COLOR.test(v) ? v : null;
    case "pintura": {
      const ref = REFERENCIA.exec(v);
      if (ref) return `url(#${ref[1]!.startsWith(prefijo) ? ref[1] : prefijo + ref[1]})`;
      return COLOR.test(v) ? v : null;
    }
    case "ruta": return RUTA.test(v) ? v : null;
    case "puntos": return PUNTOS.test(v) ? v : null;
    case "transforma": return TRANSFORMA.test(v) ? v : null;
    case "palabra": return PALABRAS.has(v) ? v : null;
    case "id": return ID.test(v) ? (v.startsWith(prefijo) ? v : prefijo + v) : null;
  }
}

/** Los atributos de una etiqueta, con `style` deshecho en atributos sueltos (lo que la lista permite). */
function atributos(texto: string): [string, string][] {
  const fuera: [string, string][] = [];
  const re = /([^\s=/>]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const nombre = m[1]!, valor = m[3] ?? m[4] ?? m[5] ?? "";
    if (nombre === "style") {
      for (const par of decodificar(valor).split(";")) {
        const i = par.indexOf(":");
        if (i > 0) fuera.push([par.slice(0, i).trim(), par.slice(i + 1).trim()]);
      }
    } else fuera.push([nombre, valor]);
  }
  return fuera;
}

/** El viewBox del archivo, para llevarlo al lienzo de 120×120 del Blobatar. */
function marcoDe(atrs: [string, string][]): [number, number, number, number] {
  const get = (n: string) => atrs.find(([k]) => k === n)?.[1];
  const vb = get("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (vb && vb.length === 4 && vb.every(Number.isFinite) && vb[2]! > 0 && vb[3]! > 0) return vb as [number, number, number, number];
  const w = parseFloat(get("width") ?? ""), h = parseFloat(get("height") ?? "");
  if (w > 0 && h > 0) return [0, 0, w, h];
  return [0, 0, 120, 120];
}

export type Saneado = { ok: true; svg: string; elementos: number } | { ok: false; error: "vacio" | "no_es_svg" | "muy_grande" | "demasiadas_formas" };

/**
 * Deja solo formas y degradados. Lo que no está en la lista se tira entero (con todo lo
 * que lleve dentro): scripts, imágenes, textos, enlaces, `foreignObject`, filtros, estilos.
 * Devuelve el contenido sin la etiqueta `<svg>`, ya llevado al lienzo de 120×120, con los
 * ids prefijados para no chocar con los de otras piezas. Idempotente: sanear lo saneado
 * (envuelto en `<svg viewBox="0 0 120 120">`) da lo mismo.
 */
export function sanearSvg(texto: string, prefijo = "pz-"): Saneado {
  if (texto.length > SVG_SUBIDA_MAXIMA) return { ok: false, error: "muy_grande" };
  const limpio = texto.replace(/<!--[\s\S]*?-->/g, "").replace(/<\?[\s\S]*?\?>/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "").replace(/<!DOCTYPE[\s\S]*?>/gi, "");
  const re = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let m: RegExpExecArray | null, raiz = false, saltando = 0, elementos = 0, salida = "", transformacion = "";
  const pila: string[] = [];
  while ((m = re.exec(limpio))) {
    const [, cierra, nombreCrudo, resto, solo] = m;
    const nombre = nombreCrudo!.includes(":") ? "" : nombreCrudo!;  // sodipodi:*, inkscape:*… fuera
    if (!raiz) {
      if (nombre !== "svg" || cierra) continue;
      raiz = true;
      const [x, y, w, h] = marcoDe(atributos(resto ?? ""));
      const k = Math.min(120 / w, 120 / h);
      if (!(x === 0 && y === 0 && w === 120 && h === 120)) transformacion = `translate(${+(((120 - w * k) / 2) - x * k).toFixed(3)} ${+(((120 - h * k) / 2) - y * k).toFixed(3)}) scale(${+k.toFixed(5)})`;
      if (solo) break;
      continue;
    }
    if (nombre === "svg" && cierra) { if (saltando === 0) break; saltando--; continue; }
    if (saltando > 0) {
      if (cierra) saltando--; else if (!solo) saltando++;
      continue;
    }
    // Lo que no está en la lista, y la capa «referencia» de la plantilla (el Blobatar de guía), se tira.
    if (!PERMITIDOS.has(nombre) || (!cierra && REFERENCIA_PLANTILLA.test(resto ?? ""))) { if (!cierra && !solo) saltando = 1; continue; }
    if (cierra) {
      if (pila.includes(nombre)) while (pila.length) { const n = pila.pop()!; salida += `</${n}>`; if (n === nombre) break; }
      continue;
    }
    if (++elementos > ELEMENTOS_MAXIMOS) return { ok: false, error: "demasiadas_formas" };
    const vistos = new Set<string>();
    let a = "";
    for (const [k, v] of atributos(resto ?? "")) {
      const regla = ATRIBUTOS[k];
      if (!regla || vistos.has(k)) continue;
      const bueno = valorLimpio(k, regla, v, prefijo);
      if (bueno === null) continue;
      vistos.add(k);
      a += ` ${k}="${escapar(bueno)}"`;
    }
    salida += `<${nombre}${a}${solo ? "/" : ""}>`;
    if (!solo) pila.push(nombre);
  }
  if (!raiz) return { ok: false, error: "no_es_svg" };
  while (pila.length) salida += `</${pila.pop()}>`;  // lo que el archivo dejó abierto
  if (!/<(path|circle|ellipse|rect|line|polyline|polygon)\b/.test(salida)) return { ok: false, error: "vacio" };
  const svg = transformacion ? `<g transform="${transformacion}">${salida}</g>` : salida;
  if (svg.length > SVG_MAXIMO) return { ok: false, error: "muy_grande" };
  return { ok: true, svg, elementos };
}

/** Vuelve a pasar por el saneador lo que ya está guardado (lienzo de 120×120). */
export const resanear = (svg: string, prefijo: string): string | null => {
  const r = sanearSvg(`<svg viewBox="0 0 120 120">${svg}</svg>`, prefijo);
  return r.ok ? r.svg : null;
};

// ── Recolor ─────────────────────────────────────────────────────────────────
const HEX6 = /^#[0-9A-F]{6}$/;
/** Los colores #RRGGBB de un dibujo, en mayúsculas y sin repetir, en el orden en que aparecen. */
export function coloresDe(svg: string): string[] {
  return [...new Set([...svg.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toUpperCase()))];
}
/** Un mapa de recolor es válido si son de 1 a 8 pares #RRGGBB → #RRGGBB. */
export function mapaValido(mapa: unknown): mapa is Record<string, string> {
  if (!mapa || typeof mapa !== "object" || Array.isArray(mapa)) return false;
  const pares = Object.entries(mapa as Record<string, unknown>);
  return pares.length >= 1 && pares.length <= 8 && pares.every(([k, v]) => HEX6.test(k.toUpperCase()) && typeof v === "string" && HEX6.test(v.toUpperCase()));
}
export function recolorear(svg: string, mapa: Record<string, string> | null | undefined): string {
  if (!mapa) return svg;
  const m = new Map(Object.entries(mapa).map(([k, v]) => [k.toUpperCase(), v.toUpperCase()]));
  return svg.replace(/#[0-9a-fA-F]{6}\b/g, (c) => m.get(c.toUpperCase()) ?? c);
}

// ── El ancla ────────────────────────────────────────────────────────────────
/** Mueve el dibujo con la silueta: la cabeza sube y baja con el tope, las manos siguen al brazo. */
export function anclar(svg: string, ancla: Ancla, s: { t: number; i: number; d: number }): string {
  const dx = ancla === "mano_der" ? s.d - ANCLA_REFERENCIA.der : ancla === "mano_izq" ? s.i - ANCLA_REFERENCIA.izq : 0;
  const dy = ancla === "cabeza" ? s.t - ANCLA_REFERENCIA.tope : 0;
  return dx || dy ? `<g transform="translate(${+dx.toFixed(2)} ${+dy.toFixed(2)})">${svg}</g>` : svg;
}

/** La clave de una pieza nueva, a partir de su nombre: minúsculas, sin acentos, con guion bajo. */
export function claveDesde(nombre: string): string {
  return nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);
}
export const CLAVE_PIEZA = /^[a-z][a-z0-9_]{2,29}$/;
