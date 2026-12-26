/**
 * JAFFETT23 · De API-Sports a nuestro modelo
 * ---------------------------------------------------------------------------
 * Funciones puras: reciben lo que contesta API-Sports y devuelven el JSON que
 * acomoda `ingesta_liga()` en la base. Sin red ni base, con pruebas.
 */
import IDENTIDADES from "./identidades.json" with { type: "json" };
import type { LigaApi } from "./ligas.ts";

export type Estatus = "programado" | "en_curso" | "final" | "pospuesto" | "cancelado";
export type Tipo = "regular" | "eliminatoria" | "pretemporada";

export type Ronda = { temporada: string; nombreTemporada: string; clave: string; nombre: string; tipo: Tipo; cuentaParaTabla: boolean };

export type PartidoIngesta = {
  id: string; temporada: string; jornada: string; local: string; visitante: string; inicia_en: string;
  estatus: Estatus; goles_local: number | null; goles_visitante: number | null; penales: "local" | "visitante" | null;
  minuto: string | null; estadio: string | null; ciudad: string | null;
};
export type EquipoIngesta = { id: string; nombre: string; corto: string; abrev: string; c1: string | null; c2: string | null; division?: string | null };
export type TemporadaIngesta = { clave: string; nombre: string; vigente: boolean; inicia: string; termina: string };
export type JornadaIngesta = { clave: string; temporada: string; numero: number; nombre: string; tipo: Tipo; cuenta_para_tabla: boolean };
export type Carga = { liga: string; proveedor: "api-sports"; temporadas: TemporadaIngesta[]; jornadas: JornadaIngesta[]; equipos: EquipoIngesta[]; partidos: PartidoIngesta[] };

// ── Estatus ────────────────────────────────────────────────────────────────

const FUTBOL: Record<string, Estatus> = {
  TBD: "programado", NS: "programado",
  "1H": "en_curso", HT: "en_curso", "2H": "en_curso", ET: "en_curso", BT: "en_curso", P: "en_curso", SUSP: "en_curso", INT: "en_curso", LIVE: "en_curso",
  FT: "final", AET: "final", PEN: "final",
  PST: "pospuesto",
  CANC: "cancelado", ABD: "cancelado", AWD: "cancelado", WO: "cancelado",
};
const AMERICANO: Record<string, Estatus> = {
  NS: "programado",
  Q1: "en_curso", Q2: "en_curso", Q3: "en_curso", Q4: "en_curso", OT: "en_curso", HT: "en_curso", BT: "en_curso",
  FT: "final", AOT: "final",
  PST: "pospuesto", CANC: "cancelado",
};
export const estatusFutbol = (corto: string): Estatus => FUTBOL[corto] ?? "programado";

/** Lo que la NFL dice de un partido. Entre cuartos llega `short: null` con `long: "End of Period"`. */
export type EstadoAmericano = { short: string | null; long?: string | null; timer?: string | null };
type Cuartos = { quarter_1?: number | null; quarter_2?: number | null; quarter_3?: number | null; quarter_4?: number | null; overtime?: number | null; total: number | null };
export type MarcadorAmericano = { home: Cuartos; away: Cuartos };

/**
 * Un estado que no conocemos no puede devolver a «programado» un partido que ya tiene marcador: el
 * 25 dic 2026 Seahawks–Rams pasó a «End of Period» entre cuartos, perdió su marcador en la app y se
 * cerraron las tarjetas de todos con el partido a medias.
 */
export function estatusAmericano(e: EstadoAmericano, m?: MarcadorAmericano): Estatus {
  const conocido = e.short ? AMERICANO[e.short] : undefined;
  if (conocido) return conocido;
  if (/^(end of|half|delay|suspend|interrupt)/i.test(e.long ?? "")) return "en_curso";
  if (/^(finished|final|after over)/i.test(e.long ?? "")) return "final";
  if (/^postponed/i.test(e.long ?? "")) return "pospuesto";
  if (/^cancel/i.test(e.long ?? "")) return "cancelado";
  if (/^not started/i.test(e.long ?? "")) return "programado";
  return m && (m.home.total != null || m.away.total != null) ? "en_curso" : "programado";
}

