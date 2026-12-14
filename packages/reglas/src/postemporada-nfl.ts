/**
 * JAFFETT23 · La siembra de la postemporada de la NFL y sus desempates
 * ---------------------------------------------------------------------------
 * Función pura. No toca red ni base. La usan el simulador (una vuelta, en el
 * teléfono y en la web) y la simulación del servidor (diez mil vueltas).
 * Decidido el 14 de diciembre de 2026 (docs/etapa-6/decisiones.md §9, D2):
 * **los desempates oficiales completos**, no el resumen de cinco pasos de ESPN.
 *
 * ── EL FORMATO (sin cambios para 2026) ──────────────────────────────────────
 *
 * Siete por conferencia. Los cuatro campeones de división son 1–4, ordenados
 * entre sí con el desempate de comodín; los tres mejores del resto son 5–7.
 * El 1 descansa. Comodines 2–7, 3–6 y 4–5; en divisionales el mejor sembrado
 * recibe al peor que siga vivo.
 *
 * ── LOS PASOS (reglamento de la NFL, «NFL Tie-Breaking Procedures») ─────────
 *
 * Un empate cuenta como medio ganado y medio perdido.
 *
 * División, dos o más equipos: 1 cara a cara · 2 récord en la división ·
 * 3 juegos comunes · 4 conferencia · 5 fuerza de victorias · 6 fuerza de
 * calendario · 7 ranking combinado de puntos (anotados y recibidos) en la
 * conferencia · 8 el mismo en la liga · 9 puntos netos en juegos comunes ·
 * 10 puntos netos en todos · 11 touchdowns netos · 12 moneda.
 *
 * Comodín (equipos de divisiones distintas): con dos, 1 cara a cara si
 * jugaron · 2 conferencia · 3 comunes, mínimo cuatro · 4 fuerza de victorias ·
 * 5 fuerza de calendario · 6 y 7 rankings combinados · 8 netos en la
 * conferencia · 9 netos en todos · 10 touchdowns netos · 11 moneda. Con tres o
 * más, antes que nada se deja solo al mejor de cada división (con el desempate
 * de división) y el cara a cara se vuelve **barrida**: cuenta solo si uno le
 * ganó a todos los demás (sube) o perdió con todos (se va).
 *
 * **La vuelta al paso 1.** Si en un empate de tres o más alguien se separa y
 * quedan dos, esos dos empiezan de nuevo con el procedimiento de dos; si
 * quedan tres o más, con el de tres. Y cuando uno gana el empate, los demás
 * vuelven a empezar para el siguiente lugar. Esto es lo que ESPN no hace.
 *
 * ── LO QUE NO TENEMOS Y CÓMO SE RESUELVE (paso 1, §4.3) ─────────────────────
 *
 * - Un partido simulado sin marcador no suma puntos: los pasos 7 a 10 solo
 *   cuentan los puntos que existen. Con marcador, cuentan.
 * - Los touchdowns se usan solo si TODOS los partidos de los empatados los
 *   traen; si no, el paso se salta.
 * - La moneda es determinista: el mismo escenario da siempre la misma cara.
 *
 * El texto de los pasos se copió de nfl.com y operations.nfl.com el 14 de
 * diciembre de 2026 (las páginas no dejan copiarlo literal; el orden sí se
 * cotejó). Los rankings combinados con empate de puntos dan el mismo puesto a
 * los empatados (1, 2, 2, 4): sin verificar contra un caso real de la NFL.
 */

export type Conferencia = "AFC" | "NFC";

export type EquipoNfl = { id: string; division: string; conferencia: Conferencia };

/** Un partido de la regular: jugado o elegido en el simulador. */
export type ResultadoNfl = {
  local: string;
  visita: string;
  /** El id del ganador, o null si fue empate. */
  ganador: string | null;
  /** Solo si se conocen: un simulado sin marcador no suma puntos. */
  puntosLocal?: number | null;
  puntosVisita?: number | null;
  tdLocal?: number | null;
  tdVisita?: number | null;
};

export type PasoDesempate =
  | "cara_a_cara" | "barrida" | "division" | "comunes" | "conferencia"
  | "fuerza_victorias" | "fuerza_calendario" | "ranking_conferencia" | "ranking_liga"
  | "netos_comunes" | "netos_conferencia" | "netos" | "touchdowns" | "moneda"
  | "mejor_de_division";

/** Por qué un equipo quedó arriba de otros con el mismo récord. */
export type Motivo = { paso: PasoDesempate; sobre: string[]; ambito: "division" | "comodin" };

