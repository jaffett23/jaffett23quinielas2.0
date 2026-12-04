/**
 * Las páginas públicas de cada liga: qué ruta es qué liga, cómo se nombra la jornada, el título
 * que cabe en 60 y la descripción que cabe en 160. Puro: sin red ni base (liga-publica.test.ts).
 * Las direcciones son las de la v1 (/quiniela-nfl, /quiniela-liga-mx…): ya están en Google y hay
 * enlaces circulando. La dirección es la búsqueda, escrita con guiones.
 */
import { LIGA as T } from "./liga-textos.ts";

export type LigaPublica = {
  /** La dirección, sin barra: `quiniela-nfl`. */
  ruta: string;
  /** `ligas.clave` en la base. */
  clave: string;
  /** Como se escribe sola: «NFL», «LaLiga». */
  nombre: string;
  /** Con su artículo, para las frases: «la NFL», pero «LaLiga» sin él. */
  conArticulo: string;
  /** Cómo busca la gente su eliminatoria, si tiene nombre propio: «Liguilla». */
  eliminatoria?: string;
};

/** El orden es el del catálogo de la app (`ligas.orden`). */
export const LIGAS_PUBLICAS: readonly LigaPublica[] = [
  { ruta: "quiniela-nfl", clave: "nfl", nombre: "NFL", conArticulo: "la NFL" },
  { ruta: "quiniela-liga-mx", clave: "liga-mx", nombre: "Liga MX", conArticulo: "la Liga MX", eliminatoria: "Liguilla" },
  { ruta: "quiniela-laliga", clave: "laliga", nombre: "LaLiga", conArticulo: "LaLiga" },
  { ruta: "quiniela-premier-league", clave: "premier", nombre: "Premier League", conArticulo: "la Premier League" },
  { ruta: "quiniela-serie-a", clave: "serie-a", nombre: "Serie A", conArticulo: "la Serie A" },
  { ruta: "quiniela-champions-league", clave: "champions", nombre: "Champions League", conArticulo: "la Champions League" },
];

export const ligaDeRuta = (ruta: string): LigaPublica | null => LIGAS_PUBLICAS.find((l) => l.ruta === ruta) ?? null;

export type Jornada = { numero: number; nombre: string; tipo: string } | null;

/** Las rondas que el proveedor manda en inglés, como las dice la gente. */
const RONDAS: Record<string, string> = {
  "play-in": "Play-in", "quarter-finals": "Cuartos de final", "semi-finals": "Semifinales", final: "Final",
  "round of 16": "Octavos de final", "round of 32": "Dieciseisavos", "wild card": "Comodines",
};

/**
 * El nombre de la jornada como se lee: «Semana 13», «Jornada 15», «Semifinales». El proveedor
 * manda las rondas como «Apertura - Semi-finals»: se toma lo que va tras el guion y se traduce;
 * lo que no se reconoce se deja tal cual, que es mejor que inventarlo.
 */
export function nombreDeJornada(j: Jornada): string | null {
  const crudo = (j?.nombre ?? "").trim();
  if (!crudo) return null;
  const cola = crudo.includes(" - ") ? crudo.slice(crudo.lastIndexOf(" - ") + 3).trim() : crudo;
  return RONDAS[cola.toLowerCase()] ?? cola;
}

/** Lo que se nombra en el título: la Liguilla por su nombre, y si no, «Semana N» o «Jornada N». */
function paraTitulo(liga: LigaPublica, j: Jornada): string {
  if (j?.tipo === "eliminatoria" && liga.eliminatoria) return `${liga.eliminatoria} ${liga.nombre}`;
  const n = nombreDeJornada(j);
  return n && /^(Semana|Jornada) \d{1,2}$/.test(n) ? `${liga.nombre} ${n}` : liga.nombre;
}

export const TITULO_MAX = 60;
export const DESCRIPCION_MAX = 160;

/** El título más completo que quepa en 60 caracteres con la marca. */
export function tituloDeLiga(liga: LigaPublica, j: Jornada): string {
  const formas = [T.meta.gratis(paraTitulo(liga, j)), T.meta.solo(paraTitulo(liga, j)), T.meta.gratis(liga.nombre), T.meta.solo(liga.nombre)];
  return formas.find((f) => f.length <= TITULO_MAX) ?? formas[formas.length - 1]!;
}

/** La descripción, con el número de partidos si se sabe. Si no cabe en 160, va la corta. */
export function descripcionDeLiga(liga: LigaPublica, j: Jornada, partidos: number): string {
  const n = nombreDeJornada(j);
  const larga = partidos > 0 && n ? T.meta.descripcionCon(liga.conArticulo, partidos, n) : "";
  return larga && larga.length <= DESCRIPCION_MAX ? larga : T.meta.descripcion(liga.conArticulo);
}

/** Un marcador escrito a mano: solo dígitos, de 0 al tope de la liga. Lo demás es «vacío». */
export function marcadorValido(texto: string, tope: number): number | null {
  if (!/^\d{1,3}$/.test(texto.trim())) return null;
  const n = Number(texto);
  return n <= tope ? n : null;
}

export type Estado = "abierto" | "vivo" | "final" | "pospuesto" | "cerrado";

/** En qué está un partido para quien mira la página. «cerrado»: ya empezó y el proveedor aún no lo dice. */
export function estadoDe(estatus: string, iniciaEn: string, ahora: number): Estado {
  if (estatus === "final") return "final";
  if (estatus === "en_curso") return "vivo";
  if (estatus === "pospuesto") return "pospuesto";
  return Date.parse(iniciaEn) > ahora ? "abierto" : "cerrado";
}
