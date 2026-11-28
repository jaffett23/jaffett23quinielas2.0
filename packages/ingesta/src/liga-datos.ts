/**
 * JAFFETT23 · Datos de liga (fase 1), de API-Sports a lo que guarda `liga_datos`
 * ---------------------------------------------------------------------------
 * Funciones puras: posiciones oficiales y líderes. Los equipos salen con el id
 * del proveedor; la base los cambia por los nuestros al leer.
 *
 * Lo que enseñaron los datos (28 de noviembre de 2026):
 *   · la zona a la que clasifica un puesto llega como texto libre en inglés y
 *     distinto en cada liga («Promotion - Champions League (League phase)»,
 *     «Champions League league stage», «Relegation»…): aquí se reduce a una
 *     clave y la app la nombra en su idioma;
 *   · la «forma» del proveedor no dice su orden: no se guarda, la calculamos;
 *   · en la NFL la división («AFC East») y la racha («W7») llegan en inglés.
 */
export type Zona = "champions" | "europa" | "conference" | "descenso" | "liguilla" | "directo" | "playoff";
export type PosicionFutbol = { equipo: string; puesto: number; pts: number; pj: number; g: number; e: number; p: number; gf: number; gc: number; dif: number; zona: Zona | null; casa: string; visita: string };
export type PosicionAmericano = { equipo: string; conferencia: "AFC" | "NFC"; division: string; puesto: number; g: number; p: number; e: number; pf: number; pc: number; casa: string | null; visita: string | null; racha: string | null };
export type Lider = { jugador: string; equipo: string; cifra: number; pj: number | null };

/** La zona de un puesto. En la Champions los ocho primeros pasan directo y del 9 al 24 van a un playoff. */
export function zonaDe(descripcion: string | null | undefined, liga: string): Zona | null {
  const d = (descripcion ?? "").toLowerCase();
  if (!d) return null;
  if (d.includes("relegation")) return "descenso";
  if (liga === "champions") return d.includes("1/8") ? "directo" : d.includes("1/16") ? "playoff" : null;
  if (d.includes("champions league")) return "champions";
  if (d.includes("europa league")) return "europa";
  if (d.includes("conference")) return "conference";
  if (d.includes("quarter-finals") || d.includes("final series")) return "liguilla";
  if (/play.?offs?|play-in/.test(d)) return "playoff";
  return null;
}

type Tramo = { played: number; win: number; draw: number; lose: number; goals: { for: number; against: number } };
type FilaFutbol = { rank: number; team: { id: number }; points: number; goalsDiff: number; description: string | null; all: Tramo; home: Tramo; away: Tramo };
type RespuestaFutbol = { league: { standings: FilaFutbol[][] } };
const record = (t: Tramo) => `${t.win}-${t.draw}-${t.lose}`;

export function posicionesFutbol(respuesta: RespuestaFutbol[], liga: string): PosicionFutbol[] {
  // Nuestras ligas traen un solo grupo; si algún día llegan varios, van uno tras otro.
  return (respuesta[0]?.league.standings ?? []).flat().map((f) => ({
    equipo: String(f.team.id), puesto: f.rank, pts: f.points, pj: f.all.played, g: f.all.win, e: f.all.draw, p: f.all.lose,
    gf: f.all.goals.for, gc: f.all.goals.against, dif: f.goalsDiff, zona: zonaDe(f.description, liga), casa: record(f.home), visita: record(f.away),
  }));
}

type FilaAmericano = {
  conference: string | null; division: string | null; position: number; team: { id: number };
  won: number; lost: number; ties: number; points: { for: number | null; against: number | null };
  records: { home: string | null; road: string | null } | null; streak: string | null;
};
const RUMBO: Record<string, string> = { East: "Este", West: "Oeste", North: "Norte", South: "Sur" };
const RACHA: Record<string, string> = { W: "G", L: "P", T: "E" };

/** «AFC East» → «AFC Este»; «W7» → «G7». */
export const divisionEs = (d: string) => d.replace(/\b(East|West|North|South)\b/, (r) => RUMBO[r] ?? r);
export const rachaEs = (r: string | null) => (r ? r.replace(/^[WLT]/, (x) => RACHA[x] ?? x) : null);

export function posicionesAmericano(respuesta: FilaAmericano[]): PosicionAmericano[] {
  return respuesta.filter((f) => f.division).map((f) => ({
    equipo: String(f.team.id), conferencia: (f.division!.startsWith("NFC") ? "NFC" : "AFC") as "AFC" | "NFC", division: f.division!, puesto: f.position,
    g: f.won, p: f.lost, e: f.ties, pf: f.points.for ?? 0, pc: f.points.against ?? 0,
    casa: f.records?.home ?? null, visita: f.records?.road ?? null, racha: f.streak,
  })).sort((a, b) => a.division.localeCompare(b.division) || a.puesto - b.puesto);
}

export type TipoLider = "goles" | "asistencias" | "amarillas" | "rojas";
export const RUTA_LIDER: Record<TipoLider, string> = { goles: "/players/topscorers", asistencias: "/players/topassists", amarillas: "/players/topyellowcards", rojas: "/players/topredcards" };

type JugadorLider = { player: { name: string }; statistics: { team: { id: number }; games: { appearences: number | null }; goals: { total: number | null; assists: number | null }; cards: { yellow: number | null; red: number | null } }[] };

export function lideres(respuesta: JugadorLider[], tipo: TipoLider): Lider[] {
  const cifra = (s: JugadorLider["statistics"][number]) =>
    (tipo === "goles" ? s.goals.total : tipo === "asistencias" ? s.goals.assists : tipo === "amarillas" ? s.cards.yellow : s.cards.red) ?? 0;
  return respuesta.filter((j) => j.statistics[0]).map((j) => {
    const s = j.statistics[0]!;
    // «appearences» va así: es como lo escribe el proveedor.
    return { jugador: j.player.name, equipo: String(s.team.id), cifra: cifra(s), pj: s.games.appearences };
  }).filter((l) => l.cifra > 0).slice(0, 20);
}
