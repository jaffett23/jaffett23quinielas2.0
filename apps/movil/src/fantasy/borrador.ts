/**
 * La plantilla mientras se arma: once lugares en la cancha y tres en la banca. Un lugar vacío
 * guarda su posición para saber qué ofrecer; uno lleno toma la del jugador. Nada de esto se
 * guarda: Postgres valida al final (fantasy_guardar).
 */
import { cuentaPorPosicion, formacionValida, type JugadorPlantilla, type Plantilla, type Posicion } from "@jaffett23/reglas";
import type { MiFantasy } from "./datos";

export type Lado = "titulares" | "banca";
export type Hueco = { pos: Posicion; id: number | null };
export type Borrador = { titulares: Hueco[]; banca: Hueco[]; capitan: number | null; vice: number | null };
export type Lugar = { lado: Lado; i: number };

/** La primera plantilla arranca en 4-4-2 con un portero, un defensa y un medio en la banca. */
export function vacio(): Borrador {
  const h = (pos: Posicion): Hueco => ({ pos, id: null });
  return {
    titulares: [h("POR"), h("DEF"), h("DEF"), h("DEF"), h("DEF"), h("MED"), h("MED"), h("MED"), h("MED"), h("DEL"), h("DEL")],
    banca: [h("POR"), h("DEF"), h("MED")],
    capitan: null, vice: null,
  };
}

export function desdeGuardada(p: NonNullable<MiFantasy["plantilla"]>, jugadores: Map<number, JugadorPlantilla>): Borrador {
  const h = (id: number): Hueco => ({ pos: jugadores.get(id)?.posicion ?? "MED", id });
  return { titulares: p.titulares.map(h), banca: p.banca.map(h), capitan: p.capitan, vice: p.vice };
}

export const ids = (b: Borrador) => [...b.titulares, ...b.banca].map((h) => h.id).filter((x): x is number => x != null);
export const completo = (b: Borrador) => b.titulares.every((h) => h.id != null) && b.banca.every((h) => h.id != null);

export function aPlantilla(b: Borrador): Plantilla | null {
  if (!completo(b) || b.capitan == null || b.vice == null) return null;
  return { titulares: b.titulares.map((h) => h.id!), banca: b.banca.map((h) => h.id!), capitan: b.capitan, vice: b.vice };
}

export const mismo = (a: Borrador, b: Borrador) =>
  JSON.stringify([a.titulares.map((h) => h.id), a.banca.map((h) => h.id), a.capitan, a.vice])
  === JSON.stringify([b.titulares.map((h) => h.id), b.banca.map((h) => h.id), b.capitan, b.vice]);

/** Titular ↔ banca: solo si la cancha sigue siendo una formación válida (3-5 DEF, 2-5 MED, 1-3 DEL). */
export function intercambiar(b: Borrador, t: number, s: number, jugadores: Map<number, JugadorPlantilla>): Borrador | null {
  const titular = b.titulares[t], suplente = b.banca[s];
  if (!titular?.id || !suplente?.id) return null;
  const titulares = b.titulares.slice(); titulares[t] = suplente;
  const banca = b.banca.slice(); banca[s] = titular;
  const once = titulares.map((h) => h.id!).filter(Boolean);
  if (once.length === 11 && !formacionValida(cuentaPorPosicion(once, jugadores))) return null;
  // El gafete no se va a la banca: pasa al que entra.
  const capitan = b.capitan === titular.id ? suplente.id : b.capitan;
  const vice = b.vice === titular.id ? suplente.id : b.vice;
  return { titulares, banca, capitan, vice };
}

/** Pone a `id` en un lugar. El que sale deja el gafete al que entra. */
export function poner(b: Borrador, l: Lugar, id: number, pos: Posicion): Borrador {
  const lista = b[l.lado].slice();
  const sale = lista[l.i]?.id ?? null;
  lista[l.i] = { pos, id };
  const n = { ...b, [l.lado]: lista } as Borrador;
  if (sale != null) {
    if (n.capitan === sale) n.capitan = l.lado === "titulares" ? id : null;
    if (n.vice === sale) n.vice = l.lado === "titulares" ? id : null;
  }
  return n;
}

/**
 * Con los once completos y sin gafetes, el capitán y el vice van a los dos más caros: se ven
 * en la cancha y se cambian con un toque.
 */
export function gafetesPorOmision(b: Borrador, jugadores: Map<number, JugadorPlantilla>): Borrador {
  if (b.titulares.some((h) => h.id == null) || (b.capitan != null && b.vice != null)) return b;
  const orden = b.titulares.map((h) => h.id!).sort((x, y) => (jugadores.get(y)?.precio ?? 0) - (jugadores.get(x)?.precio ?? 0));
  const capitan = b.capitan ?? orden.find((x) => x !== b.vice)!;
  const vice = b.vice ?? orden.find((x) => x !== capitan)!;
  return { ...b, capitan, vice };
}

export function costo(b: Borrador, jugadores: Map<number, JugadorPlantilla>) {
  return ids(b).reduce((s, id) => s + (jugadores.get(id)?.precio ?? 0), 0);
}

/** Cuántos de cada equipo hay, para el tope de 3. */
export function porEquipo(b: Borrador, jugadores: Map<number, JugadorPlantilla>) {
  const m = new Map<number, number>();
  for (const id of ids(b)) { const e = jugadores.get(id)?.equipo; if (e != null) m.set(e, (m.get(e) ?? 0) + 1); }
  return m;
}

/** Las filas de la cancha, de arriba abajo: delanteros, medios, defensas y el portero. */
export function filas(b: Borrador): { pos: Posicion; lugares: number[] }[] {
  return (["DEL", "MED", "DEF", "POR"] as const).map((pos) => ({
    pos, lugares: b.titulares.map((h, i) => (h.pos === pos ? i : -1)).filter((i) => i >= 0),
  }));
}