export type SiembraConferencia = {
  /** Los siete, del 1 al 7. */
  sembrados: string[];
  /** El resto de la conferencia, en orden: el 8 es el primero que se queda fuera. */
  fuera: string[];
};

export type SiembraNfl = {
  AFC: SiembraConferencia;
  NFC: SiembraConferencia;
  /** Cada división, del primero al último. */
  divisiones: Record<string, string[]>;
  /** Solo los equipos que necesitaron desempate para su lugar. */
  motivos: Record<string, Motivo>;
  registros: Record<string, Marca>;
};

export type Marca = { g: number; p: number; e: number };

const EPS = 1e-9;
const vacia = (): Marca => ({ g: 0, p: 0, e: 0 });
const jugados = (m: Marca) => m.g + m.p + m.e;
export const porcentaje = (m: Marca) => (jugados(m) ? (m.g + m.e / 2) / jugados(m) : 0);
const suma = (a: Marca, b: Marca): Marca => ({ g: a.g + b.g, p: a.p + b.p, e: a.e + b.e });

type Juego = { rival: string; r: "g" | "p" | "e"; pf: number | null; pc: number | null; td: number | null; tdc: number | null };

/** El libro de la temporada: lo que cada desempate necesita, calculado una vez. */
class Libro {
  readonly eq = new Map<string, EquipoNfl>();
  readonly juegos = new Map<string, Juego[]>();
  readonly total = new Map<string, Marca>();
  private rankConf = new Map<string, number>();
  private rankLiga = new Map<string, number>();

  readonly semilla: string;

  constructor(equipos: EquipoNfl[], resultados: ResultadoNfl[], semilla: string) {
    this.semilla = semilla;
    for (const e of equipos) { this.eq.set(e.id, e); this.juegos.set(e.id, []); this.total.set(e.id, vacia()); }
    for (const x of resultados) {
      if (!this.eq.has(x.local) || !this.eq.has(x.visita)) continue;
      const pts = x.puntosLocal != null && x.puntosVisita != null;
      const tds = x.tdLocal != null && x.tdVisita != null;
      const rl: Juego["r"] = x.ganador == null ? "e" : x.ganador === x.local ? "g" : "p";
      const rv: Juego["r"] = rl === "e" ? "e" : rl === "g" ? "p" : "g";
      this.juegos.get(x.local)!.push({ rival: x.visita, r: rl, pf: pts ? x.puntosLocal! : null, pc: pts ? x.puntosVisita! : null, td: tds ? x.tdLocal! : null, tdc: tds ? x.tdVisita! : null });
      this.juegos.get(x.visita)!.push({ rival: x.local, r: rv, pf: pts ? x.puntosVisita! : null, pc: pts ? x.puntosLocal! : null, td: tds ? x.tdVisita! : null, tdc: tds ? x.tdLocal! : null });
    }
    for (const [id, js] of this.juegos) this.total.set(id, this.marca(js));
    this.rankConf = this.ranking(true);
    this.rankLiga = this.ranking(false);
  }

  marca(js: Juego[]): Marca {
    const m = vacia();
    for (const j of js) m[j.r]++;
    return m;
  }
  pct(id: string) { return porcentaje(this.total.get(id)!); }
  contra(id: string, rivales: Set<string>) { return this.marca(this.juegos.get(id)!.filter((j) => rivales.has(j.rival))); }
  enDivision(id: string) { const d = this.eq.get(id)!.division; return this.marca(this.juegos.get(id)!.filter((j) => this.eq.get(j.rival)!.division === d)); }
  enConferencia(id: string) { const c = this.eq.get(id)!.conferencia; return this.marca(this.juegos.get(id)!.filter((j) => this.eq.get(j.rival)!.conferencia === c)); }

  /** Rivales que jugaron TODOS los del grupo (sin contar a los del grupo). */
  comunes(grupo: string[]): Set<string> {
    const conj = grupo.map((id) => new Set(this.juegos.get(id)!.map((j) => j.rival)));
    const dentro = new Set(grupo);
    return new Set([...conj[0]!].filter((r) => !dentro.has(r) && conj.every((c) => c.has(r))));
  }

  /** Récord combinado de los rivales, por partido (un rival de dos juegos cuenta dos veces). */
  fuerza(id: string, soloVictorias: boolean): number {
    let m = vacia();
    for (const j of this.juegos.get(id)!) if (!soloVictorias || j.r === "g") m = suma(m, this.total.get(j.rival)!);
    return porcentaje(m);
  }

