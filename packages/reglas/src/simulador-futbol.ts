/**
 * JAFFETT23 · El simulador de la Champions: tu escenario
 * ---------------------------------------------------------------------------
 * Lo que la pantalla (app y web) hace con la simulación guardada (077):
 * - Cada partido pendiente de la fase de liga lo decides tú (gana el local,
 *   empate o gana la visita) o, si no, tu quiniela y luego el favorito del
 *   proveedor o de Fuerza 23 (D6 del doc 65). Nunca la línea ni Pronos.
 * - Los goles (D4): tu marcador de la quiniela si dice lo mismo que elegiste;
 *   si no, 1–0, 1–1 o 0–1, marcados como «supuesto».
 * - Con eso, la tabla de 36 con los desempates oficiales (`tablaFutbol`) y la
 *   llave del Anexo B (`llaveChampions`). El sorteo del playoff se cambia con
 *   ⇄ (artefacto 68 A «Parejas con ⇄»); los de octavos y mitades se quedan
 *   como los fije la UEFA cuando los publique (`sorteosCompatibles`).
 * - Cada serie de la llave la decides tú (el mejor de la tabla o el otro) o,
 *   si no, el de más Fuerza 23.
 * - Todo viaja en el enlace `?e=` (`codificarFutbol`); nada se guarda.
 * Decidido el 15 de diciembre de 2026 (doc 65) y elegido el 16 (artefacto 68).
 * Paso 5, 18 de diciembre de 2026.
 */
import { liguillaMx, llaveChampions, sorteosCompatibles, SORTEO_SIN_CAMBIOS, cuadroChampions, type RondaFutbol, type SorteoChampions } from "./eliminatorias-futbol.ts";
import type { SimEquipoFutbol, SimPartidoFutbol } from "./simulacion-futbol.ts";
import { tablaFutbol, type Criterio, type FilaFutbol, type PartidoTabla } from "./tabla-futbol.ts";

export type ResultadoFutbol = "L" | "E" | "V";
export type FuenteFutbol = "tu" | "quiniela" | "proveedor" | "fuerza";

export type PendienteSimFutbol = {
  partido: number; local: string; visita: string; inicia_en: string; jornada: number; nombre: string;
  fuente: "proveedor" | "fuerza"; prob: { local: number; empate: number; visita: number }; lambda: [number, number];
};
export type LlavePublicada = { partido: number; local: string; visita: string; inicia_en: string; nombre: string; gl: number | null; gv: number | null; penales: string | null };

/** Lo que guarda la ingesta en liga_datos (077) y devuelve `simulador_futbol(p_liga)`. */
export type DatosSimFutbol = {
  formato: Criterio; vueltas: number; calculado_en: string;
  jugados: [string, string, number, number][];
  pendientes: PendienteSimFutbol[];
  fuerza: Record<string, number>;
  llave: LlavePublicada[];
  equipos: Record<string, SimEquipoFutbol>;
  partidos: SimPartidoFutbol[];
};

export type LadoSerie = "alto" | "bajo";
export type EscenarioFutbol = { partidos: Record<number, ResultadoFutbol>; sorteo: boolean[]; llave: Record<string, LadoSerie> };
export const escenarioFutbolVacio = (): EscenarioFutbol => ({ partidos: {}, sorteo: [false, false, false, false], llave: {} });

/** Tu quiniela de los pendientes: [local, visita] por id de partido. */
export type QuinielaFutbol = Record<number, readonly [number, number]>;
export type DecisionFutbol = { resultado: ResultadoFutbol; gl: number; gv: number; fuente: FuenteFutbol; supuesto: boolean };

const deMarcador = (gl: number, gv: number): ResultadoFutbol => (gl > gv ? "L" : gl < gv ? "V" : "E");
const SUPUESTO: Record<ResultadoFutbol, [number, number]> = { L: [1, 0], E: [1, 1], V: [0, 1] };

