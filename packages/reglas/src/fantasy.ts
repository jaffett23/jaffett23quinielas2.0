/**
 * JAFFETT23 · Fantasy de futbol (Liga MX, Clausura 2027)
 * ---------------------------------------------------------------------------
 * Reglas decididas por Braulio el 8 de diciembre de 2026 (docs/etapa-6/decisiones.md §5):
 *   · Plantilla de la edición: 11 titulares y 3 en la banca. Un portero, de 3 a 5
 *     defensas, de 2 a 5 medios y de 1 a 3 delanteros. Máximo 3 del mismo equipo.
 *   · Precios fijos toda la edición: el mejor de cada posición vale 23 y nadie baja de 5.
 *   · Presupuesto de 150 que sube 3 por cada punto de reto, hasta 200.
 *   · 2 cambios por jornada (no se acumulan) y hasta 2 más con Coin.
 *   · Capitán con doble puntaje; si no juega, el vicecapitán.
 *   · Si un titular termina la jornada sin minutos, entra el primero de la banca que
 *     haya jugado y deje una formación válida.
 *   · Sin desempate: con los mismos puntos se comparte el lugar (1, 1, 3).
 *   · Cuatro retos por jornada suben el presupuesto (1 + 1 + 1 + 1; «Más de 25» valía 2 hasta el
 *     14 dic 2026, cuando Braulio lo bajó a 1).
 * La base aplica lo mismo en la migración 055; si cambia una, cambia la otra.
 *
 * La Champions con eliminatorias (paso 1 validado el 14 de diciembre de 2026, migración 066): una
 * jornada por ronda con la ida y la vuelta juntas, cambios libres antes de cada ronda, tope por
 * equipo que crece, eliminados que se quedan con 0 y «Más de 40» en ida y vuelta. Al final.
 */

export type Posicion = "POR" | "DEF" | "MED" | "DEL";
export const POSICIONES: readonly Posicion[] = ["POR", "DEF", "MED", "DEL"];

export const FANTASY = {
  titulares: 11,
  banca: 3,
  porEquipo: 3,
  formacion: { POR: [1, 1], DEF: [3, 5], MED: [2, 5], DEL: [1, 3] } as Record<Posicion, [number, number]>,
  /** En la plantilla de 14, como mucho dos porteros. */
  porterosEnPlantilla: 2,
  precioTope: 23,
  precioPiso: 5,
  presupuestoInicial: 150,
  presupuestoTope: 200,
  /** Presupuesto que sube cada punto de reto (decidido el 8 dic 2026, 16:38 CDMX: llegar a 200 a media temporada). */
  presupuestoPorPunto: 3,
  /** Reto 1: cuántos de tus once deben ser titulares en sus partidos. */
  titularesReto: 6,
  /** Reto 3: goles de tus once que hacen la goleada. */
  golesGoleada: 3,
  /** Reto 2: más de 25 puntos; en una ronda de ida y vuelta, más de 40 (D8, 14 dic 2026). */
  umbralReto: 25,
  umbralRetoDoble: 40,
  cambiosGratis: 2,
  cambiosCoin: 2,
} as const;

/* ── Puntos de un jugador en un partido ─────────────────────────────────── */

export type CifrasPartido = {
  minutos: number;
  goles: number;
  asistencias: number;
  atajadas: number;
  penalesAtajados: number;
  penalesFallados: number;
  amarillas: number;
  rojas: number;
  autogoles: number;
  /** Goles que recibió su equipo mientras estuvo en la cancha (de los eventos). */
  recibidosEnCancha: number;
};

const GOL: Record<Posicion, number> = { POR: 6, DEF: 6, MED: 5, DEL: 4 };
const CERO: Record<Posicion, number> = { POR: 4, DEF: 4, MED: 1, DEL: 0 };

