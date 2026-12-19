/**
 * JAFFETT23 · El escenario del simulador de postemporada de la NFL
 * ---------------------------------------------------------------------------
 * Función pura. La usan la app y la web (decidido el 14 de diciembre de 2026,
 * docs/etapa-6/decisiones.md §9). El servidor ya dejó la simulación de
 * referencia (072 + ingesta/simulacion.ts); aquí se arma, en el aparato, el
 * escenario de cada quien:
 *
 * - Cada partido pendiente lo decide, en este orden (D3/D4): lo que tocó la
 *   persona → su quiniela → Fuerza 23 (el favorito). En la NFL no hay
 *   probabilidad del proveedor, y la línea del mercado nunca llega aquí.
 * - Con eso se siembra con los desempates oficiales (`sembrarNfl`) y se arma
 *   la llave: cada cruce lo decide la persona o, si no, el favorito de
 *   Fuerza 23 con la ventaja de local (el Super Bowl es en campo neutral).
 * - El escenario se comparte por enlace (D6): vive en la dirección, sin cuenta
 *   y sin guardar nada en la base. Ver `codificarEscenario`.
 *
 * Los porcentajes que se enseñan («Clasifica», el Medidor) son los de las
 * 10,000 temporadas del servidor: no cambian con lo que se elija.
 */
import { FUERZA_NFL, probabilidadLocal } from "./fuerza.ts";
import { llaveNfl, sembrarNfl, type Conferencia, type Cruce, type EquipoNfl, type LlaveNfl, type ResultadoNfl, type SiembraNfl } from "./postemporada-nfl.ts";
import type { SimulacionEquipo, SimulacionPartido } from "./simulacion-nfl.ts";

export type PendienteSimulador = { partido: number; local: string; visita: string; inicia_en: string; jornada: number; nombre: string; prob: number };

/** Lo que guarda la ingesta en `liga_datos` (tipo `simulacion`), sin la huella. */
export type DatosSimulador = {
  calculado_en: string;
  vueltas: number;
  fuerza: Record<string, number>;
  jugados: [string, string, number, number][];
  pendientes: PendienteSimulador[];
  equipos: Record<string, SimulacionEquipo>;
  partidos: SimulacionPartido[];
};

/** Un equipo como lo da `simulador_nfl()`: su prenda y su división. */
export type EquipoSimulador = { id: string; abrev: string; nombre: string; corto: string; c1: string | null; c2: string | null; patron: string | null; division: string };

/** El ganador elegido: el id de un equipo o `EMPATE`. */
export const EMPATE = "E";
export type LadoCruce = "local" | "visita";
export type Escenario = { partidos: Record<number, string>; llave: Record<string, LadoCruce> };
export const escenarioVacio = (): Escenario => ({ partidos: {}, llave: {} });

/** Tu quiniela de los partidos pendientes: [local, visita] por id de partido. */
export type QuinielaSimulador = Record<number, readonly [number, number]>;
export type Fuente = "tu" | "quiniela" | "fuerza";
export type Decision = { ganador: string | null; fuente: Fuente };

export function equiposConConferencia(equipos: Pick<EquipoSimulador, "id" | "division">[]): EquipoNfl[] {
  return equipos.map((e) => ({ id: e.id, division: e.division, conferencia: e.division.slice(0, 3) as Conferencia }));
}

/** Quién gana un pendiente: lo tuyo, luego tu quiniela, luego Fuerza 23. */
export function decidir(p: PendienteSimulador, esc: Escenario, quiniela: QuinielaSimulador = {}): Decision {
  const tuyo = esc.partidos[p.partido];
  if (tuyo === EMPATE) return { ganador: null, fuente: "tu" };
  if (tuyo === p.local || tuyo === p.visita) return { ganador: tuyo, fuente: "tu" };
  const q = quiniela[p.partido];
  if (q) return { ganador: q[0] > q[1] ? p.local : q[1] > q[0] ? p.visita : null, fuente: "quiniela" };
  return { ganador: p.prob >= 0.5 ? p.local : p.visita, fuente: "fuerza" };
}

/** Lo que elige un toque: el mismo equipo otra vez lo regresa a lo automático. */
export function tocar(esc: Escenario, partido: number, eleccion: string): Escenario {
  const partidos = { ...esc.partidos };
  if (partidos[partido] === eleccion) delete partidos[partido]; else partidos[partido] = eleccion;
  return { ...esc, partidos };
}

