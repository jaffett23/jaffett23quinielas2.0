/**
 * De los precios del proveedor a la línea que usa Pronos: probabilidades sin
 * margen, la línea del local y el total. Puro: no toca red ni base.
 *
 * - No se guarda de qué casa es cada precio: se toma la MEDIANA entre las que
 *   vengan y el nombre se tira aquí mismo.
 * - El margen se quita repartiéndolo en proporción: las tres vías suman 1.
 * - La línea y el total «principales» son los que cada casa tiene más parejos
 *   (sus dos lados más cerca de pagar igual); de ahí, la mediana.
 */
import type { Mercado } from "@jaffett23/reglas";

type Valor = { value: string | number; odd: string | number };
type Apuesta = { id: number; name: string; values: Valor[] };
export type Casa = { bets: Apuesta[] };

const mediana = (xs: number[]): number | null => {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
};
const momio = (v: Valor | undefined) => { const n = Number(v?.odd); return Number.isFinite(n) && n > 1 ? n : null; };
const de = (casa: Casa, nombres: string[]) => casa.bets.find((b) => nombres.includes(b.name));
const valor = (a: Apuesta | undefined, etiqueta: string) => momio(a?.values.find((v) => String(v.value).toLowerCase() === etiqueta));

/** Las vías de una casa, sin margen. `empate` null donde la casa no lo cotiza. */
function vias(casa: Casa, nombres: string[]): { local: number; empate: number | null; visitante: number } | null {
  const a = de(casa, nombres);
  const l = valor(a, "home"), v = valor(a, "away"), e = valor(a, "draw");
  if (!l || !v) return null;
  const suma = 1 / l + 1 / v + (e ? 1 / e : 0);
  return { local: 1 / l / suma, empate: e ? 1 / e / suma : null, visitante: 1 / v / suma };
}

/** El número más parejo de una apuesta de dos lados («Over 2.5»/«Under 2.5», «Home -3»/«Away -3»). */
function parejo(a: Apuesta | undefined, ladoA: string, ladoB: string): number | null {
  if (!a) return null;
  const pares = new Map<number, { a?: number; b?: number }>();
  for (const v of a.values) {
    const m = String(v.value).match(/^(\w+)\s+([+-]?\d+(?:\.\d+)?)$/);
    const o = momio(v);
    if (!m || !o) continue;
    const lado = m[1]!.toLowerCase(), n = Number(m[2]);
    const par = pares.get(n) ?? {};
    if (lado === ladoA) par.a = o; else if (lado === ladoB) par.b = o; else continue;
    pares.set(n, par);
  }
  let mejor: number | null = null, distancia = Infinity;
  for (const [n, par] of pares) {
    if (!par.a || !par.b) continue;
    const d = Math.abs(1 / par.a - 1 / par.b);
    if (d < distancia) { distancia = d; mejor = n; }
  }
  return mejor;
}

const redondo = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

export function mercadoDe(casas: Casa[], deporte: string): Mercado | null {
  const futbol = deporte === "futbol";
  const v = casas.map((c) => vias(c, futbol ? ["Match Winner"] : ["Home/Away"])).filter((x) => x != null);
  if (!v.length) return null;
  const l = mediana(v.map((x) => x.local))!, vi = mediana(v.map((x) => x.visitante))!;
  const e = futbol ? mediana(v.map((x) => x.empate ?? NaN)) : null;
  if (futbol && e == null) return null;
  const suma = l + vi + (e ?? 0);
  const total = mediana(casas.map((c) => parejo(de(c, futbol ? ["Goals Over/Under"] : ["Over/Under"]), "over", "under") ?? NaN));
  // En el americano el número es el hándicap del LOCAL: «Home -3» es local favorito por tres.
  const linea = futbol ? null : mediana(casas.map((c) => parejo(de(c, ["Asian Handicap"]), "home", "away") ?? NaN));
  return { local: redondo(l / suma, 3), visitante: redondo(vi / suma, 3), empate: e == null ? null : redondo(e / suma, 3), linea, total };
}