/** Portería en cero: 60 minutos o más en la cancha sin recibir gol. */
export const porteriaEnCero = (c: CifrasPartido) => c.minutos >= 60 && c.recibidosEnCancha === 0;

/** La tabla de 47 §5.2, la que Braulio dejó como punto de partida (D7). Sin minutos, 0. */
export function puntosJugador(pos: Posicion, c: CifrasPartido): number {
  if (c.minutos <= 0) return 0;
  let p = c.minutos >= 60 ? 2 : 1;
  p += GOL[pos] * c.goles + 3 * c.asistencias;
  if (porteriaEnCero(c)) p += CERO[pos];
  if (pos === "POR") p += Math.floor(c.atajadas / 3) + 5 * c.penalesAtajados;
  if (pos === "POR" || pos === "DEF") p -= Math.floor(c.recibidosEnCancha / 2);
  p -= 2 * c.penalesFallados + c.amarillas + 3 * c.rojas + 2 * c.autogoles;
  return p;
}

/* ── El recibo de un jugador (la ficha sobre la cancha) ───────────────── */

/**
 * Artefacto 56, elegido por Braulio el 11 de diciembre de 2026: el recibo de A dentro de la
 * ficha de B. Una fila por concepto que ya suma (o resta), y «va» para lo que todavía puede
 * caer: la portería en cero mientras no llega al 60' sin recibir gol, y el segundo punto de
 * minutos. Una portería en cero que se perdió va tachada, en cero. La suma de las filas que
 * cuentan es exactamente `puntosJugador` (doble con el capitán).
 */
export type ConceptoRecibo =
  | "minutos" | "minutos60" | "gol" | "asistencia" | "porteria_cero" | "atajadas"
  | "penal_atajado" | "recibidos" | "penal_fallado" | "amarilla" | "roja" | "autogol" | "capitan";
export type EstadoRecibo = "cuenta" | "va" | "perdido";
export type FilaRecibo = {
  concepto: ConceptoRecibo;
  /** Cuántas veces (goles, atajadas, recibidos…); 1 en lo que no se cuenta. */
  veces: number;
  valor: number;
  estado: EstadoRecibo;
};

export function reciboJugador(
  pos: Posicion,
  c: CifrasPartido,
  opciones: { capitan?: boolean; enJuego?: boolean } = {},
): FilaRecibo[] {
  const filas: FilaRecibo[] = [];
  if (c.minutos <= 0) return filas;
  const enJuego = opciones.enJuego ?? false;
  // Atajadas y recibidos se enseñan aunque todavía no sumen (2 atajadas, 1 recibido): explican el cero.
  const cuenta = (concepto: ConceptoRecibo, veces: number, valor: number, aunEnCero = false) => {
    if (veces > 0 && (valor !== 0 || aunEnCero)) filas.push({ concepto, veces, valor, estado: "cuenta" });
  };
  const va = (concepto: ConceptoRecibo, valor: number) => filas.push({ concepto, veces: 1, valor, estado: "va" });

  if (c.minutos >= 60) filas.push({ concepto: "minutos60", veces: c.minutos, valor: 2, estado: "cuenta" });
  else {
    filas.push({ concepto: "minutos", veces: c.minutos, valor: 1, estado: "cuenta" });
    if (enJuego) va("minutos60", 1);
  }
  cuenta("gol", c.goles, GOL[pos] * c.goles);
  cuenta("asistencia", c.asistencias, 3 * c.asistencias);
  if (CERO[pos] > 0) {
    if (porteriaEnCero(c)) filas.push({ concepto: "porteria_cero", veces: 1, valor: CERO[pos], estado: "cuenta" });
    else if (c.recibidosEnCancha > 0) filas.push({ concepto: "porteria_cero", veces: 1, valor: 0, estado: "perdido" });
    else if (enJuego) va("porteria_cero", CERO[pos]);
  }
  if (pos === "POR") {
    cuenta("atajadas", c.atajadas, Math.floor(c.atajadas / 3), true);
    cuenta("penal_atajado", c.penalesAtajados, 5 * c.penalesAtajados);
  }
  if (pos === "POR" || pos === "DEF") cuenta("recibidos", c.recibidosEnCancha, -Math.floor(c.recibidosEnCancha / 2) || 0, true);
  cuenta("penal_fallado", c.penalesFallados, -2 * c.penalesFallados);
  cuenta("amarilla", c.amarillas, -c.amarillas);
  cuenta("roja", c.rojas, -3 * c.rojas);
  cuenta("autogol", c.autogoles, -2 * c.autogoles);
  if (opciones.capitan) {
    const base = filas.reduce((s, f) => s + (f.estado === "cuenta" ? f.valor : 0), 0);
    if (base !== 0) filas.push({ concepto: "capitan", veces: 2, valor: base, estado: "cuenta" });
  }
  return filas;
}

