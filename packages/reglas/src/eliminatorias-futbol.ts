/**
 * JAFFETT23 · Las eliminatorias del futbol: la llave de la Champions y la Liguilla
 * ---------------------------------------------------------------------------
 * Funciones puras. Las usan el simulador (las 10,000 vueltas) y la pantalla
 * (tu escenario). Decidido el 15 de diciembre de 2026 (doc 65, D2 y D3) y
 * elegido el 16 de diciembre (artefacto 68: Champions «Parejas con ⇄»,
 * Liguilla «Llave que se reordena»).
 *
 * ── CHAMPIONS (Anexo B del reglamento, comprobado con 2024-25 y 2025-26) ────
 *
 * Playoff: cada pareja de cabezas (9/10, 11/12, 13/14, 15/16) se cruza con
 * una pareja de abajo (23/24, 21/22, 19/20, 17/18). Dentro del bloque decide
 * un sorteo: sin cambiar, 9–24 y 10–23; cambiado, 9–23 y 10–24.
 *
 * Octavos: los dos ganadores del bloque 15/16–17/18 van contra 1 y 2; los de
 * 13/14–19/20, contra 3 y 4; los de 11/12–21/22, contra 5 y 6; los de
 * 9/10–23/24, contra 7 y 8. Quién contra quién: sorteo.
 *
 * Mitades: los dos de cada pareja de cabezas van a mitades opuestas (el 1
 * siempre arriba; las parejas 3/4, 5/6 y 7/8 se sortean). En cada mitad, los
 * cuartos son (1/2) contra (7/8) y (3/4) contra (5/6), y la semifinal junta
 * los dos cuartos de la mitad.
 *
 * En el playoff y en octavos, el mejor de la fase de liga cierra en casa; en
 * cuartos y semis el orden de los partidos lo da el sorteo (2024-25 y 2025-26
 * lo confirman), y en la serie `alto` es solo el mejor de la tabla. Ida y vuelta,
 * sin gol de visita: empate global = prórroga y penales. La final, a
 * partido único en cancha neutral.
 *
 * ── LIGA MX (sin Play-In desde el Clausura 2026) ─────────────────────────────
 *
 * Cuartos 1–8, 2–7, 3–6, 4–5. Semifinales re-sembradas: el mejor que queda
 * contra el peor. En cuartos y semis el empate global lo gana el mejor de la
 * tabla (sin prórroga, sin gol de visita); la final va a prórroga y penales.
 * El mejor sembrado cierra en casa en todas.
 */

/** Una serie: `alto` es el mejor de la tabla (cierra en casa salvo en cuartos y semis de la Champions), `bajo` el otro. */
export type Serie = { alto: string; bajo: string };
export type RondaFutbol = "playoff" | "octavos" | "cuartos" | "semis" | "final";
/** Quién pasa una serie. El simulador lo juega; la pantalla lo pregunta a tu escenario. */
export type Ganador = (serie: Serie, ronda: RondaFutbol) => string;

// ─── Champions ───────────────────────────────────────────────────────────────

/** Los tres sorteos de la llave. `true` = cambiado (⇄). */
export type SorteoChampions = { playoff: boolean[]; octavos: boolean[]; mitades: boolean[] };
export const SORTEO_SIN_CAMBIOS: SorteoChampions = { playoff: [false, false, false, false], octavos: [false, false, false, false], mitades: [false, false, false] };

export function sorteoAlAzar(rnd: () => number): SorteoChampions {
  const bit = () => rnd() < 0.5;
  return { playoff: [bit(), bit(), bit(), bit()], octavos: [bit(), bit(), bit(), bit()], mitades: [bit(), bit(), bit()] };
}

export type LlaveChampions = {
  playoff: Serie[]; octavos: Serie[]; cuartos: Serie[]; semis: Serie[]; final: Serie;
  /** Ganador de cada serie, en el mismo orden. */
  pasan: Record<RondaFutbol, string[]>;
  campeon: string;
};

/**
 * El cuadro por lugares, sin ganadores: los ocho cruces del playoff
 * ([cabeza, de abajo], en lugares 9–24) y los ocho de octavos en orden de
 * llave ([lugar 1–8, cruce del playoff de donde sale su rival, 0–7]).
 */
