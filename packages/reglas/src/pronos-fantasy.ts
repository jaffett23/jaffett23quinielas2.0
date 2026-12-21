/**
 * Pronos juega Fantasy (doc 85, D1–D10 validadas por Braulio el 21 dic 2026, 17:37 CDMX).
 *
 * Pronos arma su plantilla con las mismas reglas que cualquiera (11 + 3, 150 fijo, 3 por
 * equipo, 2 cambios por jornada, sin Coin) y elige lo que **maximiza los puntos esperados**:
 *
 *   esperado = probabilidad de que juegue × puntos por partido jugado × ajuste por su partido
 *
 * - La probabilidad de que juegue sale de los minutos de los últimos partidos de su equipo, con
 *   más peso a los recientes. Una baja confirmada lo deja en 0. (Lo que más le costaba al
 *   Pronos sencillo del paso 1: los que su técnico rota.)
 * - Los puntos por partido jugado se encogen hacia la media de su posición cuando hay pocos
 *   partidos, para no enamorarse de un debut.
 * - El ajuste del partido usa la probabilidad del proveedor (gana · empata · pierde). **Nunca la
 *   línea del mercado**, que es solo para la quiniela.
 * - Los cambios se piensan a 3 jornadas (D4): entra un cambio solo si sube el esperado de las
 *   próximas tres por encima de un mínimo, y nunca más de 2.
 *
 * Es pura: no lee la base. La ingesta le pasa los candidatos y guarda lo que devuelve por una
 * función de la base que repite todas las validaciones (Postgres decide).
 */

import {
  FANTASY, POSICIONES, validarPlantilla,
  type JugadorPlantilla, type Plantilla, type Posicion,
} from "./fantasy.ts";

/* ── Los datos que recibe ───────────────────────────────────────────────── */

/** Un partido ya jugado por el equipo del jugador: sus minutos (0 = no jugó) y sus puntos. */
export type PartidoHistoria = { minutos: number; puntos: number };

/** El partido de su equipo en una jornada próxima; null si su equipo no juega esa jornada. */
export type PartidoProximo = {
  /** Probabilidades del proveedor desde el lado de SU equipo, en 0–1. null si no hay. */
  gana: number | null;
  empata: number | null;
  pierde: number | null;
  local: boolean;
} | null;

export type CandidatoPronos = JugadorPlantilla & {
  /** Los partidos de su equipo en la edición, del más viejo al más nuevo. */
  historia: PartidoHistoria[];
  /** La jornada que viene y las dos siguientes (puede traer menos). */
  proximos: PartidoProximo[];
  /** Baja confirmada para la jornada que viene (lesión o sanción del proveedor). */
  baja?: boolean;
};

/* ── Las perillas ───────────────────────────────────────────────────────── */

export const PRONOS_FANTASY = {
  /** Cuántos partidos recientes miran la probabilidad de jugar y los puntos. */
  ventana: 8,
  /** Peso de cada partido hacia atrás (el último pesa 1, el anterior esto, …). */
  memoria: 0.6,
  /** Partidos «virtuales» con los que la probabilidad de jugar empieza en `pJuegaSinDatos`. */
  previoJuega: 1,
  pJuegaSinDatos: 0.3,
  /** Si no jugó el último partido de su equipo, su probabilidad se multiplica por esto. */
  siFaltoElUltimo: 0.25,
  /** Partidos «virtuales» con la media de su posición que encogen sus puntos por partido. */
  previoPuntos: 3,
  /** Cuánto mueve el partido (gana − pierde, de −1 a 1) los puntos de cada posición. */
  ajuste: { POR: 0.5, DEF: 0.5, MED: 0.35, DEL: 0.35 } as Record<Posicion, number>,
  /** Sin probabilidad del proveedor: un poco por la localía y nada más. */
  localia: 0.06,
  /** Peso de cada jornada en el horizonte de los cambios (D4: las próximas 3). */
  horizonte: [1, 0.6, 0.35] as readonly number[],
  /** Lo mínimo que debe subir el esperado ponderado para gastar un cambio. */
  gananciaMinima: 0.5,
  /** Cuánto se cree el valor de la banca (entra cuando un titular no juega; no siempre cabe en la formación). */
  pesoBanca: 0.8,
  /** Candidatos por posición que mira el optimizador (los mejores y los más baratos). */
  porPosicion: 40,
  baratosPorPosicion: 8,
} as const;

/* ── El esperado de cada jugador ───────────────────────────────────────── */

