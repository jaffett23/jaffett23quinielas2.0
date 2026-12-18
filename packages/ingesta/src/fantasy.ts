/**
 * JAFFETT23 · Las cifras de cada jugador para Fantasy (Liga MX), de API-Sports a la base
 * ---------------------------------------------------------------------------
 * Puro. Sale del mismo /fixtures?ids= que ya se pide para el detalle: no cuesta peticiones.
 * Lo guarda `fantasy_guardar_cifras` (055) y los puntos los pone la base con la tabla §5.2.
 *
 * Lo que el proveedor no trae y se saca de los eventos (medido el 7 de diciembre de 2026):
 *   · `goals.conceded` llega vacío, hasta para el portero: los recibidos en la cancha se cuentan
 *     con los goles del rival entre el minuto en que entró y el minuto en que salió;
 *   · en un cambio, `player` es quien SALE y `assist` quien ENTRA;
 *   · en un autogol, `team` es el equipo que se BENEFICIA, y `player` quien lo metió en contra;
 *   · una roja (o la segunda amarilla) es una salida.
 * Los penales de una tanda no cuentan.
 *
 * En vivo, la hoja de cada jugador (`players`) llega minutos después que la lista de goles
 * (medido el 18 de diciembre de 2026: la 2.ª asistencia de Lautaro, al 43', apareció en la hoja a
 * los ~6 min). Decidido por Braulio ese día: mientras se juega, goles y asistencias son lo mayor
 * entre la hoja y la lista de goles; al terminar (FT, AET, PEN) manda la hoja y corrige lo que haya.
 */
import type { FixtureDetalle } from "./detalle.ts";

export type PosicionFantasy = "POR" | "DEF" | "MED" | "DEL";
export type CifraJugador = {
  externo: string; nombre: string; nombre_corto: string; posicion: PosicionFantasy; dorsal: number | null;
  lado: "local" | "visitante"; titular: boolean; minutos: number; goles: number; asistencias: number; atajadas: number;
  penales_atajados: number; penales_fallados: number; amarillas: number; rojas: number; autogoles: number; recibidos_en_cancha: number;
};

type EstadisticaApi = {
  games: { minutes: number | null; number?: number | null; position?: string | null; substitute?: boolean | null };
  goals: { total: number | null; assists: number | null; saves?: number | null };
  penalty?: { saved?: number | null; missed?: number | null } | null;
  cards?: { yellow?: number | null; red?: number | null } | null;
};
type JugadorApi = { player: { id: number | null; name: string | null }; statistics: EstadisticaApi[] };
type EventoApi = { time: { elapsed: number | null; extra: number | null }; team: { id: number }; player: { id: number | null }; assist: { id: number | null }; type: string; detail: string; comments?: string | null };

const POSICION: Record<string, PosicionFantasy> = { G: "POR", D: "DEF", M: "MED", F: "DEL" };
/** El minuto con su añadido, para ordenar: el 90+3 va después del 90+1. */
const minuto = (e: EventoApi) => (e.time.elapsed ?? 0) + (e.time.extra ?? 0) / 100;

/** «Ángel Sepúlveda» → «Á. Sepúlveda»; un solo nombre se queda igual. */
export function nombreCorto(nombre: string): string {
  const partes = nombre.trim().split(/\s+/);
  if (partes.length < 2) return nombre.trim();
  if (/^[A-ZÁÉÍÓÚÑ]\.$/.test(partes[0]!)) return partes.join(" ");
  return `${partes[0]![0]}. ${partes.slice(1).join(" ")}`;
}

type ConJugadores = { players?: { team: { id: number }; players: JugadorApi[] }[] | null; events?: EventoApi[] | null };