/** Lo que suman las filas que cuentan. */
export const totalRecibo = (filas: FilaRecibo[]) =>
  filas.reduce((s, f) => s + (f.estado === "cuenta" ? f.valor : 0), 0);

/* ── Precios ─────────────────────────────────────────────────────────────── */

/**
 * Precio fijo de la edición: piso + (tope − piso) × puntos ÷ puntos del mejor de su
 * posición, redondeado a medio punto (las mitades, hacia arriba). Quien no tiene datos o
 * suma cero o menos, el piso.
 */
export function precioJugador(puntos: number, mejorDeSuPosicion: number): number {
  const { precioTope: tope, precioPiso: piso } = FANTASY;
  if (mejorDeSuPosicion <= 0 || puntos <= 0) return piso;
  const crudo = piso + ((tope - piso) * puntos) / mejorDeSuPosicion;
  return Math.min(tope, Math.max(piso, Math.floor(crudo * 2 + 0.5) / 2));
}

/* ── La plantilla ────────────────────────────────────────────────────────── */

export type JugadorPlantilla = { id: number; posicion: Posicion; equipo: number; precio: number };
export type Plantilla = {
  /** Los 11 titulares. */
  titulares: number[];
  /** Los 3 de la banca, en el orden en que entran. */
  banca: number[];
  capitan: number;
  vice: number;
};
export type ErrorPlantilla =
  | "tamano" | "repetido" | "desconocido" | "formacion" | "porteros" | "por_equipo"
  | "presupuesto" | "capitan" | "vice";

export function cuentaPorPosicion(ids: number[], jugadores: Map<number, JugadorPlantilla>): Record<Posicion, number> {
  const c: Record<Posicion, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  for (const id of ids) { const j = jugadores.get(id); if (j) c[j.posicion]++; }
  return c;
}

export function formacionValida(c: Record<Posicion, number>): boolean {
  return POSICIONES.every((p) => c[p] >= FANTASY.formacion[p][0] && c[p] <= FANTASY.formacion[p][1])
    && POSICIONES.reduce((s, p) => s + c[p], 0) === FANTASY.titulares;
}

/** Todo lo que está mal en una plantilla; vacío si se puede guardar. */
export function validarPlantilla(
  p: Plantilla, jugadores: Map<number, JugadorPlantilla>, presupuesto: number, tope: number = FANTASY.porEquipo,
): ErrorPlantilla[] {
  const errores = new Set<ErrorPlantilla>();
  const todos = [...p.titulares, ...p.banca];
  if (p.titulares.length !== FANTASY.titulares || p.banca.length !== FANTASY.banca) errores.add("tamano");
  if (new Set(todos).size !== todos.length) errores.add("repetido");
  if (todos.some((id) => !jugadores.has(id))) errores.add("desconocido");
  if (!formacionValida(cuentaPorPosicion(p.titulares, jugadores))) errores.add("formacion");
  if (cuentaPorPosicion(todos, jugadores).POR > FANTASY.porterosEnPlantilla) errores.add("porteros");
  const porEquipo = new Map<number, number>();
  for (const id of todos) { const j = jugadores.get(id); if (j) porEquipo.set(j.equipo, (porEquipo.get(j.equipo) ?? 0) + 1); }
  if ([...porEquipo.values()].some((n) => n > tope)) errores.add("por_equipo");
  const costo = todos.reduce((s, id) => s + (jugadores.get(id)?.precio ?? 0), 0);
  if (costo > presupuesto) errores.add("presupuesto");
  if (!p.titulares.includes(p.capitan)) errores.add("capitan");
  if (!p.titulares.includes(p.vice) || p.vice === p.capitan) errores.add("vice");
  return [...errores];
}