function pesos(n: number): number[] {
  // El último partido pesa 1; hacia atrás, memoria^k.
  return Array.from({ length: n }, (_, i) => PRONOS_FANTASY.memoria ** (n - 1 - i));
}

/** Probabilidad de que juegue su próximo partido (0–1). */
export function probabilidadDeJugar(historia: PartidoHistoria[]): number {
  const h = historia.slice(-PRONOS_FANTASY.ventana);
  const w = pesos(h.length);
  const a = PRONOS_FANTASY.previoJuega;
  const jugo = h.reduce((s, x, i) => s + (x.minutos > 0 ? w[i]! : 0), 0);
  const total = w.reduce((s, x) => s + x, 0);
  const p = (jugo + a * PRONOS_FANTASY.pJuegaSinDatos) / (total + a);
  // No jugó el último partido de su equipo: lesión, sanción o rotación. Pesa más que el promedio.
  const ultimo = h.at(-1);
  return ultimo && ultimo.minutos <= 0 ? p * PRONOS_FANTASY.siFaltoElUltimo : p;
}

/** Puntos por partido cuando juega, encogidos hacia la media de su posición. */
export function puntosPorPartido(historia: PartidoHistoria[], mediaPosicion: number): number {
  const h = historia.slice(-PRONOS_FANTASY.ventana * 2).filter((x) => x.minutos > 0);
  const k = PRONOS_FANTASY.previoPuntos;
  const suma = h.reduce((s, x) => s + x.puntos, 0);
  return (suma + k * mediaPosicion) / (h.length + k);
}

/** Cuánto multiplica su partido: más si su equipo es favorito, menos si no. */
export function ajustePartido(pos: Posicion, p: NonNullable<PartidoProximo>): number {
  const { ajuste, localia } = PRONOS_FANTASY;
  if (p.gana == null || p.pierde == null) return 1 + (p.local ? localia : -localia);
  const m = 1 + ajuste[pos] * (p.gana - p.pierde);
  return Math.min(1.5, Math.max(0.5, m));
}

/** La media de puntos por partido jugado de cada posición, para encoger a los de pocos datos. */
export function mediasPorPosicion(candidatos: CandidatoPronos[]): Record<Posicion, number> {
  const r = { POR: 0, DEF: 0, MED: 0, DEL: 0 } as Record<Posicion, number>;
  for (const pos of POSICIONES) {
    const jugados = candidatos.filter((c) => c.posicion === pos).flatMap((c) => c.historia.filter((x) => x.minutos > 0));
    r[pos] = jugados.length ? jugados.reduce((s, x) => s + x.puntos, 0) / jugados.length : 0;
  }
  return r;
}

/** Lo que el optimizador necesita de cada candidato en cada jornada del horizonte. */
export type Esperado = {
  /** Puntos esperados (ya multiplicados por la probabilidad de jugar). */
  puntos: number[];
  /** Probabilidad de que juegue (0 si su equipo no juega o está de baja). */
  juega: number[];
};

/** El esperado de cada candidato en cada jornada del horizonte (índice 0 = la que viene). */
export function esperados(candidatos: CandidatoPronos[]): Map<number, Esperado> {
  const medias = mediasPorPosicion(candidatos);
  const n = PRONOS_FANTASY.horizonte.length;
  const r = new Map<number, Esperado>();
  for (const c of candidatos) {
    const pj = probabilidadDeJugar(c.historia);
    const ppp = Math.max(0, puntosPorPartido(c.historia, medias[c.posicion]));
    const juega = Array.from({ length: n }, (_, h) => (!c.proximos[h] || (h === 0 && c.baja) ? 0 : pj));
    r.set(c.id, { juega, puntos: juega.map((x, h) => (x ? x * ppp * ajustePartido(c.posicion, c.proximos[h]!) : 0)) });
  }
  return r;
}

/* ── El valor de una plantilla ─────────────────────────────────────────── */

/**
 * Los mejores once de 14 para una jornada: el mejor portero, los mínimos de cada línea con
 * sus mejores, y el resto con los mejores que quepan bajo los máximos. Con mínimos y máximos
 * por línea, tomar así es óptimo.
 */