/** «Q2 08:31» tal como viene. Entre cuartos no hay reloj: el último cuarto con puntos, en 0:00. */
export function minutoAmericano(e: EstadoAmericano, m?: MarcadorAmericano): string {
  if (e.short) return [e.short, e.timer].filter(Boolean).join(" ");
  const jugado = (k: "quarter_1" | "quarter_2" | "quarter_3" | "quarter_4" | "overtime") => m?.home[k] != null || m?.away[k] != null;
  if (jugado("overtime")) return "OT 0:00";
  for (const n of [4, 3, 2, 1] as const) if (jugado(`quarter_${n}`)) return `Q${n} 0:00`;
  return "";
}

// ── Rondas ─────────────────────────────────────────────────────────────────

const FASES: Record<string, string> = {
  "Knockout Round Play-offs": "Playoff", "Round of 32": "Dieciseisavos", "Round of 16": "Octavos de final",
  "Quarter-finals": "Cuartos de final", "Semi-finals": "Semifinales", Final: "Final", "Play-in": "Play-in", "Reclasificación": "Play-in",
};
const PREVIAS = /^(1st|2nd|3rd) Qualifying Round$|^Play-offs$|^Preliminary/;

/**
 * La ronda de un partido de futbol. En la Liga MX la temporada es el torneo
 * (Apertura o Clausura); la Liguilla pertenece al torneo que acaba de jugarse,
 * así que `torneoVigente` dice cuál era. null si la ronda no se juega (las
 * previas de la Champions).
 */
export function rondaFutbol(liga: LigaApi, ronda: string, torneoVigente?: string): Ronda | null {
  if (PREVIAS.test(ronda)) return null;
  const regular = ronda.match(/^(.*) - (\d+)$/);
  // El proveedor a veces antepone el torneo a la fase: «Apertura - Semi-finals». La fase se
  // nombra sin él («Semifinales»); la clave se queda como llegó, que es la identidad de la jornada.
  const conTorneo = regular ? null : ronda.match(/^(Apertura|Clausura) - (.+)$/);
  const fase = conTorneo?.[2] ?? ronda;
  let temporada: string, nombreTemporada: string;
  if (liga.clave === "liga-mx") {
    const torneo = regular?.[1] ?? conTorneo?.[1] ?? torneoVigente ?? "Apertura";
    const anio = torneo === "Clausura" ? liga.temporada + 1 : liga.temporada;
    temporada = `${torneo.toLowerCase()}-${anio}`; nombreTemporada = `${torneo} ${anio}`;
  } else {
    temporada = `${liga.temporada}`; nombreTemporada = `${liga.temporada}-${String(liga.temporada + 1).slice(2)}`;
  }
  if (regular) return { temporada, nombreTemporada, clave: ronda, nombre: `Jornada ${regular[2]}`, tipo: "regular", cuentaParaTabla: true };
  return { temporada, nombreTemporada, clave: ronda, nombre: FASES[fase] ?? fase, tipo: "eliminatoria", cuentaParaTabla: true };
}

const POSTEMPORADA: Record<string, string> = {
  "Wild Card": "Comodines", "Divisional Round": "Divisional", "Conference Championships": "Campeonatos de conferencia", "Super Bowl": "Super Bowl",
};

/** La ronda de un partido de la NFL. La pretemporada no cuenta para la tabla; el Pro Bowl no se juega. */
export function rondaAmericano(liga: LigaApi, etapa: string, semana: string): Ronda | null {
  if (semana === "Pro Bowl") return null;
  const temporada = `${liga.temporada}`, nombreTemporada = `${liga.temporada}`;
  const n = semana.match(/^Week (\d+)$/)?.[1];
  if (etapa === "Pre Season") {
    const nombre = n ? `Pretemporada ${n}` : "Hall of Fame";
    return { temporada, nombreTemporada, clave: `pre:${semana}`, nombre, tipo: "pretemporada", cuentaParaTabla: false };
  }
  if (etapa === "Post Season") return { temporada, nombreTemporada, clave: `post:${semana}`, nombre: POSTEMPORADA[semana] ?? semana, tipo: "eliminatoria", cuentaParaTabla: true };
  return { temporada, nombreTemporada, clave: semana, nombre: n ? `Semana ${n}` : semana, tipo: "regular", cuentaParaTabla: true };
}

