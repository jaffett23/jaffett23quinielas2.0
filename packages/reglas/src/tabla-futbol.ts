/**
 * JAFFETT23 · La tabla de una liga de futbol con sus desempates oficiales
 * ---------------------------------------------------------------------------
 * Función pura. La usan el simulador de la Champions y el de la Liga MX
 * (docs/etapa-6/65-simuladores-ligas-paso-1.md, D1–D10 validadas el 15 de
 * diciembre de 2026). Es la gemela futbolera de `sembrarNfl`.
 *
 * ── LOS CRITERIOS ────────────────────────────────────────────────────────────
 *
 * Champions (fase de liga, reglamento 2026/27; orden comprobado contra las
 * tablas finales reales de 2024-25 y 2025-26, ver la prueba): puntos →
 * diferencia de goles → goles a favor → goles de visita → victorias →
 * victorias de visita → puntos de los rivales → diferencia de los rivales →
 * goles de los rivales. **No hay cara a cara.** Lo que sigue (disciplina y
 * coeficiente) no se puede calcular: si dos siguen iguales, la fila lleva
 * `porConfirmar` (D7: sin inventar) y se ordenan por id para que sea estable.
 *
 * Liga MX (Clausura 2026, sin verificar contra un reglamento de 2027):
 * puntos → diferencia de goles → goles a favor → cara a cara (puntos entre
 * los empatados) → goles de visita → (tabla de cociente y juego limpio: por
 * confirmar).
 */

export type PartidoTabla = { local: string; visita: string; gl: number; gv: number };
export type Criterio = "champions" | "liga-mx";

export type FilaFutbol = {
  id: string; pj: number; g: number; e: number; p: number; gf: number; gc: number; dif: number; pts: number;
  gfVisita: number; gVisita: number;
  /** Puntos, diferencia y goles de todos sus rivales (Champions). */
  rivPts: number; rivDif: number; rivGf: number;
  /** Empatado con alguien en todo lo que se puede calcular. */
  porConfirmar: boolean;
};

function acumular(ids: string[], partidos: PartidoTabla[]): Map<string, FilaFutbol> {
  const t = new Map<string, FilaFutbol>();
  for (const id of ids) t.set(id, { id, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dif: 0, pts: 0, gfVisita: 0, gVisita: 0, rivPts: 0, rivDif: 0, rivGf: 0, porConfirmar: false });
  for (const x of partidos) {
    const l = t.get(x.local), v = t.get(x.visita);
    if (!l || !v) continue;
    l.pj++; v.pj++;
    l.gf += x.gl; l.gc += x.gv; v.gf += x.gv; v.gc += x.gl; v.gfVisita += x.gv;
    if (x.gl > x.gv) { l.g++; v.p++; l.pts += 3; }
    else if (x.gl < x.gv) { v.g++; l.p++; v.pts += 3; v.gVisita++; }
    else { l.e++; v.e++; l.pts++; v.pts++; }
  }
  for (const f of t.values()) f.dif = f.gf - f.gc;
  return t;
}

function rivales(t: Map<string, FilaFutbol>, partidos: PartidoTabla[]) {
  for (const x of partidos) {
    const l = t.get(x.local), v = t.get(x.visita);
    if (!l || !v) continue;
    l.rivPts += v.pts; l.rivDif += v.dif; l.rivGf += v.gf;
    v.rivPts += l.pts; v.rivDif += l.dif; v.rivGf += l.gf;
  }
}

/** Puntos de cada uno solo en los partidos entre los del grupo. */
function caraACara(grupo: string[], partidos: PartidoTabla[]): Map<string, number> {
  const dentro = new Set(grupo), pts = new Map(grupo.map((id) => [id, 0]));
  for (const x of partidos) {
    if (!dentro.has(x.local) || !dentro.has(x.visita)) continue;
    if (x.gl > x.gv) pts.set(x.local, pts.get(x.local)! + 3);
    else if (x.gl < x.gv) pts.set(x.visita, pts.get(x.visita)! + 3);
    else { pts.set(x.local, pts.get(x.local)! + 1); pts.set(x.visita, pts.get(x.visita)! + 1); }
  }
  return pts;
}

const LLAVES: Record<Criterio, (keyof FilaFutbol)[]> = {
  champions: ["pts", "dif", "gf", "gfVisita", "g", "gVisita", "rivPts", "rivDif", "rivGf"],
  "liga-mx": ["pts", "dif", "gf"],
};

/**
 * La tabla ordenada. `partidos` son los jugados (o los de un escenario).
 * Los equipos sin partidos también salen, con ceros.
 */
export function tablaFutbol(ids: string[], partidos: PartidoTabla[], criterio: Criterio): FilaFutbol[] {
  const t = acumular(ids, partidos);
  if (criterio === "champions") rivales(t, partidos);
  const llaves = LLAVES[criterio];
  const compara = (a: FilaFutbol, b: FilaFutbol) => {
    for (const k of llaves) { const d = (b[k] as number) - (a[k] as number); if (d) return d; }
    return 0;
  };
  const filas = [...t.values()].sort((a, b) => compara(a, b) || (a.id < b.id ? -1 : 1));
  // Bloques que siguen empatados después de las llaves generales.
  const salida: FilaFutbol[] = [];
  for (let i = 0; i < filas.length; ) {
    let j = i + 1;
    while (j < filas.length && compara(filas[i]!, filas[j]!) === 0) j++;
    let bloque = filas.slice(i, j);
    if (bloque.length > 1 && criterio === "liga-mx") bloque = ligaMxBloque(bloque, partidos);
    else if (bloque.length > 1) bloque.forEach((f) => (f.porConfirmar = true));
    salida.push(...bloque);
    i = j;
  }
  return salida;
}

/** Liga MX: cara a cara entre los empatados, luego goles de visita; lo demás, por confirmar. */
function ligaMxBloque(bloque: FilaFutbol[], partidos: PartidoTabla[]): FilaFutbol[] {
  const h2h = caraACara(bloque.map((f) => f.id), partidos);
  const clave = (f: FilaFutbol) => [h2h.get(f.id)!, f.gfVisita];
  const orden = [...bloque].sort((a, b) => {
    const x = clave(a), y = clave(b);
    return y[0]! - x[0]! || y[1]! - x[1]! || (a.id < b.id ? -1 : 1);
  });
  for (let i = 0; i < orden.length; i++) {
    const k = clave(orden[i]!);
    const igual = orden.some((o, j) => j !== i && clave(o)[0] === k[0] && clave(o)[1] === k[1]);
    if (igual) orden[i]!.porConfirmar = true;
  }
  return orden;
}

/** Zona de la Champions por lugar: 1–8 directo, 9–24 playoff, 25–36 fuera. */
export const zonaChampions = (lugar: number): "directo" | "playoff" | "fuera" => (lugar <= 8 ? "directo" : lugar <= 24 ? "playoff" : "fuera");