/* ── Cambios ─────────────────────────────────────────────────────────────── */

/**
 * Cuántos jugadores entran de una plantilla a otra (los que salen son los mismos). Mover a
 * alguien entre titulares y banca, o cambiar capitán, no es un cambio.
 */
export function contarCambios(antes: Plantilla, despues: Plantilla): number {
  const previos = new Set([...antes.titulares, ...antes.banca]);
  return [...despues.titulares, ...despues.banca].filter((id) => !previos.has(id)).length;
}

/**
 * Cuántos de los cambios de una jornada se pagan con Coin, o null si no se permiten.
 * Antes de su primera jornada, quien arma su plantilla cambia sin límite; también en la ventana
 * libre antes de una ronda de eliminatoria (D3).
 */
export function cambiosConCoin(cambiosDeLaJornada: number, primeraJornada: boolean, libres = false): number | null {
  if (primeraJornada || libres) return 0;
  const extra = Math.max(0, cambiosDeLaJornada - FANTASY.cambiosGratis);
  return extra > FANTASY.cambiosCoin ? null : extra;
}

/* ── La jornada ──────────────────────────────────────────────────────────── */

export type Jugado = {
  posicion: Posicion;
  /** Fue titular en su partido (alineación del proveedor). */
  titularEnSuPartido: boolean;
  puntos: number;
  minutos: number;
  goles: number;
  tarjetas: number;
  porteriaEnCero: boolean;
  /** Su partido ya terminó (o se canceló). Hasta entonces no entra nadie por él. */
  termino: boolean;
};

/**
 * Los once que cuentan al final: cada titular sin minutos con su partido terminado se
 * sustituye por el primero de la banca que jugó y deja una formación válida.
 */
export function onceFinal(p: Plantilla, jugado: Map<number, Jugado>): { once: number[]; entraron: { sale: number; entra: number }[] } {
  const once = [...p.titulares];
  const banca = [...p.banca];
  const entraron: { sale: number; entra: number }[] = [];
  const pos = (id: number) => jugado.get(id)?.posicion;
  const cuenta = (ids: number[]) => {
    const c: Record<Posicion, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    for (const id of ids) { const x = pos(id); if (x) c[x]++; }
    return c;
  };
  once.forEach((sale, i) => {
    const t = jugado.get(sale);
    if (!t || !t.termino || t.minutos > 0) return;
    const entra = banca.find((b) => {
      const j = jugado.get(b);
      if (!j || j.minutos <= 0) return false;
      const prueba = [...once]; prueba[i] = b;
      return formacionValida(cuenta(prueba));
    });
    if (entra === undefined) return;
    entraron.push({ sale, entra });
    once[i] = entra;
    banca.splice(banca.indexOf(entra), 1);
  });
  return { once, entraron };
}

/** El capitán que dobla: el capitán si jugó; si no, el vice si jugó; si no, nadie. */
export function capitanQueDobla(p: Plantilla, jugado: Map<number, Jugado>): number | null {
  if ((jugado.get(p.capitan)?.minutos ?? 0) > 0) return p.capitan;
  if ((jugado.get(p.vice)?.minutos ?? 0) > 0) return p.vice;
  return null;
}