export function tocarCruce(esc: Escenario, clave: string, lado: LadoCruce): Escenario {
  const llave = { ...esc.llave };
  if (llave[clave] === lado) delete llave[clave]; else llave[clave] = lado;
  return { ...esc, llave };
}

export type Resuelto = { siembra: SiembraNfl; llave: LlaveNfl; decisiones: Record<number, Decision>; ladoDe: Record<string, LadoCruce> };

/** El escenario completo: cada pendiente decidido, la siembra y la llave. */
export function resolverSimulador(equipos: EquipoNfl[], datos: Pick<DatosSimulador, "jugados" | "pendientes" | "fuerza">, esc: Escenario, quiniela: QuinielaSimulador = {}): Resuelto {
  const decisiones: Record<number, Decision> = {};
  const resultados: ResultadoNfl[] = datos.jugados.map(([local, visita, pl, pv]) => ({
    local, visita, puntosLocal: pl, puntosVisita: pv, ganador: pl > pv ? local : pv > pl ? visita : null,
  }));
  for (const p of datos.pendientes) {
    const d = decidir(p, esc, quiniela);
    decisiones[p.partido] = d;
    resultados.push({ local: p.local, visita: p.visita, ganador: d.ganador });
  }
  const siembra = sembrarNfl(equipos, resultados);
  const elo = (id: string) => datos.fuerza[id] ?? FUERZA_NFL.base;
  const ladoDe: Record<string, LadoCruce> = {};
  const llave = llaveNfl(siembra, (c: Omit<Cruce, "ganador">) => {
    const elegido = esc.llave[c.clave];
    const g = elegido ? (elegido === "local" ? c.local : c.visita) : favoritoCruce(c, elo);
    ladoDe[c.clave] = g === c.local ? "local" : "visita";
    return g;
  });
  return { siembra, llave, decisiones, ladoDe };
}

/**
 * De dónde llega cada equipo a su cruce (la llave vertical, artefacto 76, 18 dic 2026): la clave
 * del cruce que ganó en la ronda anterior, o `<conf>-bye` para el 1 que descansó. Los Comodines no
 * tienen origen. Con eso se dibujan las líneas, aun cuando la re-siembra cruza los caminos.
 */
export function origenesLlave(llave: Pick<LlaveNfl, "cruces">): Record<string, Record<string, string>> {
  const previa: Record<string, Cruce["ronda"]> = { divisional: "comodines", conferencia: "divisional", super_bowl: "conferencia" };
  const salida: Record<string, Record<string, string>> = {};
  for (const c of llave.cruces) {
    const antes = previa[c.ronda];
    if (!antes) continue;
    const o: Record<string, string> = {};
    for (const id of [c.local, c.visita]) {
      const de = llave.cruces.find((x) => x.ronda === antes && x.ganador === id);
      o[id] = de ? de.clave : `${c.clave.slice(0, 3)}-bye`;
    }
    salida[c.clave] = o;
  }
  return salida;
}

/** El favorito de Fuerza 23 en un cruce de postemporada (el Super Bowl, sin local). */
export function favoritoCruce(c: Pick<Cruce, "ronda" | "local" | "visita">, elo: (id: string) => number): string {
  const p = c.ronda === "super_bowl" ? probabilidadLocal(elo(c.local), elo(c.visita), { ...FUERZA_NFL, local: 0 }) : probabilidadLocal(elo(c.local), elo(c.visita));
  return p >= 0.5 ? c.local : c.visita;
}

/** «Semana 15» → 15. */
export const numeroSemana = (nombre: string) => Number(nombre.match(/(\d+)\s*$/)?.[1] ?? 0);

/** La semana que se está jugando: la primera con partidos pendientes. */
export function semanaActual(pendientes: Pick<PendienteSimulador, "nombre">[]): number | null {
  let min: number | null = null;
  for (const p of pendientes) { const n = numeroSemana(p.nombre); if (n && (min == null || n < min)) min = n; }
  return min;
}

/** Los índices (en `pendientes` y en `partidos` de la simulación) de una semana. */
export const indicesDeSemana = (pendientes: Pick<PendienteSimulador, "nombre">[], semana: number) =>
  pendientes.flatMap((p, i) => (numeroSemana(p.nombre) === semana ? [i] : []));