export function mejorOnce(ids: number[], pos: Map<number, Posicion>, valor: (id: number) => number): number[] | null {
  const por: Record<Posicion, number[]> = { POR: [], DEF: [], MED: [], DEL: [] };
  for (const id of ids) por[pos.get(id)!].push(id);
  for (const p of POSICIONES) por[p].sort((a, b) => valor(b) - valor(a) || a - b);
  const once: number[] = [];
  const usados: Record<Posicion, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  for (const p of POSICIONES) {
    const min = FANTASY.formacion[p][0];
    if (por[p].length < min) return null;
    once.push(...por[p].slice(0, min)); usados[p] = min;
  }
  const resto = POSICIONES.flatMap((p) => por[p].slice(usados[p]).map((id) => ({ id, p })))
    .sort((a, b) => valor(b.id) - valor(a.id) || a.id - b.id);
  for (const { id, p } of resto) {
    if (once.length === FANTASY.titulares) break;
    if (usados[p] < FANTASY.formacion[p][1]) { once.push(id); usados[p]++; }
  }
  return once.length === FANTASY.titulares ? once : null;
}

/**
 * El valor de 14 jugadores en una jornada: los once, el capitán otra vez y la banca. La banca
 * vale por los titulares que se espera que no jueguen: el primero de la banca cubre la primera
 * ausencia, el segundo la segunda, y así.
 */
function valorJornada(ids: number[], pos: Map<number, Posicion>, e: Map<number, Esperado>, h: number): number {
  const v = (id: number) => e.get(id)?.puntos[h] ?? 0;
  const once = mejorOnce(ids, pos, v);
  if (!once) return -Infinity;
  const enOnce = new Set(once);
  const suma = once.reduce((s, id) => s + v(id), 0);
  const capitan = Math.max(...once.map(v));
  const faltan = once.reduce((s, id) => s + 1 - (e.get(id)?.juega[h] ?? 0), 0);
  const banca = ids.filter((id) => !enOnce.has(id)).sort((a, b) => v(b) - v(a) || a - b)
    .reduce((s, id, k) => s + Math.min(1, Math.max(0, faltan - k)) * v(id), 0);
  return suma + capitan + PRONOS_FANTASY.pesoBanca * banca;
}

/** El valor ponderado de 14 jugadores en las próximas jornadas. */
export function valorPlantilla(ids: number[], pos: Map<number, Posicion>, e: Map<number, Esperado>): number {
  return PRONOS_FANTASY.horizonte.reduce((s, w, h) => s + w * valorJornada(ids, pos, e, h), 0);
}

/* ── Armar y cambiar ───────────────────────────────────────────────────── */

type Contexto = {
  jugadores: Map<number, CandidatoPronos>;
  pos: Map<number, Posicion>;
  e: Map<number, Esperado>;
  presupuesto: number;
  tope: number;
};

/** Las 14 cumplen todo salvo la formación del once (que mejorOnce resuelve). */
function cabe(ids: number[], cx: Contexto): boolean {
  const costo = ids.reduce((s, id) => s + cx.jugadores.get(id)!.precio, 0);
  if (costo > cx.presupuesto + 1e-9) return false;
  const equipos = new Map<number, number>();
  let porteros = 0;
  for (const id of ids) {
    const j = cx.jugadores.get(id)!;
    equipos.set(j.equipo, (equipos.get(j.equipo) ?? 0) + 1);
    if (j.posicion === "POR") porteros++;
  }
  if (porteros > FANTASY.porterosEnPlantilla) return false;
  for (const n of equipos.values()) if (n > cx.tope) return false;
  return true;
}

function ponderado(id: number, cx: Contexto): number {
  const v = cx.e.get(id)?.puntos ?? [];
  return PRONOS_FANTASY.horizonte.reduce((s, w, h) => s + w * (v[h] ?? 0), 0);
}

/** Los candidatos que vale la pena mirar: los mejores de cada posición y los más baratos. */
function poda(cx: Contexto): number[] {
  const r = new Set<number>();
  for (const p of POSICIONES) {
    const de = [...cx.jugadores.values()].filter((j) => j.posicion === p);
    de.sort((a, b) => ponderado(b.id, cx) - ponderado(a.id, cx) || a.id - b.id)
      .slice(0, PRONOS_FANTASY.porPosicion).forEach((j) => r.add(j.id));
    de.sort((a, b) => a.precio - b.precio || ponderado(b.id, cx) - ponderado(a.id, cx) || a.id - b.id)
      .slice(0, PRONOS_FANTASY.baratosPorPosicion).forEach((j) => r.add(j.id));
  }
  return [...r].sort((a, b) => a - b);
}

