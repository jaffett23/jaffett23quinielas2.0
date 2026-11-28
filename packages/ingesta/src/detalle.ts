/**
 * JAFFETT23 · El detalle de un partido, de API-Sports a lo que pinta la ficha
 * ---------------------------------------------------------------------------
 * Funciones puras. Lo que sale de aquí es el JSON que guarda `partido_detalle`
 * y que la app lee tal cual: sin fotos ni escudos, solo nombres y números.
 *
 * Tres cosas que los datos enseñaron (28 de noviembre de 2026):
 *   · en un cambio, `player` es quien SALE y `assist` quien ENTRA;
 *   · una tarjeta sin id de jugador es del cuerpo técnico;
 *   · los goles esperados llegan como texto («0.99») y la posesión como «75%».
 */
export type Lado = "local" | "visitante";
export type TipoEvento = "gol" | "penal" | "autogol" | "penal_fallado" | "amarilla" | "roja" | "cambio" | "var";

export type Evento = { m: number; x: number | null; tipo: TipoEvento; lado: Lado; jugador: string | null; otro: string | null; dt: boolean };
export type Estadistica = { c: string; l: number; v: number; u: "" | "%" };
export type Jugador = { n: number | null; nombre: string; pos: string | null; fila: number | null };
export type Alineacion = { formacion: string | null; dt: string | null; once: Jugador[]; banca: Jugador[] };
/** `cruzado`: aquel día el local fue el visitante de hoy. Los goles van en el orden de aquel partido. */
export type Previo = { fecha: string; cruzado: boolean; gl: number; gv: number };
/** El americano no tiene minuto a minuto: tiene anotaciones, con el marcador que dejan. */
export type Anotacion = { cuarto: number; reloj: string | null; tipo: string; lado: Lado; jugador: string | null; texto: string | null; ml: number | null; mv: number | null };
export type Dato = { c: string; l: string; v: string };

/** Los mejor calificados del partido (0 a 10). El primero es la figura. */
export type Figura = { nombre: string; lado: Lado; calificacion: number; minutos: number; goles: number; asistencias: number; tiros: number; pases: number };
export type DetalleFutbol = { eventos: Evento[]; estadisticas: Estadistica[]; alineaciones: { local: Alineacion; visitante: Alineacion } | null; figuras: Figura[] };
/** Lo que el proveedor espera del partido, en porcentajes. El «consejo» de apuestas no se guarda. */
export type Prediccion = { local: number; empate: number; visitante: number; forma: [number, number]; ataque: [number, number]; defensa: [number, number]; total: [number, number] };
export type Baja = { jugador: string; duda: boolean; motivo: string | null };
export type LiderJuego = { grupo: "pase" | "carrera" | "recepcion"; jugador: string; lado: Lado; linea: string };
export type DetalleAmericano = { anotaciones: Anotacion[]; datos: Dato[] };

// ── Futbol ─────────────────────────────────────────────────────────────────

type EventoApi = { time: { elapsed: number | null; extra: number | null }; team: { id: number }; player: { id: number | null; name: string | null }; assist: { id: number | null; name: string | null }; type: string; detail: string };
type JugadorApi = { player: { id: number | null; name: string | null; number: number | null; pos: string | null; grid: string | null } };
type AlineacionApi = { team: { id: number }; formation: string | null; coach: { name: string | null } | null; startXI: JugadorApi[] | null; substitutes: JugadorApi[] | null };
type EstadisticasApi = { team: { id: number }; statistics: { type: string; value: number | string | null }[] };
export type FixtureDetalle = {
  fixture: { id: number; date: string; status: { short: string } };
  teams: { home: { id: number; name: string }; away: { id: number; name: string } };
  goals: { home: number | null; away: number | null };
  events?: EventoApi[] | null; lineups?: AlineacionApi[] | null; statistics?: EstadisticasApi[] | null;
  players?: { team: { id: number }; players: JugadorPartidoApi[] }[] | null;
};
type JugadorPartidoApi = { player: { name: string | null }; statistics: { games: { minutes: number | null; rating: string | null }; shots: { total: number | null }; goals: { total: number | null; assists: number | null }; passes: { total: number | null } }[] };

/** Para ser figura hay que haber jugado: con menos, un suplente de 20 minutos le gana a todos. */
export const MINUTOS_FIGURA = 45;

export function figuras(f: FixtureDetalle, cuantas = 3): Figura[] {
  const todos: Figura[] = [];
  for (const equipo of f.players ?? []) {
    for (const j of equipo.players) {
      const s = j.statistics[0], nota = parseFloat(s?.games.rating ?? "");
      if (!s || !j.player.name || !Number.isFinite(nota)) continue;
      todos.push({ nombre: j.player.name, lado: equipo.team.id === f.teams.home.id ? "local" : "visitante", calificacion: nota, minutos: s.games.minutes ?? 0,
        goles: s.goals.total ?? 0, asistencias: s.goals.assists ?? 0, tiros: s.shots.total ?? 0, pases: s.passes.total ?? 0 });
    }
  }
  const jugaron = todos.filter((j) => j.minutos >= MINUTOS_FIGURA);
  return (jugaron.length ? jugaron : todos).sort((a, b) => b.calificacion - a.calificacion).slice(0, cuantas);
}

