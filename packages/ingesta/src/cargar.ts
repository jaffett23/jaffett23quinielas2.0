/**
 * La carga de una liga, pedida a API-Sports y armada con `mapeo.ts`.
 * Dos peticiones por liga: el calendario entero y los equipos.
 */
import { pedir } from "./apisports.ts";
import type { LigaApi } from "./ligas.ts";
import { armarCarga, equipo, partidoAmericano, partidoFutbol, rondaAmericano, rondaFutbol, torneoPorFecha, type Carga, type PartidoIngesta, type Ronda } from "./mapeo.ts";

type Fila = { ronda: Ronda; partido: PartidoIngesta };

export async function cargaDe(liga: LigaApi, ahora = new Date()): Promise<Carga> {
  return liga.api === "futbol" ? futbol(liga, ahora) : americano(liga, ahora);
}

async function futbol(liga: LigaApi, ahora: Date): Promise<Carga> {
  const [fixtures, equipos] = await Promise.all([
    pedir<Parameters<typeof partidoFutbol>[0]>("futbol", "/fixtures", { league: liga.id, season: liga.temporada }),
    pedir<{ team: { id: number; name: string; code: string | null } }>("futbol", "/teams", { league: liga.id, season: liga.temporada }),
  ]);
  // La Liguilla no dice de qué torneo es: lo dice la fecha del último torneo regular que empezó antes.
  const regulares = fixtures.map((f) => ({ torneo: f.league.round.match(/^(.*) - \d+$/)?.[1], fecha: f.fixture.date }))
    .filter((r): r is { torneo: string; fecha: string } => !!r.torneo);
  const filas: Fila[] = [];
  for (const f of fixtures) {
    const ronda = rondaFutbol(liga, f.league.round, torneoPorFecha(regulares, f.fixture.date));
    if (ronda) filas.push({ ronda, partido: partidoFutbol(f, ronda, ahora) });
  }
  return armarCarga(liga, filas, equipos.map((e) => equipo(liga.clave, e.team.id, e.team.name, e.team.code)), ahora);
}

async function americano(liga: LigaApi, ahora: Date): Promise<Carga> {
  const [juegos, equipos] = await Promise.all([
    pedir<Parameters<typeof partidoAmericano>[0]>("americano", "/games", { league: liga.id, season: liga.temporada }),
    pedir<{ id: number; name: string; code: string | null }>("americano", "/teams", { league: liga.id, season: liga.temporada }),
  ]);
  const filas: Fila[] = [];
  for (const g of juegos) {
    const ronda = rondaAmericano(liga, g.game.stage, g.game.week);
    const partido = ronda && partidoAmericano(g, ronda);
    if (ronda && partido) filas.push({ ronda, partido });
  }
  return armarCarga(liga, filas, equipos.filter((e) => e.id).map((e) => equipo(liga.clave, e.id, e.name, e.code)), ahora);
}
