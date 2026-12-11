/**
 * JAFFETT23 · Grupos de Último en pie: temporada, elección y dificultad
 * ---------------------------------------------------------------------------
 * Decidido por Braulio el 11 de diciembre de 2026 (docs/etapa-6/decisiones.md §7,
 * artefacto 55):
 *   · Un grupo se crea para una EDICIÓN: la en curso (si le quedan jornadas por
 *     empezar) o la siguiente, aunque su calendario todavía no exista. Nada más lejos.
 *   · La elección del grupo es GENERAL (la misma del país) o PROPIA (una aparte por
 *     jornada, con sus vidas y sus usados; sin Pronos y sin «De visita»).
 *   · Con elección propia, la dificultad es NORMAL (el usado se apaga) o DIFÍCIL:
 *       - nada se apaga y la pantalla no da pistas (variante C · Memoria);
 *       - repetir un equipo del ciclo cuesta UNA vida y el repetido NO juega:
 *         gane o pierda, la jornada cuesta exactamente esa vida;
 *       - la jornada siguiente queda vetado el FAVORITO DISPONIBLE: de los equipos
 *         que juegan y aún puedes usar, el más probable de ganar según el proveedor;
 *         sin probabilidad, el mejor lugar en la tabla. Se fija al empezar el partido
 *         del repetido y no se mueve. Si es el único que te queda, no aplica.
 * La base cobra y veta (057); esta regla enseña y es el gemelo que se prueba.
 * Si cambia una, cambia la otra.
 */

export type EleccionGrupo = "general" | "propia";
export type Dificultad = "normal" | "dificil";

/** Difícil necesita elección propia: la general es la del país, donde el usado se apaga. */
export function configuracionValida(eleccion: EleccionGrupo, dificultad: Dificultad): boolean {
  return dificultad === "normal" || eleccion === "propia";
}

/** Pronos y «De visita» solo viven en la elección general (D7, D8). */
export function conPronos(eleccion: EleccionGrupo): boolean {
  return eleccion === "general";
}
export function pagaDeVisita(eleccion: EleccionGrupo): boolean {
  return eleccion === "general";
}

// ── Temporada ─────────────────────────────────────────────────────────────

export type EdicionParaCrear = {
  id: string;
  /** Primer partido de la edición, ISO 8601; null si su calendario no ha llegado. */
  empieza: string | null;
  /** Último partido regular, ISO 8601; null si no ha llegado. */
  termina: string | null;
  /** Fecha aproximada de una temporada anunciada sin calendario (ISO 8601). */
  aproximada?: string | null;
  /** ¿Le queda al menos una jornada regular sin empezar? */
  quedanJornadas: boolean;
};

export type OpcionTemporada<T extends EdicionParaCrear> = T & { tipo: "en_curso" | "siguiente" };

/**
 * Las ediciones que se ofrecen al crear (D2): la en curso, si ya empezó y le quedan
 * jornadas por empezar, y la siguiente que todavía no empieza. Ordenadas por fecha.
 */
export function temporadasParaCrear<T extends EdicionParaCrear>(ediciones: T[], ahora: Date): OpcionTemporada<T>[] {
  const t = ahora.getTime();
  const inicio = (e: EdicionParaCrear) => Date.parse(e.empieza ?? e.aproximada ?? "") || Infinity;
  const orden = [...ediciones].sort((a, b) => inicio(a) - inicio(b));
  const enCurso = orden.find((e) => e.empieza != null && Date.parse(e.empieza) <= t && e.quedanJornadas);
  const siguiente = orden.find((e) => inicio(e) > t && inicio(e) !== Infinity);
  const salida: OpcionTemporada<T>[] = [];
  if (enCurso) salida.push({ ...enCurso, tipo: "en_curso" });
  if (siguiente) salida.push({ ...siguiente, tipo: "siguiente" });
  return salida;
}

export type CuentaRegresiva =
  | { unidad: "ya" }
  | { unidad: "dias" | "semanas" | "meses"; valor: number };

/**
 * La cuenta regresiva de la tarjeta (variante C): «ya» si empezó; días hasta 13;
 * semanas hasta 8; después, meses. Redondea hacia arriba: «en 2 días» nunca miente
 * de más.
 */
export function cuentaRegresiva(empieza: string, ahora: Date): CuentaRegresiva {
  const ms = Date.parse(empieza) - ahora.getTime();
  if (ms <= 0) return { unidad: "ya" };
  const dias = Math.ceil(ms / 86_400_000);
  if (dias <= 13) return { unidad: "dias", valor: dias };
  const semanas = Math.round(dias / 7);
  if (semanas <= 8) return { unidad: "semanas", valor: semanas };
  return { unidad: "meses", valor: Math.max(3, Math.round(dias / 30.44)) };
}

// ── Difícil ───────────────────────────────────────────────────────────────

/** ¿Este equipo ya se usó en el ciclo? En Difícil se puede elegir igual: es un repetido. */
export function esRepetida(equipo: number, usadosCiclo: number[]): boolean {
  return usadosCiclo.includes(equipo);
}