function tipoDe(e: EventoApi): TipoEvento | null {
  const d = e.detail.toLowerCase();
  if (e.type === "Goal") return d.includes("own") ? "autogol" : d.includes("missed") ? "penal_fallado" : d.includes("penalty") ? "penal" : "gol";
  if (e.type === "Card") return d.includes("yellow") && !d.includes("second") ? "amarilla" : "roja";
  if (e.type.toLowerCase() === "subst") return "cambio";
  if (e.type === "Var") return "var";
  return null;
}

/** Las estadísticas que enseña la ficha, en su orden. Las demás no se guardan. */
const ESTADISTICAS: [string, string, "" | "%"][] = [
  ["Ball Possession", "posesion", "%"], ["Total Shots", "tiros", ""], ["Shots on Goal", "a_puerta", ""],
  ["expected_goals", "esperados", ""], ["Total passes", "pases", ""], ["Corner Kicks", "corners", ""], ["Fouls", "faltas", ""],
];
const numero = (v: number | string | null | undefined): number => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace("%", ""));
  return Number.isFinite(n) ? n : 0;
};
const jugador = (j: JugadorApi): Jugador => ({ n: j.player.number, nombre: j.player.name ?? "", pos: j.player.pos, fila: j.player.grid ? Number(j.player.grid.split(":")[0]) : null });
const alineacion = (a: AlineacionApi): Alineacion => ({
  formacion: a.formation, dt: a.coach?.name ?? null,
  // Por líneas, de la portería al ataque; dentro de la línea, como los manda el proveedor.
  once: (a.startXI ?? []).map(jugador).sort((x, y) => (x.fila ?? 9) - (y.fila ?? 9)),
  banca: (a.substitutes ?? []).map(jugador),
});

export function detalleFutbol(f: FixtureDetalle): DetalleFutbol {
  const lado = (equipo: number): Lado => (equipo === f.teams.home.id ? "local" : "visitante");
  const eventos: Evento[] = [];
  for (const e of f.events ?? []) {
    const tipo = tipoDe(e);
    if (!tipo || e.time.elapsed == null) continue;
    eventos.push({ m: e.time.elapsed, x: e.time.extra, tipo, lado: lado(e.team.id), jugador: e.player.name, otro: e.assist.name, dt: e.type === "Card" && e.player.id == null });
  }
  const local = f.statistics?.find((s) => s.team.id === f.teams.home.id), visitante = f.statistics?.find((s) => s.team.id === f.teams.away.id);
  const valor = (s: EstadisticasApi | undefined, tipo: string) => s?.statistics.find((x) => x.type === tipo)?.value;
  const estadisticas: Estadistica[] = local && visitante
    ? ESTADISTICAS.filter(([tipo]) => valor(local, tipo) != null || valor(visitante, tipo) != null)
        .map(([tipo, c, u]) => ({ c, l: numero(valor(local, tipo)), v: numero(valor(visitante, tipo)), u }))
    : [];
  const al = f.lineups?.find((a) => a.team.id === f.teams.home.id), av = f.lineups?.find((a) => a.team.id === f.teams.away.id);
  return { eventos, estadisticas, alineaciones: al && av && al.startXI?.length && av.startXI?.length ? { local: alineacion(al), visitante: alineacion(av) } : null, figuras: figuras(f) };
}

/** Los últimos enfrentamientos ya jugados, el más reciente primero; el propio partido no cuenta. */
export function previos(lista: FixtureDetalle[], idPartido: number, idLocal: number, cuantos = 5): Previo[] {
  return lista
    .filter((f) => f.fixture.id !== idPartido && ["FT", "AET", "PEN"].includes(f.fixture.status.short) && f.goals.home != null && f.goals.away != null)
    .sort((a, b) => b.fixture.date.localeCompare(a.fixture.date)).slice(0, cuantos)
    .map((f) => ({ fecha: f.fixture.date.slice(0, 10), cruzado: f.teams.home.id !== idLocal, gl: f.goals.home!, gv: f.goals.away! }));
}

// ── Predicción y bajas ─────────────────────────────────────────────────────

type ParApi = { home: string | null; away: string | null };
export type PrediccionApi = { predictions: { percent: { home: string | null; draw: string | null; away: string | null } }; comparison: { form: ParApi; att: ParApi; def: ParApi; total: ParApi } };

