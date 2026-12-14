/**
 * «El once de la jornada» (Fantasy C, artefacto 66): el once que más sumó en la jornada de
 * referencia, con una alineación válida y el tope por equipo, y lo que hace falta para jugar con
 * él: costo, puntos con el capitán y las opciones para cambiar a uno. Puro y con pruebas
 * (once-jornada.test.ts); la página solo pinta.
 *
 * El once se arma con avaricia: de más puntos a menos (a igual puntos, el más barato), siempre
 * que quede sitio en su posición y en su equipo y que lo que falta todavía pueda completar una
 * alineación válida. Sin minutos no cuenta (puntos null) y un equipo «fuera» no se ficha.
 */
import { FANTASY, POSICIONES, type Posicion, formacionValida } from "@jaffett23/reglas";

export type JugadorWeb = { id: number; nombre: string; pos: Posicion; eq: number; precio: number; puntos: number | null; estado: string | null };
export type Once = { ids: number[]; capitan: number };

const pts = (j: JugadorWeb) => j.puntos ?? 0;
const porMejor = (a: JugadorWeb, b: JugadorWeb) => pts(b) - pts(a) || a.precio - b.precio || a.id - b.id;
const fichable = (j: JugadorWeb) => j.estado !== "fuera";

/** Lo que aún pide la alineación para ser válida, dados los que ya están. */
function faltaMinimo(c: Record<Posicion, number>): number {
  return POSICIONES.reduce((s, p) => s + Math.max(0, FANTASY.formacion[p][0] - c[p]), 0);
}

export function onceDeLaJornada(jugadores: readonly JugadorWeb[], porEquipo: number = FANTASY.porEquipo): Once | null {
  const c: Record<Posicion, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  const eq = new Map<number, number>();
  const ids: number[] = [];
  // Primero los que jugaron; si no alcanzan para once, los demás (con 0) completan.
  const orden = [...jugadores.filter((j) => fichable(j) && j.puntos !== null).sort(porMejor),
                 ...jugadores.filter((j) => fichable(j) && j.puntos === null).sort((a, b) => a.precio - b.precio || a.id - b.id)];
  for (const j of orden) {
    if (ids.length === FANTASY.titulares) break;
    if (c[j.pos] >= FANTASY.formacion[j.pos][1] || (eq.get(j.eq) ?? 0) >= porEquipo) continue;
    c[j.pos]++;
    if (ids.length + 1 + faltaMinimo(c) > FANTASY.titulares) { c[j.pos]--; continue; }
    ids.push(j.id); eq.set(j.eq, (eq.get(j.eq) ?? 0) + 1);
  }
  if (!formacionValida(c)) return null;
  const mapa = new Map(jugadores.map((j) => [j.id, j]));
  return { ids, capitan: capitanDe(ids, mapa) };
}

/** El que más sumó del once (a igual puntos, el primero que entró). */
export function capitanDe(ids: readonly number[], mapa: ReadonlyMap<number, JugadorWeb>): number {
  return ids.reduce((m, id) => (pts(mapa.get(id)!) > pts(mapa.get(m)!) ? id : m), ids[0]!);
}

export const costoDe = (ids: readonly number[], mapa: ReadonlyMap<number, JugadorWeb>) =>
  Math.round(ids.reduce((s, id) => s + (mapa.get(id)?.precio ?? 0), 0) * 10) / 10;

/** Los puntos del once: el capitán suma el doble. */
export const puntosDe = (o: Once, mapa: ReadonlyMap<number, JugadorWeb>) =>
  o.ids.reduce((s, id) => s + pts(mapa.get(id)!) * (id === o.capitan ? 2 : 1), 0);

/** Quién puede entrar por `sale`: misma posición, fuera del once, fichable y sin pasar el tope de su equipo. */
export function opcionesPara(o: Once, sale: number, jugadores: readonly JugadorWeb[], porEquipo: number = FANTASY.porEquipo): JugadorWeb[] {
  const mapa = new Map(jugadores.map((j) => [j.id, j]));
  const s = mapa.get(sale);
  if (!s) return [];
  const resto = o.ids.filter((id) => id !== sale);
  const delEquipo = (e: number) => resto.filter((id) => mapa.get(id)?.eq === e).length;
  return jugadores.filter((j) => j.pos === s.pos && !o.ids.includes(j.id) && fichable(j) && delEquipo(j.eq) < porEquipo).sort(porMejor);
}

/** Cambia a uno; si salía el capitán, el gafete pasa al que más sumó. */
export function cambiar(o: Once, sale: number, entra: number, mapa: ReadonlyMap<number, JugadorWeb>): Once {
  const ids = o.ids.map((id) => (id === sale ? entra : id));
  return { ids, capitan: o.capitan === sale ? capitanDe(ids, mapa) : o.capitan };
}
