/**
 * JAFFETT23 · La simulación de la temporada de la NFL
 * ---------------------------------------------------------------------------
 * Función pura. La corre el servidor con la ingesta completa (cada 6 horas) y
 * guarda el resultado; el teléfono y la web solo lo leen. Decidido el 14 de
 * diciembre de 2026 (docs/etapa-6/61-simulador-paso-1.md §5.3).
 *
 * Juega lo que falta N veces (10,000 por omisión) con la probabilidad de cada
 * partido —Fuerza 23: la NFL no tiene predicción del proveedor— y siembra cada vuelta
 * con `sembrarNfl`, desempates oficiales incluidos. De ahí salen:
 *
 * - por equipo: probabilidad de clasificar, de ganar la división, de ser el 1
 *   y de cada lugar del 1 al 7;
 * - por partido pendiente y equipo: la probabilidad de clasificar si gana el
 *   local y si gana la visita. Es «Qué necesita tu equipo» (pieza A, Medidor).
 *
 * Los partidos simulados no llevan marcador, así que no suman puntos: los
 * pasos de puntos solo ven lo jugado (lo mismo que el simulador de la persona).
 *
 * Es determinista: la misma `semilla` da exactamente la misma salida.
 */
import { sembrarNfl, type EquipoNfl, type ResultadoNfl } from "./postemporada-nfl.ts";

export type PendienteNfl = { local: string; visita: string; probLocal: number };

export type SimulacionEquipo = { playoffs: number; division: number; primero: number; lugares: number[] };
export type SimulacionPartido = { local: string; visita: string; siLocal: Record<string, number>; siVisita: Record<string, number> };
export type SimulacionNfl = { vueltas: number; equipos: Record<string, SimulacionEquipo>; partidos: SimulacionPartido[] };

/** Generador pseudoaleatorio con semilla (mulberry32): rápido y repetible. */
export function azar(semilla: string): () => number {
  let a = 0;
  for (let i = 0; i < semilla.length; i++) a = (Math.imul(a ^ semilla.charCodeAt(i), 2654435761) + i) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

export function simularNfl(opc: { equipos: EquipoNfl[]; jugados: ResultadoNfl[]; pendientes: PendienteNfl[]; vueltas?: number; semilla?: string }): SimulacionNfl {
  const { equipos, jugados, pendientes } = opc;
  const vueltas = opc.vueltas ?? 10_000;
  const rnd = azar(opc.semilla ?? "jaffett23");
  const ids = equipos.map((e) => e.id);
  const indice = new Map(ids.map((id, i) => [id, i]));
  const n = ids.length;
  const playoffs = new Float64Array(n), division = new Float64Array(n), primero = new Float64Array(n);
  const lugares = Array.from({ length: n }, () => new Float64Array(7));
  // Para «qué necesita»: por partido, cuántas vueltas ganó el local y, en ellas, cuántas clasificó cada equipo.
  const G = pendientes.length;
  const ganoLocal = new Float64Array(G);
  const clasLocal = new Float64Array(G * n), clasVisita = new Float64Array(G * n);
  const gano = new Uint8Array(G);

  for (let v = 0; v < vueltas; v++) {
    const res: ResultadoNfl[] = jugados.slice();
    for (let i = 0; i < G; i++) {
      const p = pendientes[i]!;
      const local = rnd() < p.probLocal;
      gano[i] = local ? 1 : 0;
      if (local) ganoLocal[i]!++;
      res.push({ local: p.local, visita: p.visita, ganador: local ? p.local : p.visita });
    }
    const s = sembrarNfl(equipos, res, `${opc.semilla ?? "jaffett23"}#${v}`);
    const dentro = new Uint8Array(n);
    for (const c of ["AFC", "NFC"] as const) {
      s[c].sembrados.forEach((id, k) => {
        const i = indice.get(id)!;
        dentro[i] = 1; playoffs[i]!++; lugares[i]![k]!++;
        if (k < 4) division[i]!++;
        if (k === 0) primero[i]!++;
      });
    }
    for (let g = 0; g < G; g++) {
      const base = g * n, destino = gano[g] ? clasLocal : clasVisita;
      for (let i = 0; i < n; i++) if (dentro[i]) destino[base + i]!++;
    }
  }

  const salidaEquipos: Record<string, SimulacionEquipo> = {};
  ids.forEach((id, i) => {
    salidaEquipos[id] = { playoffs: r3(playoffs[i]! / vueltas), division: r3(division[i]! / vueltas), primero: r3(primero[i]! / vueltas), lugares: Array.from(lugares[i]!, (x) => r3(x / vueltas)) };
  });
  const partidos: SimulacionPartido[] = pendientes.map((p, g) => {
    const siLocal: Record<string, number> = {}, siVisita: Record<string, number> = {};
    const nl = ganoLocal[g]!, nv = vueltas - nl;
    ids.forEach((id, i) => {
      const base = playoffs[i]! / vueltas;
      // Solo los que están en juego: lo seguro y lo imposible no necesitan nada.
      if (base <= 0.001 || base >= 0.999) return;
      siLocal[id] = nl ? r3(clasLocal[g * n + i]! / nl) : r3(base);
      siVisita[id] = nv ? r3(clasVisita[g * n + i]! / nv) : r3(base);
    });
    return { local: p.local, visita: p.visita, siLocal, siVisita };
  });
  return { vueltas, equipos: salidaEquipos, partidos };
}

export type Ayuda = { partido: number; gana: string; pierde: string; con: number; sin: number };

/**
 * Lo que más le ayuda a un equipo: su propio partido aparte y los resultados
 * ajenos ordenados por cuánto le mueven la probabilidad. Pieza «Medidor».
 */
export function queNecesita(sim: SimulacionNfl, equipo: string, partidos: number[]): { propio: Ayuda | null; ayudas: Ayuda[] } {
  let propio: Ayuda | null = null;
  const ayudas: Ayuda[] = [];
  for (const i of partidos) {
    const p = sim.partidos[i]!;
    const a = p.siLocal[equipo], b = p.siVisita[equipo];
    if (a == null || b == null) continue;
    const local = a >= b;
    const ayuda: Ayuda = { partido: i, gana: local ? p.local : p.visita, pierde: local ? p.visita : p.local, con: Math.max(a, b), sin: Math.min(a, b) };
    if (p.local === equipo || p.visita === equipo) propio = { ...ayuda, gana: equipo, pierde: equipo === p.local ? p.visita : p.local, con: equipo === p.local ? a : b, sin: equipo === p.local ? b : a };
    else if (ayuda.con - ayuda.sin >= 0.01) ayudas.push(ayuda);
  }
  ayudas.sort((x, y) => y.con - y.sin - (x.con - x.sin));
  return { propio, ayudas };
}