// ── Partidos ───────────────────────────────────────────────────────────────

type FixtureFutbol = {
  fixture: { id: number; date: string; venue?: { name?: string | null; city?: string | null }; status: { short: string; elapsed?: number | null; extra?: number | null } };
  league: { round: string };
  teams: { home: { id: number }; away: { id: number } };
  goals: { home: number | null; away: number | null };
  score: { penalty: { home: number | null; away: number | null } };
};

export function minutoFutbol(corto: string, transcurrido?: number | null, extra?: number | null): string | null {
  if (corto === "HT") return "MT";
  if (corto === "P") return "Penales";
  if (!["1H", "2H", "ET"].includes(corto) || transcurrido == null) return null;
  return extra ? `${transcurrido}+${extra}'` : `${transcurrido}'`;
}

export function partidoFutbol(f: FixtureFutbol, ronda: Ronda): PartidoIngesta {
  const estatus = estatusFutbol(f.fixture.status.short);
  const pl = f.score.penalty.home, pv = f.score.penalty.away;
  const penales = f.fixture.status.short === "PEN" && pl != null && pv != null && pl !== pv ? (pl > pv ? "local" : "visitante") : null;
  const conMarcador = estatus === "final" || estatus === "en_curso";
  return {
    id: `futbol:${f.fixture.id}`, temporada: ronda.temporada, jornada: ronda.clave,
    local: String(f.teams.home.id), visitante: String(f.teams.away.id), inicia_en: f.fixture.date, estatus,
    goles_local: conMarcador ? f.goals.home : null, goles_visitante: conMarcador ? f.goals.away : null, penales,
    minuto: minutoFutbol(f.fixture.status.short, f.fixture.status.elapsed, f.fixture.status.extra),
    estadio: f.fixture.venue?.name ?? null, ciudad: f.fixture.venue?.city ?? null,
  };
}

type JuegoAmericano = {
  game: { id: number; stage: string; week: string; date: { timestamp: number }; venue?: { name?: string | null; city?: string | null }; status: EstadoAmericano };
  teams: { home: { id: number | null }; away: { id: number | null } };
  scores: MarcadorAmericano;
};

export function partidoAmericano(g: JuegoAmericano, ronda: Ronda): PartidoIngesta | null {
  if (!g.teams.home.id || !g.teams.away.id) return null;
  const estatus = estatusAmericano(g.game.status, g.scores);
  const conMarcador = estatus === "final" || estatus === "en_curso";
  const reloj = estatus === "en_curso" ? minutoAmericano(g.game.status, g.scores) : null;
  return {
    id: `americano:${g.game.id}`, temporada: ronda.temporada, jornada: ronda.clave,
    local: String(g.teams.home.id), visitante: String(g.teams.away.id),
    inicia_en: new Date(g.game.date.timestamp * 1000).toISOString(), estatus,
    goles_local: conMarcador ? g.scores.home.total : null, goles_visitante: conMarcador ? g.scores.away.total : null, penales: null,
    minuto: reloj, estadio: g.game.venue?.name ?? null, ciudad: g.game.venue?.city ?? null,
  };
}

// ── Equipos ────────────────────────────────────────────────────────────────

type Identidad = { nombre: string; corto: string; abrev: string; c1: string | null; c2: string | null; division?: string | null };
const IDS = IDENTIDADES as Record<string, Identidad>;

export function equipo(liga: string, id: number, nombre: string, codigo?: string | null): EquipoIngesta {
  const i = IDS[`${liga}:${id}`];
  return {
    id: String(id), nombre: i?.nombre ?? nombre, corto: i?.corto ?? nombre,
    abrev: (i?.abrev ?? codigo ?? nombre.slice(0, 3)).toUpperCase(), c1: i?.c1 ?? null, c2: i?.c2 ?? null,
    ...(i && "division" in i ? { division: i.division ?? null } : {}),
  };
}

