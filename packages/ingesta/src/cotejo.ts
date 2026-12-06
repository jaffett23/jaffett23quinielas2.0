/**
 * La segunda fuente de horarios (033). API-Sports a veces manda una hora provisional que
 * parece de verdad: el 2 de diciembre de 2026 tenía las dos vueltas de semifinales de la
 * Liga MX el sábado a las 15:00, y eran sábado 21:00 y domingo 20:07. ESPN las tenía bien.
 *
 * En cada pasada completa, para los partidos por jugar de los próximos 14 días, se busca el
 * mismo partido en ESPN (mismos dos equipos, a menos de 5 días) y, si la hora difiere 10
 * minutos o más, `horas_segunda_fuente` la corrige, la fija y lo anota para Salud. Si después
 * API-Sports cambia la hora que mandaba, la ingesta le vuelve a hacer caso (ver la 033).
 * Solo se corrige con UN candidato claro y con la hora confirmada en ESPN (`timeValid`).
 *
 * Los POSPUESTOS (044) también se cotejan, y sin la ventana de 5 días: su fecha es la vieja
 * y la nueva puede estar a meses. El Rayo–Athletic de la Jornada 8 de LaLiga era del 10 de
 * octubre; API-Sports lo dejó interrumpido con esa fecha y ESPN ya lo tenía el 9 de
 * diciembre. Ahí el candidato es el partido POR JUGAR de esos dos equipos, en ese orden, en
 * los próximos 14 días, y tiene que ser uno solo. La base lo vuelve `programado` con la hora
 * de ESPN (`horas_segunda_fuente`) y, mientras API-Sports siga mandando la fecha vieja, lo
 * que diga del estatus es del partido viejo y no se le hace caso (`ingesta_liga`).
 *
 * ESPN no acepta rangos en `dates`: un día o un mes. Se piden los meses que tocan.
 */
import { rpc, type Base } from "./base.ts";

/** La liga en ESPN. La NFL va aparte (otro deporte, otra forma) y no se coteja. */
export const LIGA_ESPN: Record<string, string> = {
  "liga-mx": "mex.1", laliga: "esp.1", premier: "eng.1", "serie-a": "ita.1", champions: "uefa.champions",
};

const DIAS = 14;
const VENTANA_MS = 5 * 86_400_000;
const MINIMO_MS = 10 * 60_000;

export type EventoEspn = { fecha: string; horaValida: boolean; porJugar: boolean; local: string[]; visitante: string[] };
export type PartidoCotejo = { id: number; inicia_en: string; local: string[]; visitante: string[]; estatus?: "programado" | "pospuesto" };
export type Correccion = { partido: number; inicia_en: string };

/** Palabras que no distinguen a un equipo: «Club», «FC», «de»… «Real» y «Atlético» sí distinguen (Madrid). */
const RELLENO = new Set(["fc", "cf", "cd", "club", "de", "del", "la", "el", "ac", "sc", "ud", "rcd", "sd", "ca", "afc", "cp", "us", "ss", "as", "1", "the"]);

export function normaliza(nombre: string): string {
  return nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/).filter((p) => p && !RELLENO.has(p)).join(" ");
}

/** ¿Hablan del mismo equipo? Iguales, o uno contiene al otro (con al menos 4 letras). */
export function mismoEquipo(a: string[], b: string[]): boolean {
  for (const x of a.map(normaliza)) for (const y of b.map(normaliza)) {
    if (!x || !y) continue;
    if (x === y) return true;
    const [corto, largo] = x.length <= y.length ? [x, y] : [y, x];
    if (corto.length >= 4 && (` ${largo} `).includes(` ${corto} `)) return true;
  }
  return false;
}

/**
 * Lo que hay que corregir: un solo candidato claro, por jugar, con hora confirmada y distinta.
 * Un programado busca a 5 días de su hora; un pospuesto, el único por jugar de esos dos equipos.
 */
export function correcciones(partidos: PartidoCotejo[], eventos: EventoEspn[]): Correccion[] {
  const salida: Correccion[] = [];
  for (const p of partidos) {
    const t = Date.parse(p.inicia_en);
    const pospuesto = p.estatus === "pospuesto";
    const candidatos = eventos.filter((e) => (pospuesto ? e.porJugar : Math.abs(Date.parse(e.fecha) - t) <= VENTANA_MS)
      && mismoEquipo(p.local, e.local) && mismoEquipo(p.visitante, e.visitante));
    if (candidatos.length !== 1) continue;
    const e = candidatos[0]!;
    if (!e.porJugar || !e.horaValida) continue;
    if (Math.abs(Date.parse(e.fecha) - t) < MINIMO_MS) continue;
    salida.push({ partido: p.id, inicia_en: new Date(Date.parse(e.fecha)).toISOString() });
  }
  return salida;
}

/** Los meses (AAAAMM) que cubre la ventana, en UTC. */
export function meses(ahora: Date, dias = DIAS): string[] {
  const salida = new Set<string>();
  for (let d = 0; d <= dias; d++) {
    const f = new Date(ahora.getTime() + d * 86_400_000);
    salida.add(`${f.getUTCFullYear()}${String(f.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return [...salida];
}

type Competidor = { homeAway: "home" | "away"; team: { displayName?: string; shortDisplayName?: string; name?: string; location?: string } };
type EventoCrudo = { date: string; competitions?: { timeValid?: boolean; competitors?: Competidor[] }[]; status?: { type?: { state?: string } } };

export function leerEventos(cuerpo: { events?: EventoCrudo[] }): EventoEspn[] {
  const salida: EventoEspn[] = [];
  for (const e of cuerpo.events ?? []) {
    const c = e.competitions?.[0];
    const local = c?.competitors?.find((x) => x.homeAway === "home")?.team;
    const visita = c?.competitors?.find((x) => x.homeAway === "away")?.team;
    if (!local || !visita) continue;
    // Sin `location`: «Madrid» sería el Real y el Atlético a la vez.
    const nombres = (t: Competidor["team"]) => [t.displayName, t.shortDisplayName, t.name].filter((x): x is string => !!x);
    salida.push({ fecha: e.date, horaValida: c?.timeValid !== false, porJugar: e.status?.type?.state === "pre", local: nombres(local), visitante: nombres(visita) });
  }
  return salida;
}

export type ResultadoCotejo = { ligas: number; cotejados: number; corregidos: number; errores: string[] };

export async function correrCotejo(base: Base, ahora = new Date()): Promise<ResultadoCotejo> {
  const r: ResultadoCotejo = { ligas: 0, cotejados: 0, corregidos: 0, errores: [] };
  for (const [clave, slug] of Object.entries(LIGA_ESPN)) {
    try {
      const partidos = await rpc<PartidoCotejo[]>(base, "partidos_para_cotejar", { p_liga: clave, p_dias: DIAS });
      if (!partidos.length) continue;
      const eventos: EventoEspn[] = [];
      for (const mes of meses(ahora)) {
        const resp = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${mes}&limit=500`, { cache: "no-store" });
        if (!resp.ok) throw new Error(`ESPN ${slug} ${mes}: ${resp.status}`);
        eventos.push(...leerEventos(await resp.json()));
      }
      const c = correcciones(partidos, eventos);
      r.ligas++; r.cotejados += partidos.length;
      if (c.length) r.corregidos += await rpc<number>(base, "horas_segunda_fuente", { p: c });
    } catch (e) {
      r.errores.push(`${clave}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return r;
}