  puntos(id: string, filtro?: (j: Juego) => boolean) {
    let pf = 0, pc = 0;
    for (const j of this.juegos.get(id)!) if (j.pf != null && (!filtro || filtro(j))) { pf += j.pf; pc += j.pc!; }
    return { pf, pc };
  }

  private ranking(conf: boolean): Map<string, number> {
    const salida = new Map<string, number>();
    const grupos = new Map<string, string[]>();
    for (const [id, e] of this.eq) { const k = conf ? e.conferencia : "liga"; grupos.set(k, [...(grupos.get(k) ?? []), id]); }
    for (const ids of grupos.values()) {
      const pts = new Map(ids.map((id) => [id, this.puntos(id)]));
      const puesto = (valor: (id: string) => number) => {
        const orden = [...ids].sort((a, b) => valor(b) - valor(a));
        const r = new Map<string, number>();
        orden.forEach((id, i) => { const prev = orden[i - 1]; r.set(id, prev !== undefined && valor(prev) === valor(id) ? r.get(prev)! : i + 1); });
        return r;
      };
      const anot = puesto((id) => pts.get(id)!.pf);
      const reci = puesto((id) => -pts.get(id)!.pc);
      for (const id of ids) salida.set(id, anot.get(id)! + reci.get(id)!);
    }
    return salida;
  }
  rank(id: string, conf: boolean) { return (conf ? this.rankConf : this.rankLiga).get(id)!; }

  /** Touchdowns netos, solo si todos sus partidos los traen. */
  touchdowns(id: string): number | null {
    let n = 0;
    for (const j of this.juegos.get(id)!) { if (j.td == null) return null; n += j.td - j.tdc!; }
    return n;
  }

  moneda(id: string, grupo: string[]): number {
    return -fnv(`${this.semilla}|${[...grupo].sort().join(",")}|${id}`);
  }
}

