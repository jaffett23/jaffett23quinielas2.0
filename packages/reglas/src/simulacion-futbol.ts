/**
 * JAFFETT23 · La simulación de la Champions y de la Liga MX
 * ---------------------------------------------------------------------------
 * Función pura, gemela de `simularNfl`. La corre el servidor con la ingesta y
 * guarda el resultado; el teléfono y la web solo lo leen (doc 65, D1–D10
 * validadas el 15 de diciembre de 2026).
 *
 * Juega lo que falta N veces (10,000 por omisión). Cada partido pendiente
 * trae sus goles esperados (λ): los pone el relleno de D6 (tu escenario → tu
 * quiniela → el proveedor → Fuerza 23). Con los goles de cada vuelta se arma
 * la tabla con sus desempates oficiales (`tablaFutbol`) y después se juega la
 * llave: la Champions con su sorteo de parejas (al azar en cada vuelta, o el
 * real si ya se hizo) y la Liga MX con re-siembra. En la llave, cada partido
 * sale del Elo de Fuerza 23 con ventaja de local; el empate global se decide
 * como manda cada liga (mejor sembrado, o prórroga a un tercio de los goles
 * esperados y penales al 50 %).
 *
 * De ahí salen:
 * - por equipo: probabilidad de cada lugar, de terminar entre los 8 (y entre
 *   los 24 en la Champions), de llegar a cada ronda y de ser campeón, y cuántas
 *   veces su lugar dependió de un desempate que no se puede calcular (D7);
 * - por partido pendiente: sus tres probabilidades y, para cada resultado,
 *   la probabilidad de cada equipo de quedar entre los 8 (y los 24). Es «Qué
 *   necesita tu equipo». Solo salen los equipos a los que ese partido les
 *   mueve al menos 2 puntos; el que no sale, no depende de él (con 10,000
 *   vueltas, una diferencia menor no se distingue del ruido).
 *
 * Nada de esto puntúa. Es determinista: la misma `semilla` da la misma salida.
 */
import { tablaFutbol, type PartidoTabla, type Criterio } from "./tabla-futbol.ts";
import { probabilidadesFutbol, type ParametrosFutbol } from "./fuerza-futbol.ts";
import { llaveChampions, liguillaMx, ganaSerie, empateAlMejor, sorteoAlAzar, sorteosCompatibles, type Serie, type RondaFutbol, type SorteoChampions } from "./eliminatorias-futbol.ts";
import { azar } from "./simulacion-nfl.ts";

export type PendienteFutbol = { local: string; visita: string; lambdaLocal: number; lambdaVisita: number };
/** Un partido de la llave ya jugado. `penales`: id de quien ganó la tanda, si la hubo. */
export type PartidoLlave = { local: string; visita: string; gl: number | null; gv: number | null; penales?: string };

export type EntradaFutbol = {
  formato: Criterio;
  equipos: string[];
  jugados: PartidoTabla[];
  pendientes: PendienteFutbol[];
  /** Fuerza 23 de cada equipo, para jugar la llave. */
  elo: Record<string, number>;
  parametros: ParametrosFutbol;
  /**
   * Lo que ya se sabe de la llave: sus partidos (jugados o solo publicados, con
   * goles null). En la Champions, los cruces publicados fijan el sorteo
   * (`sorteosCompatibles`); `sorteos` lo fuerza (tu escenario, el ⇄).
   */
  llave?: { sorteos?: SorteoChampions[]; partidos?: PartidoLlave[] };
  vueltas?: number;
  semilla?: string;
};

export type SimEquipoFutbol = {
  /** Probabilidad de cada lugar, del 1 al último. */
  lugares: number[];
  top8: number;
  /** Solo Champions: entre los 24 (playoff u octavos). */
  top24?: number;
  /** Probabilidad de JUGAR cada ronda (octavos solo en la Champions) y de ser campeón. */
  octavos?: number; cuartos: number; semis: number; final: number; campeon: number;
  /** Vueltas en que su lugar quedó «por confirmar». */
  porConfirmar: number;
};
export type SiResultado = { local: Record<string, number>; empate: Record<string, number>; visita: Record<string, number> };
export type SimPartidoFutbol = { local: string; visita: string; prob: { local: number; empate: number; visita: number }; top8: SiResultado; top24?: SiResultado };
export type SimulacionFutbol = { formato: Criterio; vueltas: number; equipos: Record<string, SimEquipoFutbol>; partidos: SimPartidoFutbol[] };

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** Goles con distribución de Poisson (Knuth; λ del futbol es chica). */
function goles(l: number, rnd: () => number): number {
  const L = Math.exp(-l);
  let k = 0, p = rnd();
  while (p > L) { k++; p *= rnd(); }
  return k;
}

/**
 * Los goles esperados de un partido a partir de las probabilidades del
 * proveedor: busca la diferencia de fuerza que da la misma ventaja
 * (local − visita) con los goles por partido de la liga.
 */