/** El más probable de los tres; en empate de probabilidades, el local. */
export function favoritoFutbol(prob: PendienteSimFutbol["prob"]): ResultadoFutbol {
  if (prob.local >= prob.empate && prob.local >= prob.visita) return "L";
  return prob.visita >= prob.empate ? "V" : "E";
}

/** Quién gana un pendiente: lo tuyo, luego tu quiniela, luego el proveedor o Fuerza 23. */
export function decidirFutbol(p: PendienteSimFutbol, esc: EscenarioFutbol, quiniela: QuinielaFutbol = {}): DecisionFutbol {
  const q = quiniela[p.partido];
  const tuyo = esc.partidos[p.partido];
  if (tuyo) {
    if (q && deMarcador(q[0], q[1]) === tuyo) return { resultado: tuyo, gl: q[0], gv: q[1], fuente: "tu", supuesto: false };
    const [gl, gv] = SUPUESTO[tuyo];
    return { resultado: tuyo, gl, gv, fuente: "tu", supuesto: true };
  }
  if (q) return { resultado: deMarcador(q[0], q[1]), gl: q[0], gv: q[1], fuente: "quiniela", supuesto: false };
  const r = favoritoFutbol(p.prob);
  const [gl, gv] = SUPUESTO[r];
  return { resultado: r, gl, gv, fuente: p.fuente, supuesto: true };
}

/** Un toque elige; el mismo toque otra vez regresa a lo automático. */
export function tocarFutbol(esc: EscenarioFutbol, partido: number, r: ResultadoFutbol): EscenarioFutbol {
  const partidos = { ...esc.partidos };
  if (partidos[partido] === r) delete partidos[partido]; else partidos[partido] = r;
  return { ...esc, partidos };
}
/** ⇄: cambia el sorteo de un bloque del playoff (0 = 9/10, 1 = 11/12, 2 = 13/14, 3 = 15/16). */
export function tocarSorteo(esc: EscenarioFutbol, bloque: number): EscenarioFutbol {
  const sorteo = [...esc.sorteo];
  sorteo[bloque] = !sorteo[bloque];
  return { ...esc, sorteo };
}
export function tocarSerie(esc: EscenarioFutbol, clave: string, lado: LadoSerie): EscenarioFutbol {
  const llave = { ...esc.llave };
  if (llave[clave] === lado) delete llave[clave]; else llave[clave] = lado;
  return { ...esc, llave };
}

export type SerieResuelta = {
  clave: string; ronda: RondaFutbol; alto: string; bajo: string; ganador: string; elegida: boolean;
  /** De qué serie llega cada equipo (para las líneas de la llave). El de la tabla, sin origen. */
  de: Partial<Record<string, string>>;
};
export type ResueltoChampions = {
  tabla: FilaFutbol[];
  orden: string[];
  decisiones: Record<number, DecisionFutbol>;
  sorteo: SorteoChampions;
  /** La UEFA ya publicó cruces de la llave: manda su sorteo y el ⇄ no aplica. */
  sorteoFijo: boolean;
  series: SerieResuelta[];
  campeon: string;
};

export const RONDAS_CHAMPIONS: RondaFutbol[] = ["playoff", "octavos", "cuartos", "semis", "final"];
const CUANTAS: Record<RondaFutbol, number> = { playoff: 8, octavos: 8, cuartos: 4, semis: 2, final: 1 };
/** Las 23 claves en orden fijo: playoff-0…7, octavos-0…7, cuartos-0…3, semis-0…1, final. */
export const CLAVES_CHAMPIONS: string[] = RONDAS_CHAMPIONS.flatMap((r) => (r === "final" ? ["final"] : Array.from({ length: CUANTAS[r] }, (_, i) => `${r}-${i}`)));

