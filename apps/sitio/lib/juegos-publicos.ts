/**
 * Las páginas públicas por juego y liga: la quiniela (las seis de la v1), Último en pie y
 * Fantasy (las diez del artefacto 66, elegidas el 14 de diciembre de 2026). Qué dirección es qué
 * juego y qué liga, qué pestañas tiene cada liga, y los títulos (60) y descripciones (160) de
 * las dos nuevas. Puro: sin red ni base (juegos-publicos.test.ts).
 *
 * Las direcciones siguen el molde de la quiniela: el juego y la liga, con guiones
 * (/ultimo-en-pie-premier-league, /fantasy-liga-mx). En los títulos, el Fantasy se nombra
 * «Fantasy de la Premier League» y no «Fantasy Premier League», que es el nombre del juego
 * oficial de esa liga: el nuestro no se hace pasar por él.
 */
import { JUEGOS_TEXTOS as T } from "./juegos-textos.ts";
import { LIGAS_PUBLICAS, type Jornada, type LigaPublica, nombreDeJornada } from "./ligas-publicas.ts";

export type Juego = "quiniela" | "ultimo-en-pie" | "fantasy";

/** Qué ligas tienen cada juego. La Champions no tiene Último en pie y la NFL no tiene Fantasy. */
const LIGAS_DE: Record<Juego, readonly string[]> = {
  quiniela: LIGAS_PUBLICAS.map((l) => l.clave),
  "ultimo-en-pie": ["nfl", "liga-mx", "laliga", "premier", "serie-a"],
  fantasy: ["liga-mx", "laliga", "premier", "serie-a", "champions"],
};
export const ORDEN_JUEGOS: readonly Juego[] = ["quiniela", "ultimo-en-pie", "fantasy"];

export type PaginaJuego = { juego: Juego; ruta: string; liga: LigaPublica };

/** La liga en la dirección, sin el juego: «premier-league», «liga-mx». */
const colaDe = (l: LigaPublica) => l.ruta.replace(/^quiniela-/, "");
const rutaDe = (juego: Juego, l: LigaPublica) => (juego === "quiniela" ? l.ruta : `${juego}-${colaDe(l)}`);

/** Las dieciséis páginas, en el orden del catálogo y, dentro de cada liga, quiniela → Último en pie → Fantasy. */
export const PAGINAS_JUEGO: readonly PaginaJuego[] = LIGAS_PUBLICAS.flatMap((liga) =>
  ORDEN_JUEGOS.filter((j) => LIGAS_DE[j].includes(liga.clave)).map((juego) => ({ juego, ruta: rutaDe(juego, liga), liga })));

export const paginaDeRuta = (ruta: string): PaginaJuego | null => PAGINAS_JUEGO.find((p) => p.ruta === ruta) ?? null;

/** Las pestañas de una liga: solo los juegos que tiene. */
export const pestanasDe = (clave: string): PaginaJuego[] => PAGINAS_JUEGO.filter((p) => p.liga.clave === clave);

/** Las demás ligas del mismo juego, para «Las otras ligas». */
export const otrasDelJuego = (juego: Juego): PaginaJuego[] => PAGINAS_JUEGO.filter((p) => p.juego === juego);

export const TITULO_MAX = 60;
export const DESCRIPCION_MAX = 160;

/** «Jornada 16» o «Semana 15» si es una de esas; si no, nada (una ronda con nombre no entra al título). */
function numeroDeJornada(j: Jornada): string | null {
  const n = nombreDeJornada(j);
  return n && /^(Semana|Jornada) \d{1,2}$/.test(n) ? n : null;
}

/** El título más completo que quepa en 60 con la marca. */
export function tituloDeJuego(p: PaginaJuego, j: Jornada): string {
  if (p.juego === "quiniela") throw new Error("La quiniela usa tituloDeLiga (ligas-publicas.ts).");
  const n = numeroDeJornada(j);
  const nombre = p.juego === "ultimo-en-pie" ? T.meta.uep(p.liga.nombre) : T.meta.fantasy(p.liga.conArticulo);
  const formas = [n ? T.meta.gratis(`${nombre} ${n}`) : null, T.meta.gratis(nombre), T.meta.solo(nombre)].filter((x): x is string => !!x);
  return formas.find((f) => f.length <= TITULO_MAX) ?? formas[formas.length - 1]!;
}

/** La descripción: «survivor» va aquí (D2), no en la dirección. Si la larga no cabe, la corta. */
export function descripcionDeJuego(p: PaginaJuego): string {
  const formas = p.juego === "ultimo-en-pie"
    ? [T.meta.uepDescripcion(p.liga.conArticulo), T.meta.uepCorta(p.liga.conArticulo)]
    : [T.meta.fantasyDescripcion(p.liga.conArticulo), T.meta.fantasyCorta(p.liga.conArticulo)];
  return formas.find((f) => f.length <= DESCRIPCION_MAX) ?? formas[formas.length - 1]!;
}