export function lambdasDesdeProbabilidades(probLocal: number, probVisita: number, p: ParametrosFutbol): { lambdaLocal: number; lambdaVisita: number } {
  const meta = probLocal - probVisita;
  let lo = -1500, hi = 1500;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const q = probabilidadesFutbol(mid, 0, p, true);
    if (q.local - q.visita < meta) lo = mid; else hi = mid;
  }
  const q = probabilidadesFutbol((lo + hi) / 2, 0, p, true);
  return { lambdaLocal: q.lambdaLocal, lambdaVisita: q.lambdaVisita };
}

const llavePar = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function simularFutbol(e: EntradaFutbol): SimulacionFutbol {
  const { formato, equipos, jugados, pendientes, parametros: par } = e;
  const champions = formato === "champions";
  const vueltas = e.vueltas ?? 10_000;
  const rnd = azar(e.semilla ?? "jaffett23");
  const n = equipos.length, idx = new Map(equipos.map((id, i) => [id, i]));
  const eloDe = (id: string) => e.elo[id] ?? par.base;

  const lugares = Array.from({ length: n }, () => new Float64Array(n));
  const top8 = new Float64Array(n), top24 = new Float64Array(n), conf = new Float64Array(n);
  const RONDAS = ["octavos", "cuartos", "semis", "final", "campeon"] as const;
  const llega = Object.fromEntries(RONDAS.map((r) => [r, new Float64Array(n)])) as Record<(typeof RONDAS)[number], Float64Array>;
  // «Qué necesita»: por partido g y resultado o (0 local, 1 empate, 2 visita).
  const G = pendientes.length;
  const veces = new Float64Array(G * 3);
  const en8 = new Float64Array(G * 3 * n), en24 = new Float64Array(G * 3 * n);
  const res = new Uint8Array(G);

  // La llave: lo jugado, por pareja, y todos los cruces publicados (para fijar el sorteo).
  type Jugado = PartidoLlave & { gl: number; gv: number };
  const reales = new Map<string, Jugado[]>();
  const cruces = new Map<string, [string, string]>();
  for (const x of e.llave?.partidos ?? []) {
    const k = llavePar(x.local, x.visita);
    cruces.set(k, [x.local, x.visita]);
    if (x.gl === null || x.gv === null) continue;
    reales.set(k, [...(reales.get(k) ?? []), x as Jugado]);
  }
  // Los sorteos posibles para una tabla final dada (normalmente es una sola: la real).
  const sorteosPara = new Map<string, SorteoChampions[]>();
  const elegirSorteo = (orden: string[]): SorteoChampions => {
    const fijos = e.llave?.sorteos;
    if (fijos?.length) return fijos[Math.floor(rnd() * fijos.length)]!;
    if (cruces.size === 0) return sorteoAlAzar(rnd);
    const k = orden.join(",");
    let posibles = sorteosPara.get(k);
    if (!posibles) { posibles = sorteosCompatibles(orden, [...cruces.values()]); sorteosPara.set(k, posibles); }
    // Si los cruces no caben en esta tabla (otra tabla simulada), el sorteo es libre.
    return posibles.length ? posibles[Math.floor(rnd() * posibles.length)]! : sorteoAlAzar(rnd);
  };
  // Probabilidades de un partido de la llave, con caché.
  const cache = new Map<string, { lambdaLocal: number; lambdaVisita: number }>();
  const lambdas = (local: string, visita: string, neutral: boolean) => {
    const k = `${local}>${visita}>${neutral ? 1 : 0}`;
    let q = cache.get(k);
    if (!q) { q = probabilidadesFutbol(eloDe(local), eloDe(visita), par, neutral); cache.set(k, q); }
    return q;
  };
  const partido = (local: string, visita: string, neutral: boolean) => {
    const q = lambdas(local, visita, neutral);
    return [goles(q.lambdaLocal, rnd), goles(q.lambdaVisita, rnd)] as const;
  };

  const gana = (s: Serie, ronda: RondaFutbol): string => {
    const unico = champions && ronda === "final";
    const jugadas = reales.get(llavePar(s.alto, s.bajo)) ?? [];
    let ga = 0, gb = 0;
    const suma = (local: string, gl: number, gv: number) => { if (local === s.alto) { ga += gl; gb += gv; } else { ga += gv; gb += gl; } };
    for (const x of jugadas) suma(x.local, x.gl, x.gv);
    const total = unico ? 1 : 2;
    const penReal = jugadas.find((x) => x.penales)?.penales;
    if (jugadas.length >= total && penReal) return penReal;
    // Lo que falta: la ida en casa del bajo y la vuelta en casa del alto; la final de la Champions, neutral.
    let ultimo = jugadas.at(-1)?.local;
    for (let i = jugadas.length; i < total; i++) {
      const local = unico ? s.alto : ultimo === undefined ? s.bajo : ultimo === s.alto ? s.bajo : s.alto;
      const [gl, gv] = partido(local, local === s.alto ? s.bajo : s.alto, unico);
      suma(local, gl, gv);
      ultimo = local;
    }
    const g = ganaSerie(s, ga, gb, empateAlMejor(champions ? "champions" : "liga-mx", ronda));
    if (g) return g;
    // Prórroga en casa de quien cerró (a un tercio de los goles esperados) y penales al 50 %.
    const local = ultimo ?? s.alto;
    const visita = local === s.alto ? s.bajo : s.alto;
    const q = lambdas(local, visita, unico);
    const pl = goles(q.lambdaLocal / 3, rnd), pv = goles(q.lambdaVisita / 3, rnd);
    if (pl !== pv) return pl > pv ? local : visita;
    return rnd() < 0.5 ? s.alto : s.bajo;
  };

  const simulados: PartidoTabla[] = pendientes.map((p) => ({ local: p.local, visita: p.visita, gl: 0, gv: 0 }));
  const todos = [...jugados, ...simulados];

  for (let v = 0; v < vueltas; v++) {
    for (let g = 0; g < G; g++) {
      const p = pendientes[g]!, s = simulados[g]!;
      s.gl = goles(p.lambdaLocal, rnd); s.gv = goles(p.lambdaVisita, rnd);
      res[g] = s.gl > s.gv ? 0 : s.gl === s.gv ? 1 : 2;
      veces[g * 3 + res[g]!]!++;
    }
    const tabla = tablaFutbol(equipos, todos, formato);
    tabla.forEach((f, i) => {
      const t = idx.get(f.id)!;
      lugares[t]![i]!++;
      if (f.porConfirmar) conf[t]!++;
      if (i < 8) top8[t]!++;
      if (i < 24) top24[t]!++;
      if (i < 8 || (champions && i < 24)) for (let g = 0; g < G; g++) {
        const c = (g * 3 + res[g]!) * n + t;
        if (i < 8) en8[c]!++;
        if (champions) en24[c]!++;
      }
    });
    const orden = tabla.map((f) => f.id);
    if (champions) {
      if (n < 24) continue;
      const L = llaveChampions(orden, elegirSorteo(orden), gana);
      for (const x of L.octavos) { llega.octavos[idx.get(x.alto)!]!++; llega.octavos[idx.get(x.bajo)!]!++; }
      for (const x of L.cuartos) { llega.cuartos[idx.get(x.alto)!]!++; llega.cuartos[idx.get(x.bajo)!]!++; }
      for (const x of L.semis) { llega.semis[idx.get(x.alto)!]!++; llega.semis[idx.get(x.bajo)!]!++; }
      llega.final[idx.get(L.final.alto)!]!++; llega.final[idx.get(L.final.bajo)!]!++;
      llega.campeon[idx.get(L.campeon)!]!++;
    } else {
      if (n < 8) continue;
      const L = liguillaMx(orden, gana);
      for (const id of orden.slice(0, 8)) llega.cuartos[idx.get(id)!]!++;
      for (const x of L.semis) { llega.semis[idx.get(x.alto)!]!++; llega.semis[idx.get(x.bajo)!]!++; }
      llega.final[idx.get(L.final.alto)!]!++; llega.final[idx.get(L.final.bajo)!]!++;
      llega.campeon[idx.get(L.campeon)!]!++;
    }
  }

  const salidaEquipos: Record<string, SimEquipoFutbol> = {};
  equipos.forEach((id, t) => {
    const x: SimEquipoFutbol = {
      lugares: Array.from(lugares[t]!, (c) => r3(c / vueltas)),
      top8: r3(top8[t]! / vueltas),
      cuartos: r3(llega.cuartos[t]! / vueltas), semis: r3(llega.semis[t]! / vueltas),
      final: r3(llega.final[t]! / vueltas), campeon: r3(llega.campeon[t]! / vueltas),
      porConfirmar: r3(conf[t]! / vueltas),
    };
    if (champions) { x.top24 = r3(top24[t]! / vueltas); x.octavos = r3(llega.octavos[t]! / vueltas); }
    salidaEquipos[id] = x;
  });

  const si = (arr: Float64Array, g: number): SiResultado => {
    const out: SiResultado = { local: {}, empate: {}, visita: {} };
    const claves = ["local", "empate", "visita"] as const;
    for (let t = 0; t < n; t++) {
      const val = [0, 1, 2].map((o) => (veces[g * 3 + o]! ? arr[(g * 3 + o) * n + t]! / veces[g * 3 + o]! : null));
      const hay = val.filter((x): x is number => x !== null);
      if (hay.length < 2 || Math.max(...hay) - Math.min(...hay) < 0.02) continue;
      val.forEach((x, o) => { if (x !== null) out[claves[o]!][equipos[t]!] = r3(x); });
    }
    return out;
  };
  const partidos: SimPartidoFutbol[] = pendientes.map((p, g) => {
    const x: SimPartidoFutbol = {
      local: p.local, visita: p.visita,
      prob: { local: r3(veces[g * 3]! / vueltas), empate: r3(veces[g * 3 + 1]! / vueltas), visita: r3(veces[g * 3 + 2]! / vueltas) },
      top8: si(en8, g),
    };
    if (champions) x.top24 = si(en24, g);
    return x;
  });
  return { formato, vueltas, equipos: salidaEquipos, partidos };
}