export function resolverChampions(ids: string[], datos: Pick<DatosSimFutbol, "jugados" | "pendientes" | "fuerza" | "llave">, esc: EscenarioFutbol, quiniela: QuinielaFutbol = {}): ResueltoChampions {
  const decisiones: Record<number, DecisionFutbol> = {};
  const partidos: PartidoTabla[] = datos.jugados.map(([local, visita, gl, gv]) => ({ local, visita, gl, gv }));
  for (const p of datos.pendientes) {
    const d = decidirFutbol(p, esc, quiniela);
    decisiones[p.partido] = d;
    partidos.push({ local: p.local, visita: p.visita, gl: d.gl, gv: d.gv });
  }
  const tabla = tablaFutbol(ids, partidos, "champions");
  const orden = tabla.map((f) => f.id);

  // El sorteo: el de la UEFA si ya lo publicó (un solo sorteo compatible); si no, el tuyo.
  const publicados = datos.llave.map((x) => [x.local, x.visita] as [string, string]);
  const compatibles = publicados.length ? sorteosCompatibles(orden, publicados) : [];
  const sorteoFijo = compatibles.length > 0;
  const sorteo: SorteoChampions = compatibles[0] ?? { ...SORTEO_SIN_CAMBIOS, playoff: SORTEO_SIN_CAMBIOS.playoff.map((b, i) => b !== !!esc.sorteo[i]) };

  const elo = (id: string) => datos.fuerza[id] ?? 1500;
  const cuenta: Record<RondaFutbol, number> = { playoff: 0, octavos: 0, cuartos: 0, semis: 0, final: 0 };
  const series: SerieResuelta[] = [];
  const llave = llaveChampions(orden, sorteo, (s, r) => {
    const clave = r === "final" ? "final" : `${r}-${cuenta[r]++}`;
    const elegido = esc.llave[clave];
    const ganador = elegido ? s[elegido] : elo(s.bajo) > elo(s.alto) ? s.bajo : s.alto;
    series.push({ clave, ronda: r, alto: s.alto, bajo: s.bajo, ganador, elegida: !!elegido, de: {} });
    return ganador;
  });

  // De dónde llega cada uno: octavos desde su cruce del playoff; después, desde la serie que ganó.
  const cuadro = cuadroChampions(sorteo);
  for (const s of series) {
    if (s.ronda === "playoff") continue;
    if (s.ronda === "octavos") {
      const i = Number(s.clave.split("-")[1]);
      s.de[s.bajo] = `playoff-${cuadro.octavos[i]![1]}`;
      continue;
    }
    const antes = RONDAS_CHAMPIONS[RONDAS_CHAMPIONS.indexOf(s.ronda) - 1]!;
    for (const id of [s.alto, s.bajo]) {
      const de = series.find((x) => x.ronda === antes && x.ganador === id);
      if (de) s.de[id] = de.clave;
    }
  }
  return { tabla, orden, decisiones, sorteo, sorteoFijo, series, campeon: llave.campeon };
}

// ─── La Liga MX: tabla de 18 y Liguilla con re-siembra ──────────────────────
// Paso 5 de la Liga MX (21 de diciembre de 2026; artefacto 68: fila A y Liguilla A «Se reordena»).
// Los ocho primeros van directo a cuartos (1–8, 2–7, 3–6, 4–5); en semis el mejor que queda contra
// el peor. Sin sorteo. Cada serie la decides tú o, si no, el de más Fuerza 23; en cuartos y semis
// el empate global pasa al mejor de la tabla, así que con Fuerza 23 igualada gana el de arriba.

export const CLAVES_LIGUILLA: string[] = ["cuartos-0", "cuartos-1", "cuartos-2", "cuartos-3", "semis-0", "semis-1", "final"];

export type ResueltoLigaMx = {
  tabla: FilaFutbol[];
  orden: string[];
  decisiones: Record<number, DecisionFutbol>;
  series: SerieResuelta[];
  /** Las semifinales tras la re-siembra, en lugares de la tabla: [[mejor, peor], [2.º mejor, 3.º]]. */
  reorden: [number, number][];
  campeon: string;
};