export function puntosJornada(p: Plantilla, jugado: Map<number, Jugado>): number {
  const { once } = onceFinal(p, jugado);
  const capi = capitanQueDobla(p, jugado);
  let total = once.reduce((s, id) => s + (jugado.get(id)?.puntos ?? 0), 0);
  if (capi != null && once.includes(capi)) total += jugado.get(capi)?.puntos ?? 0;
  return total;
}

/* ── Los retos que suben el presupuesto ─────────────────────────────────── */

export type RetosJornada = { seisTitulares: 0 | 1; masDe25: 0 | 1; muroOGoleada: 0 | 1; juegoLimpio: 0 | 1; total: number };

/**
 * Los cuatro retos de Braulio (8 dic 2026, 16:21 CDMX; ajustados a las 16:36), medidos al cerrar
 * la jornada:
 *   1. Seis titulares: al menos 6 de los 11 titulares de tu plantilla fueron titulares en sus partidos.
 *   2. Más de 25: más de 25 puntos en la jornada (capitán incluido); en ida y vuelta, más de 40.
 *   3. Muro o goleada: tu portero (el que cuenta) dejó su portería en cero, o tus once
 *      marcaron 3 goles o más entre todos. Una sola vez.
 *   4. Juego limpio: ninguno de tus once vio tarjeta.
 * La banca no cuenta, salvo quien entró por un titular sin minutos.
 */
export function retosJornada(p: Plantilla, jugado: Map<number, Jugado>, umbral: number = FANTASY.umbralReto): RetosJornada {
  const { once } = onceFinal(p, jugado);
  const de = (ids: number[]) => ids.map((id) => jugado.get(id)).filter((x): x is Jugado => !!x);
  const titulares = de(p.titulares), cuentan = de(once);
  const seisTitulares = titulares.filter((j) => j.titularEnSuPartido).length >= FANTASY.titularesReto ? 1 : 0;
  const masDe25 = puntosJornada(p, jugado) > umbral ? 1 : 0;
  const portero = cuentan.find((j) => j.posicion === "POR");
  const goles = cuentan.reduce((s, j) => s + j.goles, 0);
  const muroOGoleada = (portero?.porteriaEnCero ?? false) || goles >= FANTASY.golesGoleada ? 1 : 0;
  const juegoLimpio = cuentan.length === FANTASY.titulares && cuentan.every((j) => j.tarjetas === 0) ? 1 : 0;
  return { seisTitulares, masDe25, muroOGoleada, juegoLimpio, total: seisTitulares + masDe25 + muroOGoleada + juegoLimpio };
}

/* ── Los retos en vivo (artefacto 59 · B, elegido el 12 de diciembre de 2026) ── */

export type EstadoRetoFantasy = "logrado" | "va" | "perdido";
/** Lo jugado hasta ahora: además, si su partido ya empezó y cuántos goles le han hecho a su equipo con él en la cancha. */
export type JugadoVivo = Jugado & { empezo: boolean; recibidos: number };
export type Porteria = "por_jugar" | "en_juego" | "cero" | "rota";
export type AvanceRetos = {
  seisTitulares: { estado: EstadoRetoFantasy; valor: number; titulares: number; porSaber: number };
  masDe25: { estado: EstadoRetoFantasy; valor: number; puntos: number; umbral: number };
  muroOGoleada: { estado: EstadoRetoFantasy; valor: number; goles: number; porteria: Porteria };
  juegoLimpio: { estado: EstadoRetoFantasy; valor: number; tarjetas: number };
  /** Lo que ya está logrado, en presupuesto (3 por punto de reto), sin tope. */
  logrado: number;
};

/**
 * Cómo va cada reto mientras se juega la jornada: gemela de retosJornada. «Logrado» solo cuando ya
 * no se puede caer; «perdido» cuando ya no se puede alcanzar. Con todos los partidos terminados
 * da exactamente lo de retosJornada (lo que paga la base al cerrar).
 */