/**
 * Lo que cuesta la elección de la jornada en un grupo Difícil (D4): el repetido no
 * juega y cuesta una vida; lo demás, como siempre (empate o derrota, una vida).
 */
export function costoDificil(e: { repetida: boolean; resultado: "gano" | "fallo" | null; anulada?: boolean }): 0 | 1 | null {
  if (e.anulada) return 0;
  if (e.repetida) return 1;
  if (e.resultado == null) return null;
  return e.resultado === "gano" ? 0 : 1;
}

export type PartidoParaVeto = {
  local: number;
  visitante: number;
  /** Probabilidad de ganar de cada lado según el proveedor, de 0 a 1; null si no hay. */
  probLocal: number | null;
  probVisitante: number | null;
};

/**
 * El favorito disponible de la jornada siguiente (D5). Entre los equipos que juegan y
 * no están en `usadosCiclo` (si ya no queda ninguno, todos: el ciclo se reinicia), el
 * de mayor probabilidad de ganar; si dos empatan o falta la probabilidad, el de mejor
 * lugar en la tabla (`puestos`: equipo → lugar, 1 es el primero); al final, el id menor
 * para que la base y la regla den siempre el mismo. Null si el veto no aplica: queda
 * un solo equipo libre (no se deja a nadie sin elección) o no juega nadie.
 */
export function favoritoDisponible(
  partidos: PartidoParaVeto[],
  usadosCiclo: number[],
  puestos: ReadonlyMap<number, number> = new Map(),
): number | null {
  const lados = partidos.flatMap((p) => [
    { equipo: p.local, prob: p.probLocal },
    { equipo: p.visitante, prob: p.probVisitante },
  ]);
  if (lados.length === 0) return null;
  const usados = new Set(usadosCiclo);
  let libres = lados.filter((l) => !usados.has(l.equipo));
  if (libres.length === 0) libres = lados;
  if (libres.length <= 1) return null;
  const puesto = (e: number) => puestos.get(e) ?? Infinity;
  const orden = [...libres].sort((a, b) => {
    const pa = a.prob ?? -1, pb = b.prob ?? -1;
    if (pa !== pb) return pb - pa;
    if (puesto(a.equipo) !== puesto(b.equipo)) return puesto(a.equipo) - puesto(b.equipo);
    return a.equipo - b.equipo;
  });
  return orden[0]?.equipo ?? null;
}

/**
 * Qué se puede tocar en la pantalla de elegir de un grupo. En Normal, lo de siempre:
 * el usado se apaga. En Difícil todo se puede tocar salvo el vetado, y nada lleva
 * marca (Memoria): la pantalla no distingue un usado de un libre.
 */
export function tocables(
  juegan: number[],
  usadosCiclo: number[],
  dificultad: Dificultad,
  vetado: number | null = null,
): number[] {
  if (dificultad === "normal") {
    const usados = new Set(usadosCiclo);
    const libres = juegan.filter((e) => !usados.has(e));
    return libres.length > 0 ? libres : [...juegan];
  }
  const sinVeto = juegan.filter((e) => e !== vetado);
  return sinVeto.length > 0 ? sinVeto : [...juegan];
}

// ── Vidas del grupo ───────────────────────────────────────────────────────
// Decidido por Braulio el 11 de diciembre de 2026 (decisiones.md §8, artefacto 58):
// quien crea el grupo elige de 1 a 5 vidas (5 por omisión), con cualquier elección.
// Quien administra las puede cambiar hasta que empieza el primer partido de la jornada
// de arranque; un grupo en espera, todo el tiempo que espere. El cambio queda a la vista.
// Los corazones de Coin no cuentan en los grupos. Gemelo de la 060.

export const VIDAS_GRUPO = { min: 1, max: 5, omision: 5 } as const;

export function vidasValidas(n: number): boolean {
  return Number.isInteger(n) && n >= VIDAS_GRUPO.min && n <= VIDAS_GRUPO.max;
}

/**
 * ¿Todavía se pueden cambiar? `arranque` es la hora del primer partido de la jornada de
 * arranque, o null si el grupo espera una temporada sin calendario.
 */
export function puedeCambiarVidas(arranque: string | null, ahora: Date): boolean {
  return arranque === null || new Date(arranque).getTime() > ahora.getTime();
}

/**
 * Con la elección general, las vidas del grupo salen de la cuenta del país desde el arranque
 * (que parte de 5): un grupo de N pierde lo mismo y empieza con N.
 */
export function vidasGeneral(vidasDesdeArranque: number, total: number): number {
  return Math.max(0, vidasDesdeArranque - VIDAS_GRUPO.omision + total);
}

/** Con elección propia: el total menos fallos, repetidos empezados y jornadas sin elegir. */
export function vidasPropia(total: number, e: { fallos: number; repetidas: number; sin: number }): number {
  return Math.max(0, total - e.fallos - e.repetidas - e.sin);
}