export function resolverLigaMx(ids: string[], datos: Pick<DatosSimFutbol, "jugados" | "pendientes" | "fuerza">, esc: EscenarioFutbol, quiniela: QuinielaFutbol = {}): ResueltoLigaMx {
  const decisiones: Record<number, DecisionFutbol> = {};
  const partidos: PartidoTabla[] = datos.jugados.map(([local, visita, gl, gv]) => ({ local, visita, gl, gv }));
  for (const p of datos.pendientes) {
    const d = decidirFutbol(p, esc, quiniela);
    decisiones[p.partido] = d;
    partidos.push({ local: p.local, visita: p.visita, gl: d.gl, gv: d.gv });
  }
  const tabla = tablaFutbol(ids, partidos, "liga-mx");
  const orden = tabla.map((f) => f.id);
  const elo = (id: string) => datos.fuerza[id] ?? 1500;
  const cuenta: Record<RondaFutbol, number> = { playoff: 0, octavos: 0, cuartos: 0, semis: 0, final: 0 };
  const series: SerieResuelta[] = [];
  const L = liguillaMx(orden, (x, r) => {
    const clave = r === "final" ? "final" : `${r}-${cuenta[r]++}`;
    const elegido = esc.llave[clave];
    const ganador = elegido ? x[elegido] : elo(x.bajo) > elo(x.alto) ? x.bajo : x.alto;
    series.push({ clave, ronda: r, alto: x.alto, bajo: x.bajo, ganador, elegida: !!elegido, de: {} });
    return ganador;
  });
  for (const x of series) {
    if (x.ronda === "cuartos") continue;
    const antes: RondaFutbol = x.ronda === "semis" ? "cuartos" : "semis";
    for (const id of [x.alto, x.bajo]) {
      const de = series.find((y) => y.ronda === antes && y.ganador === id);
      if (de) x.de[id] = de.clave;
    }
  }
  const lugar = (id: string) => orden.indexOf(id) + 1;
  const reorden = L.semis.map((x) => [lugar(x.alto), lugar(x.bajo)] as [number, number]);
  return { tabla, orden, decisiones, series, reorden, campeon: L.campeon };
}

// ─── El enlace ───────────────────────────────────────────────────────────────
// `<partidos>.<sorteo>.<llave>`: un carácter por pendiente en el orden guardado
// (0 nada, L, E, V), un dígito hexadecimal con los cuatro ⇄ del playoff y un
// carácter por serie en CLAVES_CHAMPIONS (0 nada, a alto, b bajo). Los ceros
// del final se recortan. Lo que no se entiende se ignora.

export function codificarFutbol(pendientes: Pick<PendienteSimFutbol, "partido">[], esc: EscenarioFutbol, claves: string[] = CLAVES_CHAMPIONS): string {
  const recorta = (s: string) => s.replace(/0+$/, "");
  const p = recorta(pendientes.map((x) => esc.partidos[x.partido] ?? "0").join(""));
  const s = esc.sorteo.reduce((n, b, i) => n | (b ? 1 << i : 0), 0).toString(16);
  const l = recorta(claves.map((k) => (esc.llave[k] === "alto" ? "a" : esc.llave[k] === "bajo" ? "b" : "0")).join(""));
  return `${p}.${s === "0" ? "" : s}.${l}`.replace(/\.+$/, "");
}

export function leerFutbol(texto: string | null | undefined, pendientes: Pick<PendienteSimFutbol, "partido">[], claves: string[] = CLAVES_CHAMPIONS): EscenarioFutbol {
  const esc = escenarioFutbolVacio();
  if (!texto || texto.length > 400) return esc;
  const [p = "", s = "", l = ""] = texto.split(".");
  [...p].forEach((c, i) => { const x = pendientes[i]; if (x && (c === "L" || c === "E" || c === "V")) esc.partidos[x.partido] = c; });
  const n = /^[0-9a-f]$/.test(s) ? parseInt(s, 16) : 0;
  esc.sorteo = [0, 1, 2, 3].map((i) => !!((n >> i) & 1));
  [...l].forEach((c, i) => { const k = claves[i]; if (k && (c === "a" || c === "b")) esc.llave[k] = c === "a" ? "alto" : "bajo"; });
  return esc;
}

/** «Jornada 7» → 7. */
export const numeroJornada = (nombre: string): number => Number(/(\d+)/.exec(nombre)?.[1] ?? 0);