export function cuadroChampions(sorteo: SorteoChampions): { playoff: [number, number][]; octavos: [number, number][] } {
  // Playoff: bloque b = cabezas 9+2b/10+2b contra 24−2b/23−2b; el cruce 2b+k.
  const playoff: [number, number][] = [];
  for (let b = 0; b < 4; b++) {
    const aba = sorteo.playoff[b] ? [23 - 2 * b, 24 - 2 * b] : [24 - 2 * b, 23 - 2 * b];
    playoff.push([9 + 2 * b, aba[0]!], [10 + 2 * b, aba[1]!]);
  }
  // Octavos: la pareja de cabezas p (1/2, 3/4, 5/6, 7/8) recibe a los del bloque 3−p.
  const cruceDe = new Map<number, number>();
  for (let p = 0; p < 4; p++) {
    const b = 3 - p, [x, y] = sorteo.octavos[p] ? [2 * b + 1, 2 * b] : [2 * b, 2 * b + 1];
    cruceDe.set(2 * p + 1, x); cruceDe.set(2 * p + 2, y);
  }
  // Mitades: de cada pareja, uno arriba y otro abajo. Orden dentro de la mitad: (1/2), (7/8), (3/4), (5/6).
  const arriba = (p: number) => (p === 0 ? 1 : sorteo.mitades[p - 1] ? 2 * p + 2 : 2 * p + 1);
  const otro = (p: number, n: number) => (n === 2 * p + 1 ? 2 * p + 2 : 2 * p + 1);
  const ordenPareja = [0, 3, 1, 2];
  const cabezas = [...ordenPareja.map((p) => arriba(p)), ...ordenPareja.map((p) => otro(p, arriba(p)))];
  return { playoff, octavos: cabezas.map((n) => [n, cruceDe.get(n)!]) };
}

/**
 * La llave completa desde la tabla final de la fase de liga (`orden`, 36 ids,
 * del 1 al 36). Las series salen en orden de llave: octavos[0] y octavos[1]
 * forman cuartos[0], y así hasta la final. Las semis[0] y los cuartos[0–1]
 * son la mitad de arriba.
 */
export function llaveChampions(orden: string[], sorteo: SorteoChampions, gana: Ganador): LlaveChampions {
  if (orden.length < 24) throw new Error("llaveChampions: hacen falta al menos 24 lugares");
  const lugar = new Map(orden.map((id, i) => [id, i + 1]));
  const s = (n: number) => orden[n - 1]!;
  const serie = (a: string, b: string): Serie => (lugar.get(a)! < lugar.get(b)! ? { alto: a, bajo: b } : { alto: b, bajo: a });
  const pasan: Record<RondaFutbol, string[]> = { playoff: [], octavos: [], cuartos: [], semis: [], final: [] };
  const jugar = (x: Serie, r: RondaFutbol) => { const g = gana(x, r); pasan[r].push(g); return g; };

  const cuadro = cuadroChampions(sorteo);
  const playoff = cuadro.playoff.map(([a, b]) => serie(s(a), s(b)));
  const ganadorPlayoff = playoff.map((x) => jugar(x, "playoff"));
  const octavos = cuadro.octavos.map(([n, k]) => serie(s(n), ganadorPlayoff[k]!));

  const siguiente = (series: Serie[], r: RondaFutbol) => {
    const g = series.map((x) => jugar(x, r));
    const out: Serie[] = [];
    for (let i = 0; i < g.length; i += 2) out.push(serie(g[i]!, g[i + 1]!));
    return out;
  };
  const cuartos = siguiente(octavos, "octavos");
  const semis = siguiente(cuartos, "cuartos");
  const [final] = siguiente(semis, "semis");
  const campeon = jugar(final!, "final");
  return { playoff, octavos, cuartos, semis, final: final!, pasan, campeon };
}

/** Los 2,048 sorteos posibles (4 decisiones del playoff, 4 de octavos y 3 de mitades). */
export function todosLosSorteos(): SorteoChampions[] {
  const out: SorteoChampions[] = [];
  for (let m = 0; m < 2048; m++) {
    const b = (i: number) => !!((m >> i) & 1);
    out.push({ playoff: [b(0), b(1), b(2), b(3)], octavos: [b(4), b(5), b(6), b(7)], mitades: [b(8), b(9), b(10)] });
  }
  return out;
}

/**
 * Los sorteos que no contradicen los cruces ya publicados (partidos de la
 * llave jugados o por jugar), **en orden de fecha**. La ronda de cada cruce
 * sale de cuántas series lleva cada equipo (los del 1 al 8 empiezan en
 * octavos). Un cruce cabe si esos dos pueden encontrarse en esa ronda de ese
 * cuadro. Sin cruces salen los 2,048; con todo el sorteo de la UEFA publicado,
 * uno. Si quedan varios, la simulación elige entre ellos al azar.
 */