/** FNV-1a de 32 bits: la moneda determinista. */
export function fnv(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

type Paso = { paso: PasoDesempate; valor: (id: string, grupo: string[]) => number | null };

/** Deja a los mejores de un paso; null en cualquiera = el paso no aplica y se salta. */
function filtrar(libro: Libro, grupo: string[], paso: Paso): string[] | null {
  const v = new Map<string, number>();
  for (const id of grupo) { const x = paso.valor(id, grupo); if (x == null) return null; v.set(id, x); }
  const max = Math.max(...v.values());
  return grupo.filter((id) => v.get(id)! >= max - EPS);
}

function pasosDivision(l: Libro): Paso[] {
  return [
    { paso: "cara_a_cara", valor: (id, g) => porcentaje(l.contra(id, new Set(g.filter((x) => x !== id)))) },
    { paso: "division", valor: (id) => porcentaje(l.enDivision(id)) },
    { paso: "comunes", valor: (id, g) => { const c = l.comunes(g); return c.size ? porcentaje(l.contra(id, c)) : null; } },
    { paso: "conferencia", valor: (id) => porcentaje(l.enConferencia(id)) },
    { paso: "fuerza_victorias", valor: (id) => l.fuerza(id, true) },
    { paso: "fuerza_calendario", valor: (id) => l.fuerza(id, false) },
    { paso: "ranking_conferencia", valor: (id) => -l.rank(id, true) },
    { paso: "ranking_liga", valor: (id) => -l.rank(id, false) },
    { paso: "netos_comunes", valor: (id, g) => { const c = l.comunes(g); const p = l.puntos(id, (j) => c.has(j.rival)); return p.pf - p.pc; } },
    { paso: "netos", valor: (id) => { const p = l.puntos(id); return p.pf - p.pc; } },
    { paso: "touchdowns", valor: (id) => l.touchdowns(id) },
    { paso: "moneda", valor: (id, g) => l.moneda(id, g) },
  ];
}

function pasosComodin(l: Libro, dos: boolean): Paso[] {
  const conf = (id: string) => l.eq.get(id)!.conferencia;
  const caraACara: Paso = dos
    ? { paso: "cara_a_cara", valor: (id, g) => { const otro = new Set(g.filter((x) => x !== id)); const m = l.contra(id, otro); return jugados(m) ? porcentaje(m) : null; } }
    : { paso: "barrida", valor: (id, g) => barrida(l, id, g) };
  return [
    caraACara,
    { paso: "conferencia", valor: (id) => porcentaje(l.enConferencia(id)) },
    { paso: "comunes", valor: (id, g) => { const c = l.comunes(g); const m = l.contra(id, c); return jugados(m) >= 4 ? porcentaje(m) : null; } },
    { paso: "fuerza_victorias", valor: (id) => l.fuerza(id, true) },
    { paso: "fuerza_calendario", valor: (id) => l.fuerza(id, false) },
    { paso: "ranking_conferencia", valor: (id) => -l.rank(id, true) },
    { paso: "ranking_liga", valor: (id) => -l.rank(id, false) },
    { paso: "netos_conferencia", valor: (id) => { const p = l.puntos(id, (j) => conf(j.rival) === conf(id)); return p.pf - p.pc; } },
    { paso: "netos", valor: (id) => { const p = l.puntos(id); return p.pf - p.pc; } },
    { paso: "touchdowns", valor: (id) => l.touchdowns(id) },
    { paso: "moneda", valor: (id, g) => l.moneda(id, g) },
  ];
}

/**
 * La barrida, para tres o más de divisiones distintas: 1 si le ganó a todos
 * los demás, −1 si perdió con todos, 0 si ninguna. Si nadie barrió ni fue
 * barrido, el paso no aplica (null en todos).
 */
function barrida(l: Libro, id: string, g: string[]): number | null {
  const estado = (x: string) => {
    let gano = true, perdio = true;
    for (const o of g) {
      if (o === x) continue;
      const m = l.contra(x, new Set([o]));
      if (!jugados(m)) { gano = false; perdio = false; break; }
      if (m.p || m.e) gano = false;
      if (m.g || m.e) perdio = false;
    }
    return gano ? 1 : perdio ? -1 : 0;
  };
  if (g.every((x) => estado(x) === 0)) return null;
  return estado(id);
}

type Ganador = { id: string; paso: PasoDesempate };

/** Quién gana un empate de división. Reinicia en el paso 1 cuando alguien se separa. */
function mejorDivision(l: Libro, grupo: string[]): Ganador {
  if (grupo.length === 1) return { id: grupo[0]!, paso: "cara_a_cara" };
  for (const paso of pasosDivision(l)) {
    const quedan = filtrar(l, grupo, paso);
    if (!quedan || quedan.length === grupo.length) continue;
    if (quedan.length === 1) return { id: quedan[0]!, paso: paso.paso };
    return mejorDivision(l, quedan);
  }
  return { id: [...grupo].sort()[0]!, paso: "moneda" };
}

/** Quién gana un empate de comodín (o de siembra entre campeones). */
function mejorComodin(l: Libro, grupo: string[], ordenDiv: Map<string, number>): Ganador {
  if (grupo.length === 1) return { id: grupo[0]!, paso: "conferencia" };
  const divs = new Set(grupo.map((id) => l.eq.get(id)!.division));
  if (divs.size === 1) return mejorDivision(l, grupo);
  if (grupo.length >= 3) {
    // Paso 1 de tres o más: solo el mejor de cada división, con su orden de división.
    const mejores = [...divs].map((d) => grupo.filter((id) => l.eq.get(id)!.division === d).sort((a, b) => ordenDiv.get(a)! - ordenDiv.get(b)!)[0]!);
    if (mejores.length < grupo.length) {
      const g = mejorComodin(l, mejores, ordenDiv);
      return mejores.length === 1 ? { id: g.id, paso: "mejor_de_division" } : g;
    }
  }
  for (const paso of pasosComodin(l, grupo.length === 2)) {
    const quedan = filtrar(l, grupo, paso);
    if (!quedan || quedan.length === grupo.length) continue;
    if (quedan.length === 1) return { id: quedan[0]!, paso: paso.paso };
    return mejorComodin(l, quedan, ordenDiv);
  }
  return { id: [...grupo].sort()[0]!, paso: "moneda" };
}

/**
 * Ordena un conjunto por récord y, entre empatados, saca uno a uno al mejor
 * con `mejor` (que vuelve a empezar con los que quedan). Anota el motivo.
 */
function ordenar(l: Libro, ids: string[], mejor: (g: string[]) => Ganador, ambito: Motivo["ambito"], motivos: Record<string, Motivo>, pisar = false): string[] {
  const resto = [...ids];
  const salida: string[] = [];
  while (resto.length) {
    const max = Math.max(...resto.map((id) => l.pct(id)));
    const empatados = resto.filter((id) => l.pct(id) >= max - EPS);
    const g = empatados.length === 1 ? { id: empatados[0]!, paso: null } : mejor(empatados);
    if (g.paso && (pisar || !motivos[g.id])) motivos[g.id] = { paso: g.paso, sobre: empatados.filter((x) => x !== g.id), ambito };
    salida.push(g.id);
    resto.splice(resto.indexOf(g.id), 1);
  }
  return salida;
}

/**
 * La siembra completa. `semilla` decide las monedas (la misma entrada da
 * siempre la misma salida). Partidos con equipos desconocidos se ignoran.
 */
export function sembrarNfl(equipos: EquipoNfl[], resultados: ResultadoNfl[], semilla = ""): SiembraNfl {
  const l = new Libro(equipos, resultados, semilla);
  const motivos: Record<string, Motivo> = {};
  const porDiv = new Map<string, string[]>();
  for (const e of equipos) porDiv.set(e.division, [...(porDiv.get(e.division) ?? []), e.id]);
  const divisiones: Record<string, string[]> = {};
  const ordenDiv = new Map<string, number>();
  for (const [d, ids] of [...porDiv].sort(([a], [b]) => a.localeCompare(b))) {
    divisiones[d] = ordenar(l, ids, (g) => mejorDivision(l, g), "division", motivos);
    divisiones[d]!.forEach((id, i) => ordenDiv.set(id, i));
  }
  const conferencia = (c: Conferencia): SiembraConferencia => {
    const divs = Object.keys(divisiones).filter((d) => l.eq.get(divisiones[d]![0]!)!.conferencia === c);
    const campeones = ordenar(l, divs.map((d) => divisiones[d]![0]!), (g) => mejorComodin(l, g, ordenDiv), "comodin", motivos);
    // El resto, uno a la vez: el mejor récord; entre empatados, el procedimiento de comodín.
    const resto = divs.flatMap((d) => divisiones[d]!.slice(1));
    // Para quien no ganó su división, lo que importa es el motivo del comodín.
    const orden = ordenar(l, resto, (g) => mejorComodin(l, g, ordenDiv), "comodin", motivos, true);
    return { sembrados: [...campeones, ...orden.slice(0, 3)], fuera: orden.slice(3) };
  };
  const registros: Record<string, Marca> = {};
  for (const [id, m] of l.total) registros[id] = m;
  return { AFC: conferencia("AFC"), NFC: conferencia("NFC"), divisiones, motivos, registros };
}

// ── La llave ────────────────────────────────────────────────────────────────

export type Cruce = { ronda: "comodines" | "divisional" | "conferencia" | "super_bowl"; clave: string; local: string; visita: string; ganador: string };
export type LlaveNfl = { cruces: Cruce[]; campeon: string };

/**
 * La postemporada a partir de la siembra. `elegir` decide cada cruce (lo que
 * eligió la persona, o el favorito); recibe al local primero. En el Super Bowl
 * no hay local de verdad: va primero el de la AFC.
 */
export function llaveNfl(siembra: Pick<SiembraNfl, "AFC" | "NFC">, elegir: (c: Omit<Cruce, "ganador">) => string): LlaveNfl {
  const cruces: Cruce[] = [];
  const jugar = (c: Omit<Cruce, "ganador">) => {
    const g = elegir(c);
    const ganador = g === c.local || g === c.visita ? g : c.local;
    cruces.push({ ...c, ganador });
    return ganador;
  };
  const final: Record<Conferencia, string> = { AFC: "", NFC: "" };
  for (const conf of ["AFC", "NFC"] as const) {
    const s = siembra[conf].sembrados;
    const lugar = (id: string) => s.indexOf(id);
    const vivos = [s[0]!, ...[[1, 6], [2, 5], [3, 4]].map(([a, b], i) => jugar({ ronda: "comodines", clave: `${conf}-c${i + 1}`, local: s[a!]!, visita: s[b!]! }))].sort((a, b) => lugar(a) - lugar(b));
    const div = [jugar({ ronda: "divisional", clave: `${conf}-d1`, local: vivos[0]!, visita: vivos[3]! }), jugar({ ronda: "divisional", clave: `${conf}-d2`, local: vivos[1]!, visita: vivos[2]! })].sort((a, b) => lugar(a) - lugar(b));
    final[conf] = jugar({ ronda: "conferencia", clave: `${conf}-f`, local: div[0]!, visita: div[1]! });
  }
  const campeon = jugar({ ronda: "super_bowl", clave: "sb", local: final.AFC, visita: final.NFC });
  return { cruces, campeon };
}