export function avanceRetos(p: Plantilla, jugado: Map<number, JugadoVivo>, umbral: number = FANTASY.umbralReto): AvanceRetos {
  const k = FANTASY.presupuestoPorPunto;
  const valor = { seis: k, mas25: k, muro: k, limpio: k };
  const fin = [...p.titulares, ...p.banca].every((id) => jugado.get(id)?.termino ?? false);
  const { once } = onceFinal(p, jugado);
  const de = (ids: number[]) => ids.map((id) => jugado.get(id)).filter((x): x is JugadoVivo => !!x);
  const titulares = de(p.titulares), cuentan = de(once);

  const nTit = titulares.filter((j) => j.empezo && j.titularEnSuPartido).length;
  const porSaber = p.titulares.length - titulares.filter((j) => j.empezo).length;
  const puntos = puntosJornada(p, jugado);
  const goles = cuentan.reduce((s, j) => s + j.goles, 0);
  const tarjetas = cuentan.reduce((s, j) => s + j.tarjetas, 0);
  const portero = cuentan.find((j) => j.posicion === "POR");
  const porteria: Porteria = !portero || !portero.empezo ? "por_jugar"
    : portero.recibidos > 0 || (portero.termino && !portero.porteriaEnCero) ? "rota"
    : portero.termino ? "cero" : "en_juego";

  let e: Record<"seis" | "mas25" | "muro" | "limpio", EstadoRetoFantasy>;
  if (fin) {
    const r = retosJornada(p, jugado, umbral);
    const de01 = (x: number): EstadoRetoFantasy => (x > 0 ? "logrado" : "perdido");
    e = { seis: de01(r.seisTitulares), mas25: de01(r.masDe25), muro: de01(r.muroOGoleada), limpio: de01(r.juegoLimpio) };
  } else {
    e = {
      seis: nTit >= FANTASY.titularesReto ? "logrado" : nTit + porSaber < FANTASY.titularesReto ? "perdido" : "va",
      mas25: puntos > umbral ? "logrado" : "va",
      muro: goles >= FANTASY.golesGoleada || porteria === "cero" ? "logrado" : "va",
      limpio: tarjetas > 0 ? "perdido" : "va",
    };
  }
  const suma = (["seis", "mas25", "muro", "limpio"] as const).reduce((s, x) => s + (e[x] === "logrado" ? valor[x] : 0), 0);
  return {
    seisTitulares: { estado: e.seis, valor: valor.seis, titulares: nTit, porSaber },
    masDe25: { estado: e.mas25, valor: valor.mas25, puntos, umbral },
    muroOGoleada: { estado: e.muro, valor: valor.muro, goles, porteria },
    juegoLimpio: { estado: e.limpio, valor: valor.limpio, tarjetas },
    logrado: suma,
  };
}

/** Cada punto de reto sube el presupuesto, al momento, hasta 200 (16:31 CDMX; 3 por punto desde las 16:36). */
export const presupuestoTras = (actual: number, puntosDeReto: number) =>
  Math.min(FANTASY.presupuestoTope, actual + FANTASY.presupuestoPorPunto * Math.max(0, puntosDeReto));

/* ── La tabla ────────────────────────────────────────────────────────────── */

/** Sin desempate: los mismos puntos comparten el lugar y el siguiente se salta (1, 1, 3). */
export function lugaresFantasy<T extends { puntos: number }>(filas: T[]): (T & { lugar: number })[] {
  const orden = [...filas].sort((a, b) => b.puntos - a.puntos);
  return orden.map((f, i) => ({ ...f, lugar: orden.findIndex((x) => x.puntos === f.puntos) + 1 }));
}

/* ── La Champions con eliminatorias (14 dic 2026 · migración 066) ─────────── */