/** Recibe el mismo fixture del detalle; lee de él más campos de los que usa la ficha. */
export function cifrasFantasy(fixture: FixtureDetalle): CifraJugador[] {
  const f = fixture as Omit<FixtureDetalle, "players" | "events"> & ConJugadores;
  const eventos = (f.events ?? []).filter((e) => e.time.elapsed != null && !/shootout/i.test(e.comments ?? ""));
  const titulares = new Set((f.lineups ?? []).flatMap((a) => (a.startXI ?? []).map((j) => j.player.id)).filter((id): id is number => id != null));
  const entra = new Map<number, number>(), sale = new Map<number, number>(), autogoles = new Map<number, number>();
  // Los goles que recibió cada equipo, con su minuto (un autogol lo recibe quien lo metió).
  const recibidos = new Map<number, number[]>();
  // Goles y asistencias según la lista de goles (sin autogoles ni penales fallados).
  const golesEv = new Map<number, number>(), asistEv = new Map<number, number>();
  const terminado = ["FT", "AET", "PEN"].includes(f.fixture?.status?.short ?? "");
  for (const e of eventos) {
    const m = minuto(e);
    if (e.type.toLowerCase() === "subst") {
      if (e.player.id != null && !sale.has(e.player.id)) sale.set(e.player.id, m);
      if (e.assist.id != null && !entra.has(e.assist.id)) entra.set(e.assist.id, m);
    } else if (e.type === "Card" && e.player.id != null && /red|second yellow/i.test(e.detail)) {
      if (!sale.has(e.player.id)) sale.set(e.player.id, m);
    } else if (e.type === "Goal" && !/missed/i.test(e.detail)) {
      const contra = e.team.id === f.teams.home.id ? f.teams.away.id : f.teams.home.id;
      recibidos.set(contra, [...(recibidos.get(contra) ?? []), m]);
      if (/own/i.test(e.detail) && e.player.id != null) autogoles.set(e.player.id, (autogoles.get(e.player.id) ?? 0) + 1);
      else {
        if (e.player.id != null) golesEv.set(e.player.id, (golesEv.get(e.player.id) ?? 0) + 1);
        if (e.assist.id != null) asistEv.set(e.assist.id, (asistEv.get(e.assist.id) ?? 0) + 1);
      }
    }
  }
  const fin = Math.max(90, ...eventos.map(minuto));
  const salida: CifraJugador[] = [];
  for (const equipo of f.players ?? []) {
    const lado = equipo.team.id === f.teams.home.id ? "local" : "visitante";
    for (const j of equipo.players) {
      const s = j.statistics[0], id = j.player.id;
      if (!s || id == null || !j.player.name) continue;
      const posicion = POSICION[s.games.position ?? ""];
      if (!posicion) continue;
      const minutos = Math.max(0, Math.min(150, s.games.minutes ?? 0));
      const titular = titulares.size ? titulares.has(id) : s.games.substitute === false;
      const desde = titular ? 0 : entra.get(id) ?? fin - minutos, hasta = sale.get(id) ?? fin;
      salida.push({
        externo: `futbol:${id}`, nombre: j.player.name, nombre_corto: nombreCorto(j.player.name), posicion, dorsal: s.games.number ?? null,
        lado, titular, minutos,
        goles: terminado ? s.goals.total ?? 0 : Math.max(s.goals.total ?? 0, golesEv.get(id) ?? 0),
        asistencias: terminado ? s.goals.assists ?? 0 : Math.max(s.goals.assists ?? 0, asistEv.get(id) ?? 0), atajadas: posicion === "POR" ? s.goals.saves ?? 0 : 0,
        penales_atajados: s.penalty?.saved ?? 0, penales_fallados: s.penalty?.missed ?? 0,
        amarillas: Math.min(2, s.cards?.yellow ?? 0), rojas: Math.min(1, s.cards?.red ?? 0), autogoles: autogoles.get(id) ?? 0,
        recibidos_en_cancha: minutos > 0 ? (recibidos.get(equipo.team.id) ?? []).filter((m) => m >= desde && m <= hasta).length : 0,
      });
    }
  }
  return salida;
}

/** Las ligas con Fantasy: las de temporada vigente que ya tienen precios (lectura de `temporadas`). */
export function ligasFantasy(filas: { ligas: { clave: string } | null; fantasy_precios: unknown[] | null }[]): Set<string> {
  return new Set(filas.filter((f) => f.ligas && (f.fantasy_precios?.length ?? 0) > 0).map((f) => f.ligas!.clave));
}
