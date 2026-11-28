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

export type DetalleFutbol = { eventos: Evento[]; estadisticas: Estadistica[]; alineaciones: { local: Alineacion; visitante: Alineacion } | null };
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
};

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
  return { eventos, estadisticas, alineaciones: al && av && al.startXI?.length && av.startXI?.length ? { local: alineacion(al), visitante: alineacion(av) } : null };
}

/** Los últimos enfrentamientos ya jugados, el más reciente primero; el propio partido no cuenta. */
export function previos(lista: FixtureDetalle[], idPartido: number, idLocal: number, cuantos = 5): Previo[] {
  return lista
    .filter((f) => f.fixture.id !== idPartido && ["FT", "AET", "PEN"].includes(f.fixture.status.short) && f.goals.home != null && f.goals.away != null)
    .sort((a, b) => b.fixture.date.localeCompare(a.fixture.date)).slice(0, cuantos)
    .map((f) => ({ fecha: f.fixture.date.slice(0, 10), cruzado: f.teams.home.id !== idLocal, gl: f.goals.home!, gv: f.goals.away! }));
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