/** Una jornada vista por sus partidos (sin cancelados). */
export type Ronda = {
  /** tipo 'eliminatoria' de una liga que las cuenta (config.fantasy.eliminatorias: hoy la Champions). */
  eliminatoria: boolean;
  /** Equipos distintos que juegan en la jornada. */
  equipos: number;
  partidos: number;
};

/** D4, gemela de fantasy_tope: 3; en eliminatoria, 4 con 8 equipos, 5 con 4 y 8 en la final. */
export function topePorEquipo(r: Ronda): number {
  if (!r.eliminatoria || r.equipos === 0 || r.equipos > 8) return FANTASY.porEquipo;
  if (r.equipos > 4) return 4;
  if (r.equipos > 2) return 5;
  return 8;
}

/** La ronda se juega a ida y vuelta: hay más partidos que la mitad de los equipos. */
export const idaYVuelta = (r: Ronda) => r.eliminatoria && r.partidos * 2 > r.equipos;

/** D8, gemela de fantasy_umbral: «Más de 40» en ida y vuelta; si no, «Más de 25». */
export const umbralReto = (r: Ronda) => (idaYVuelta(r) ? FANTASY.umbralRetoDoble : FANTASY.umbralReto);

/**
 * D8: la portería en cero de una ronda, gemela de `cero` en fantasy_jugado: en CADA partido que
 * jugó (con minutos), 60 o más y sin goles en contra. Sin partidos jugados, no.
 */
export function porteriaEnLaRonda(partidos: CifrasPartido[]): boolean {
  const jugados = partidos.filter((c) => c.minutos > 0);
  return jugados.length > 0 && jugados.every(porteriaEnCero);
}

/**
 * D3, gemela de fantasy_libres_hasta: los cambios son libres en una eliminatoria mientras no
 * empiece su primer partido.
 */
export function cambiosLibres(r: { eliminatoria: boolean; primerInicio: Date | null; algunoEmpezo: boolean }, ahora: Date): boolean {
  return r.eliminatoria && !r.algunoEmpezo && r.primerInicio != null && r.primerInicio.getTime() > ahora.getTime();
}

export type ResultadoFase = { local: number; visitante: number; golesLocal: number; golesVisitante: number };

/** Los ocho primeros de la fase de liga, gemela de fantasy_top8: 3/1/0, diferencia, goles a favor, id. */
export function ochoPrimeros(partidos: ResultadoFase[]): number[] {
  const t = new Map<number, { pts: number; dif: number; gf: number }>();
  const suma = (eq: number, gf: number, gc: number) => {
    const x = t.get(eq) ?? { pts: 0, dif: 0, gf: 0 };
    x.pts += gf > gc ? 3 : gf === gc ? 1 : 0; x.dif += gf - gc; x.gf += gf;
    t.set(eq, x);
  };
  for (const p of partidos) { suma(p.local, p.golesLocal, p.golesVisitante); suma(p.visitante, p.golesVisitante, p.golesLocal); }
  return [...t.entries()]
    .sort(([a, x], [b, y]) => y.pts - x.pts || y.dif - x.dif || y.gf - x.gf || a - b)
    .slice(0, 8).map(([eq]) => eq);
}

export type EstadoEnRonda = "fuera" | "descansa" | null;

/**
 * D5, gemela de fantasy_estado_equipo: en una eliminatoria, el equipo que no juega está «fuera»,
 * salvo en el Playoff (la primera ronda), donde los ocho primeros «descansan». Se queda en la
 * plantilla con 0 y entra la banca por él.
 */
export function estadoEnRonda(
  equipo: number,
  r: { eliminatoria: boolean; juegan: Set<number>; playoff: boolean; ochoPrimeros: Set<number> },
): EstadoEnRonda {
  if (!r.eliminatoria || r.juegan.has(equipo)) return null;
  return r.playoff && r.ochoPrimeros.has(equipo) ? "descansa" : "fuera";
}