// ── El enlace ───────────────────────────────────────────────────────────────
//
// `e=<desde>.<partidos>.<llave>`:
//   desde     el id del primer pendiente, en base 36;
//   partidos  dos bits por id desde ahí (0 nada, 1 local, 2 visita, 3 empate),
//             tres ids por carácter en base 64 de URL;
//   llave     los 13 cruces en orden fijo, dos bits cada uno (0 favorito,
//             1 local, 2 visita), tres por carácter.
// Se guarda el ganador de TODOS los pendientes (también los rellenos), para que
// quien lo abra vea exactamente lo mismo. Al abrirlo, un partido que ya se
// jugó lo decide la realidad: el enlace solo toca los que siguen pendientes.

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export const CRUCES = ["AFC-c1", "AFC-c2", "AFC-c3", "NFC-c1", "NFC-c2", "NFC-c3", "AFC-d1", "AFC-d2", "NFC-d1", "NFC-d2", "AFC-f", "NFC-f", "sb"] as const;
const MAXIMO_ENLACE = 400;

const empacar = (codigos: number[]) => {
  let s = "";
  for (let i = 0; i < codigos.length; i += 3) s += B64[(codigos[i] ?? 0) * 16 + (codigos[i + 1] ?? 0) * 4 + (codigos[i + 2] ?? 0)];
  return s;
};
const desempacar = (s: string): number[] | null => {
  const out: number[] = [];
  for (const ch of s) {
    const v = B64.indexOf(ch);
    if (v < 0) return null;
    out.push(v >> 4, (v >> 2) & 3, v & 3);
  }
  return out;
};

export function codificarEscenario(pendientes: PendienteSimulador[], resuelto: Pick<Resuelto, "decisiones" | "ladoDe">): string {
  if (pendientes.length === 0) return `0..${empacar(CRUCES.map((c) => (resuelto.ladoDe[c] === "visita" ? 2 : 1)))}`;
  const ids = pendientes.map((p) => p.partido);
  const desde = Math.min(...ids), hasta = Math.max(...ids);
  const codigos = new Array<number>(hasta - desde + 1).fill(0);
  for (const p of pendientes) {
    const d = resuelto.decisiones[p.partido];
    if (!d) continue;
    codigos[p.partido - desde] = d.ganador == null ? 3 : d.ganador === p.local ? 1 : 2;
  }
  const llave = CRUCES.map((c) => (resuelto.ladoDe[c] === "visita" ? 2 : resuelto.ladoDe[c] === "local" ? 1 : 0));
  return `${desde.toString(36)}.${empacar(codigos)}.${empacar(llave)}`;
}

/** Lee un enlace contra los pendientes de HOY. Lo que no se entiende se ignora: nunca truena. */
export function leerEscenario(texto: string | null | undefined, pendientes: Pick<PendienteSimulador, "partido" | "local" | "visita">[]): Escenario {
  const esc = escenarioVacio();
  if (!texto || texto.length > MAXIMO_ENLACE) return esc;
  const [d, p = "", l = ""] = texto.split(".");
  const desde = parseInt(d ?? "", 36);
  const codigos = desempacar(p);
  if (Number.isFinite(desde) && codigos) {
    for (const x of pendientes) {
      const c = codigos[x.partido - desde];
      if (c === 1) esc.partidos[x.partido] = x.local;
      else if (c === 2) esc.partidos[x.partido] = x.visita;
      else if (c === 3) esc.partidos[x.partido] = EMPATE;
    }
  }
  const llave = desempacar(l);
  if (llave) CRUCES.forEach((c, i) => { const v = llave[i]; if (v === 1) esc.llave[c] = "local"; else if (v === 2) esc.llave[c] = "visita"; });
  return esc;
}

/** «10-4» o «9-4-1». */
export const marcaTexto = (m: { g: number; p: number; e: number } | undefined) => (m ? (m.e ? `${m.g}-${m.p}-${m.e}` : `${m.g}-${m.p}`) : "0-0");

/** «>99 %», «<1 %» o el entero. */
export function porcentajeTexto(x: number | undefined): string {
  const v = (x ?? 0) * 100;
  return v >= 99.5 ? ">99 %" : v < 0.5 ? "<1 %" : `${Math.round(v)} %`;
}