export function sorteosCompatibles(orden: string[], cruces: [string, string][]): SorteoChampions[] {
  const todos = todosLosSorteos();
  if (cruces.length === 0) return todos;
  const lugar = new Map(orden.map((id, i) => [id, i + 1]));
  const llevadas = new Map<string, number>();
  const vistos = new Set<string>();
  const pedidos: { a: number; b: number; ronda: number }[] = [];
  for (const [x, y] of cruces) {
    const k = x < y ? `${x}|${y}` : `${y}|${x}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    const a = lugar.get(x), b = lugar.get(y);
    if (a === undefined || b === undefined) return [];
    const r = (id: string, n: number) => (llevadas.get(id) ?? 0) + (n <= 8 ? 1 : 0);
    pedidos.push({ a, b, ronda: Math.max(r(x, a), r(y, b)) });
    llevadas.set(x, (llevadas.get(x) ?? 0) + 1); llevadas.set(y, (llevadas.get(y) ?? 0) + 1);
  }
  return todos.filter((so) => {
    const c = cuadroChampions(so);
    // Por ronda (0 playoff … 4 final), los dos lados de cada serie: quiénes pueden llegar.
    const rondas: [Set<number>, Set<number>][][] = [c.playoff.map(([a, b]) => [new Set([a]), new Set([b])])];
    const oct: [Set<number>, Set<number>][] = c.octavos.map(([n, k]) => [new Set([n]), new Set(c.playoff[k]!)]);
    rondas.push(oct);
    let nivel = oct.map(([x, y]) => new Set([...x, ...y]));
    while (nivel.length > 1) {
      const series: [Set<number>, Set<number>][] = [], sig: Set<number>[] = [];
      for (let i = 0; i < nivel.length; i += 2) { series.push([nivel[i]!, nivel[i + 1]!]); sig.push(new Set([...nivel[i]!, ...nivel[i + 1]!])); }
      rondas.push(series);
      nivel = sig;
    }
    return pedidos.every(({ a, b, ronda }) => (rondas[ronda] ?? []).some(([x, y]) => (x.has(a) && y.has(b)) || (x.has(b) && y.has(a))));
  });
}

// ─── Liga MX ─────────────────────────────────────────────────────────────────

export type Liguilla = { cuartos: Serie[]; semis: Serie[]; final: Serie; pasan: Record<"cuartos" | "semis" | "final", string[]>; campeon: string };

/** La Liguilla desde los ocho primeros de la tabla (`orden`, del 1 al 8), con re-siembra en semis. */
export function liguillaMx(orden: string[], gana: Ganador): Liguilla {
  if (orden.length < 8) throw new Error("liguillaMx: hacen falta ocho lugares");
  const lugar = new Map(orden.slice(0, 8).map((id, i) => [id, i + 1]));
  const serie = (a: string, b: string): Serie => (lugar.get(a)! < lugar.get(b)! ? { alto: a, bajo: b } : { alto: b, bajo: a });
  const pasan = { cuartos: [] as string[], semis: [] as string[], final: [] as string[] };
  const cuartos = [[1, 8], [2, 7], [3, 6], [4, 5]].map(([a, b]) => serie(orden[a! - 1]!, orden[b! - 1]!));
  for (const x of cuartos) pasan.cuartos.push(gana(x, "cuartos"));
  const vivos = [...pasan.cuartos].sort((a, b) => lugar.get(a)! - lugar.get(b)!);
  const semis = [serie(vivos[0]!, vivos[3]!), serie(vivos[1]!, vivos[2]!)];
  for (const x of semis) pasan.semis.push(gana(x, "semis"));
  const final = serie(pasan.semis[0]!, pasan.semis[1]!);
  const campeon = gana(final, "final");
  pasan.final.push(campeon);
  return { cuartos, semis, final, pasan, campeon };
}

// ─── Una serie a ida y vuelta ────────────────────────────────────────────────

/**
 * Quién pasa una serie a ida y vuelta según los goles de cada uno en el
 * global. Devuelve `null` cuando la regla manda a prórroga y penales
 * (Champions siempre; Liga MX solo en la final). `empateAlMejor`: empate
 * global = pasa `alto` (cuartos y semis de la Liga MX).
 */
export function ganaSerie(serie: Serie, golesAlto: number, golesBajo: number, empateAlMejor: boolean): string | null {
  if (golesAlto > golesBajo) return serie.alto;
  if (golesBajo > golesAlto) return serie.bajo;
  return empateAlMejor ? serie.alto : null;
}

/** Regla de desempate de cada ronda. */
export const empateAlMejor = (liga: "champions" | "liga-mx", ronda: RondaFutbol) => liga === "liga-mx" && ronda !== "final";