// ── La carga completa ──────────────────────────────────────────────────────

/**
 * Junta rondas y partidos en la carga de una liga. Las jornadas se numeran con
 * `porOrden`; la temporada vigente es la del próximo partido
 * sin terminar (o la última, si ya no queda ninguno).
 */
export function armarCarga(liga: LigaApi, filas: { ronda: Ronda; partido: PartidoIngesta }[], equipos: EquipoIngesta[], ahora: Date): Carga {
  const temporadas = new Map<string, TemporadaIngesta>();
  const rondas = new Map<string, { ronda: Ronda; primero: string }>();
  for (const { ronda, partido } of filas) {
    const t = temporadas.get(ronda.temporada);
    if (!t) temporadas.set(ronda.temporada, { clave: ronda.temporada, nombre: ronda.nombreTemporada, vigente: false, inicia: partido.inicia_en.slice(0, 10), termina: partido.inicia_en.slice(0, 10) });
    else { if (partido.inicia_en.slice(0, 10) < t.inicia) t.inicia = partido.inicia_en.slice(0, 10); if (partido.inicia_en.slice(0, 10) > t.termina) t.termina = partido.inicia_en.slice(0, 10); }
    const k = `${ronda.temporada}:${ronda.clave}`;
    const r = rondas.get(k);
    if (!r || partido.inicia_en < r.primero) rondas.set(k, { ronda, primero: partido.inicia_en });
  }
  const jornadas: JornadaIngesta[] = [];
  for (const t of temporadas.values()) {
    [...rondas.values()].filter((r) => r.ronda.temporada === t.clave).sort(porOrden)
      .forEach((r, i) => jornadas.push({ clave: r.ronda.clave, temporada: t.clave, numero: i + 1, nombre: r.ronda.nombre, tipo: r.ronda.tipo, cuenta_para_tabla: r.ronda.cuentaParaTabla }));
  }
  const pendientes = filas.filter((f) => f.partido.estatus !== "final" && f.partido.estatus !== "cancelado" && new Date(f.partido.inicia_en) >= new Date(ahora.getTime() - 6 * 3600_000))
    .sort((a, b) => a.partido.inicia_en.localeCompare(b.partido.inicia_en));
  const vigente = pendientes[0]?.ronda.temporada ?? [...temporadas.values()].sort((a, b) => b.termina.localeCompare(a.termina))[0]?.clave;
  for (const t of temporadas.values()) t.vigente = t.clave === vigente;
  const usados = new Set(filas.flatMap((f) => [f.partido.local, f.partido.visitante]));
  return { liga: liga.clave, proveedor: "api-sports", temporadas: [...temporadas.values()], jornadas, equipos: equipos.filter((e) => usados.has(e.id)), partidos: filas.map((f) => f.partido) };
}

/**
 * El orden de las jornadas: pretemporada, fase regular y eliminatorias. La fase
 * regular va por su número y no por la fecha: un partido adelantado de la
 * Jornada 23 no la cuela entre la 14 y la 15. Lo demás, por fecha.
 */
const FASE = { pretemporada: 0, regular: 1, eliminatoria: 2 } as const;
const numeroDe = (clave: string) => Number(clave.match(/(\d+)$/)?.[1] ?? NaN);
function porOrden(a: { ronda: Ronda; primero: string }, b: { ronda: Ronda; primero: string }): number {
  if (a.ronda.tipo !== b.ronda.tipo) return FASE[a.ronda.tipo] - FASE[b.ronda.tipo];
  const na = numeroDe(a.ronda.clave), nb = numeroDe(b.ronda.clave);
  if (a.ronda.tipo === "regular" && !Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  return a.primero.localeCompare(b.primero);
}

/** Para la Liga MX: a qué torneo pertenece una fase final, por la fecha. */
export function torneoPorFecha(regulares: { torneo: string; fecha: string }[], fecha: string): string | undefined {
  return regulares.filter((r) => r.fecha <= fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]?.torneo;
}