/** El mejor cambio de uno (sale, entra) sobre estas 14, o null si ninguno mejora. */
function mejorCambio(ids: number[], pool: number[], cx: Contexto, fijos: Set<number> = new Set()) {
  const base = valorPlantilla(ids, cx.pos, cx.e);
  const dentro = new Set(ids);
  let mejor: { sale: number; entra: number; valor: number } | null = null;
  for (let i = 0; i < ids.length; i++) {
    if (fijos.has(ids[i]!)) continue;
    for (const entra of pool) {
      if (dentro.has(entra)) continue;
      const prueba = [...ids]; prueba[i] = entra;
      if (!cabe(prueba, cx)) continue;
      const v = valorPlantilla(prueba, cx.pos, cx.e);
      if (v > base + 1e-9 && (!mejor || v > mejor.valor + 1e-9)) mejor = { sale: ids[i]!, entra, valor: v };
    }
  }
  return mejor;
}

/** Una plantilla de arranque que cabe: la más barata posible con una formación 4-4-2. */
function arranque(pool: number[], cx: Contexto): number[] | null {
  const necesita: Record<Posicion, number> = { POR: 2, DEF: 5, MED: 4, DEL: 3 };
  const ids: number[] = [];
  const equipos = new Map<number, number>();
  for (const p of POSICIONES) {
    const de = pool.filter((id) => cx.pos.get(id) === p)
      .sort((a, b) => cx.jugadores.get(a)!.precio - cx.jugadores.get(b)!.precio || ponderado(b, cx) - ponderado(a, cx) || a - b);
    for (const id of de) {
      if (ids.filter((x) => cx.pos.get(x) === p).length === necesita[p]) break;
      const eq = cx.jugadores.get(id)!.equipo;
      if ((equipos.get(eq) ?? 0) >= cx.tope) continue;
      ids.push(id); equipos.set(eq, (equipos.get(eq) ?? 0) + 1);
    }
  }
  return ids.length === 14 && cabe(ids, cx) ? ids : null;
}

/** Ordena 14 en titulares, banca, capitán y vice para la jornada que viene. */
export function acomodar(ids: number[], pos: Map<number, Posicion>, e: Map<number, Esperado>): Plantilla {
  const v = (id: number) => e.get(id)?.puntos[0] ?? 0;
  const titulares = mejorOnce(ids, pos, v)!;
  const enOnce = new Set(titulares);
  // La banca entra en orden: primero el de más esperado.
  const banca = ids.filter((id) => !enOnce.has(id)).sort((a, b) => v(b) - v(a) || a - b);
  const porValor = [...titulares].sort((a, b) => v(b) - v(a) || a - b);
  const orden = (id: number) => POSICIONES.indexOf(pos.get(id)!);
  titulares.sort((a, b) => orden(a) - orden(b) || v(b) - v(a) || a - b);
  return { titulares, banca, capitan: porValor[0]!, vice: porValor[1]! };
}

export type DecisionPronos = {
  plantilla: Plantilla;
  /** Cuántos entran respecto a la plantilla anterior (0 si es la primera). */
  cambios: number;
  /** El esperado de la jornada que viene, ya acomodada. */
  esperado: number;
};

function contexto(candidatos: CandidatoPronos[], presupuesto: number, tope: number): Contexto {
  const jugadores = new Map(candidatos.map((c) => [c.id, c]));
  const pos = new Map(candidatos.map((c) => [c.id, c.posicion]));
  return { jugadores, pos, e: esperados(candidatos), presupuesto, tope };
}

function decision(ids: number[], cx: Contexto, cambios: number): DecisionPronos {
  const plantilla = acomodar(ids, cx.pos, cx.e);
  return { plantilla, cambios, esperado: valorJornada(ids, cx.pos, cx.e, 0) };
}

/**
 * La primera plantilla (antes de su primera jornada se cambia sin límite): arranca de la más
 * barata y sube con el mejor cambio de uno mientras mejore. Determinista.
 */
export function armarPlantilla(
  candidatos: CandidatoPronos[], presupuesto: number = FANTASY.presupuestoInicial, tope: number = FANTASY.porEquipo,
): DecisionPronos | null {
  const cx = contexto(candidatos, presupuesto, tope);
  const pool = poda(cx);
  let ids = arranque(pool, cx);
  if (!ids) return null;
  for (let paso = 0; paso < 200; paso++) {
    const c = mejorCambio(ids, pool, cx);
    if (!c) break;
    ids = ids.map((id) => (id === c.sale ? c.entra : id));
  }
  return decision(ids, cx, 0);
}