export function prediccion(p: PrediccionApi | undefined): Prediccion | null {
  if (!p) return null;
  const par = (x: ParApi): [number, number] => [numero(x.home), numero(x.away)];
  const pc = p.predictions.percent;
  if (pc.home == null || pc.draw == null || pc.away == null) return null;
  return { local: numero(pc.home), empate: numero(pc.draw), visitante: numero(pc.away), forma: par(p.comparison.form), ataque: par(p.comparison.att), defensa: par(p.comparison.def), total: par(p.comparison.total) };
}

type BajaApi = { team: { id: number }; player: { name: string | null; type: string | null; reason: string | null } };

/** «Missing Fixture» es baja; lo demás («Questionable») es duda. El motivo va en inglés: lo traduce la app. */
export function bajas(lista: BajaApi[], idLocal: number): { local: Baja[]; visitante: Baja[] } {
  const de = (local: boolean) => lista.filter((b) => (b.team.id === idLocal) === local && b.player.name)
    .map((b) => ({ jugador: b.player.name!, duda: b.player.type !== "Missing Fixture", motivo: b.player.reason }));
  return { local: de(true), visitante: de(false) };
}

// ── Americano ──────────────────────────────────────────────────────────────

type AnotacionApi = { quarter: string | null; minute: string | null; team: { id: number | null }; player: { name: string | null } | null; type: string | null; comment: string | null; score: { home: number | null; away: number | null } | null };
type EquipoStats = { team: { id: number }; statistics: Record<string, Record<string, number | string | null>> };

const CUARTO: Record<string, number> = { First: 1, Second: 2, Third: 3, Fourth: 4, Overtime: 5 };

export function detalleAmericano(eventos: AnotacionApi[], stats: EquipoStats[], idLocal: number): DetalleAmericano {
  const anotaciones: Anotacion[] = eventos.filter((e) => e.team.id != null).map((e) => ({
    cuarto: CUARTO[e.quarter ?? ""] ?? 0, reloj: e.minute, tipo: e.type ?? "", lado: e.team.id === idLocal ? "local" : "visitante",
    jugador: e.player?.name ?? null, texto: e.comment, ml: e.score?.home ?? null, mv: e.score?.away ?? null,
  }));
  const l = stats.find((s) => s.team.id === idLocal)?.statistics, v = stats.find((s) => s.team.id !== idLocal)?.statistics;
  const par = (c: string, grupo: string, campo: string): Dato | null => {
    const a = l?.[grupo]?.[campo], b = v?.[grupo]?.[campo];
    return a == null && b == null ? null : { c, l: String(a ?? "–"), v: String(b ?? "–") };
  };
  // «posession» y «rushings» van así: es como los escribe el proveedor.
  const datos = [
    par("yardas", "yards", "total"), par("pase", "passing", "total"), par("carrera", "rushings", "total"),
    par("primeros", "first_downs", "total"), par("terceras", "first_downs", "third_down_efficiency"),
    par("perdidas", "turnovers", "total"), par("posesion", "posession", "total"),
  ].filter((d): d is Dato => d != null);
  return { anotaciones, datos };
}

type GrupoApi = { name: string; players: { player: { name: string | null }; statistics: { name: string; value: string | null }[] }[] };
const GRUPOS: [string, LiderJuego["grupo"], (v: (n: string) => string | null) => string | null][] = [
  ["Passing", "pase", (v) => (v("yards") ? `${v("comp att") ?? ""} · ${v("yards")} yd · ${v("passing touch downs") ?? 0} TD` : null)],
  ["Rushing", "carrera", (v) => (v("yards") ? `${v("total rushes") ?? 0} acarreos · ${v("yards")} yd · ${v("rushing touch downs") ?? 0} TD` : null)],
  ["Receiving", "recepcion", (v) => (v("yards") ? `${v("total receptions") ?? 0} recepciones · ${v("yards")} yd · ${v("receiving touch downs") ?? 0} TD` : null)],
];

/** El líder de pase, carrera y recepción de cada equipo: el de más yardas de su grupo. */
export function lideresJuego(equipos: { team: { id: number }; groups: GrupoApi[] }[], idLocal: number): LiderJuego[] {
  const lista: LiderJuego[] = [];
  for (const [nombre, grupo, linea] of GRUPOS) {
    for (const eq of equipos) {
      const mejor = (eq.groups.find((g) => g.name === nombre)?.players ?? [])
        .map((j) => ({ j, yardas: Number(j.statistics.find((s) => s.name === "yards")?.value ?? NaN) }))
        .filter((x) => Number.isFinite(x.yardas) && x.j.player.name).sort((a, b) => b.yardas - a.yardas)[0];
      const texto = mejor && linea((n) => mejor.j.statistics.find((s) => s.name === n)?.value ?? null);
      if (mejor && texto) lista.push({ grupo, jugador: mejor.j.player.name!, lado: eq.team.id === idLocal ? "local" : "visitante", linea: texto });
    }
  }
  return lista;
}