/**
 * La jornada siguiente: hasta 2 cambios (los gratis; Pronos nunca paga con Coin), cada uno solo
 * si sube el esperado ponderado de las próximas 3 jornadas al menos `gananciaMinima`. Un jugador
 * cuyo partido ya empezó (cerrado) no sale.
 */
export function cambiarPlantilla(
  candidatos: CandidatoPronos[], anterior: Plantilla, presupuesto: number = FANTASY.presupuestoInicial,
  tope: number = FANTASY.porEquipo, cerrados: Set<number> = new Set(),
): DecisionPronos {
  const cx = contexto(candidatos, presupuesto, tope);
  const pool = poda(cx).filter((id) => !cerrados.has(id));
  const ids = [...anterior.titulares, ...anterior.banca];
  // Quien ya no está entre los candidatos (dejó la liga) vale 0 y sale primero, aunque el
  // cambio gane poco: no tiene sentido guardarlo.
  const idos = ids.filter((id) => !cx.jugadores.has(id));
  for (const id of idos) {
    cx.jugadores.set(id, { id, posicion: "MED", equipo: -id, precio: 0, historia: [], proximos: [] });
    cx.pos.set(id, "MED"); cx.e.set(id, { puntos: PRONOS_FANTASY.horizonte.map(() => 0), juega: PRONOS_FANTASY.horizonte.map(() => 0) });
  }
  let vamos = ids;
  let usados = 0;
  for (const id of idos) {
    if (usados === FANTASY.cambiosGratis) break;
    const otros = new Set(vamos.filter((x) => x !== id));
    const c = mejorCambio(vamos, pool, cx, otros);
    if (!c) continue;
    vamos = vamos.map((x) => (x === c.sale ? c.entra : x)); usados++;
  }
  const antes = valorPlantilla(vamos, cx.pos, cx.e);
  const desde = vamos;
  // Con los que quedan: el mejor cambio de uno, otra vez; luego se prueba si un par hecho junto
  // da más (dos que solo sirven juntos, como bajar a un caro para subir a otro).
  for (let k = usados; k < FANTASY.cambiosGratis; k++) {
    const c = mejorCambio(vamos, pool, cx, cerrados);
    if (!c || c.valor - valorPlantilla(vamos, cx.pos, cx.e) < PRONOS_FANTASY.gananciaMinima) break;
    vamos = vamos.map((id) => (id === c.sale ? c.entra : id));
  }
  const par = usados === 0 ? mejorPar(desde, pool, cx, cerrados) : null;
  if (par && par.valor > valorPlantilla(vamos, cx.pos, cx.e) + 1e-9 && par.valor - antes >= 2 * PRONOS_FANTASY.gananciaMinima) vamos = par.ids;
  const previos = new Set(ids);
  return decision(vamos, cx, vamos.filter((id) => !previos.has(id)).length);
}

/** El mejor par de cambios hechos juntos, buscando entre los que más ganan o más ahorran. */
function mejorPar(ids: number[], pool: number[], cx: Contexto, fijos: Set<number>) {
  const dentro = new Set(ids);
  const libres = pool.filter((id) => !dentro.has(id));
  const salen = ids.filter((id) => !fijos.has(id));
  let mejor: { ids: number[]; valor: number } | null = null;
  for (let a = 0; a < salen.length; a++) for (let b = a + 1; b < salen.length; b++) {
    const pa = cx.pos.get(salen[a]!), pb = cx.pos.get(salen[b]!);
    const ea = libres.filter((id) => cx.pos.get(id) === pa).sort((x, y) => ponderado(y, cx) - ponderado(x, cx)).slice(0, 12);
    const eb = libres.filter((id) => cx.pos.get(id) === pb).sort((x, y) => ponderado(y, cx) - ponderado(x, cx)).slice(0, 12);
    for (const x of ea) for (const y of eb) {
      if (x === y) continue;
      const prueba = ids.map((id) => (id === salen[a] ? x : id === salen[b] ? y : id));
      if (!cabe(prueba, cx)) continue;
      const v = valorPlantilla(prueba, cx.pos, cx.e);
      if (!mejor || v > mejor.valor + 1e-9) mejor = { ids: prueba, valor: v };
    }
  }
  return mejor;
}

/** Para las pruebas y la ingesta: la plantilla cumple las reglas de cualquiera. */
export function plantillaValida(p: Plantilla, candidatos: CandidatoPronos[], presupuesto: number = FANTASY.presupuestoInicial, tope: number = FANTASY.porEquipo) {
  return validarPlantilla(p, new Map(candidatos.map((c) => [c.id, c])), presupuesto, tope);
}

