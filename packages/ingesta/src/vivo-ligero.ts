/**
 * La consulta ligera de cada 30 segundos (D6, decidido por Braulio el 8 de diciembre de 2026).
 * Solo marcador, estatus, penales y minuto de lo que está en juego; lo demás sigue en la pasada
 * de cada 5 minutos. Costo: una petición por deporte con algo en juego (el futbol acepta varias
 * ligas juntas en `live`, comprobado el 8 dic 2026), más una por lo que acaba de desaparecer de
 * la lista en vivo, que casi siempre es un partido que terminó.
 */
import { pedir } from "./apisports.ts";
import { rpc, type Base } from "./base.ts";
import { LIGAS } from "./ligas.ts";
import { estatusAmericano, estatusFutbol, minutoFutbol, type Estatus } from "./mapeo.ts";

export type FilaLigera = { id: string; estatus: Estatus; goles_local: number | null; goles_visitante: number | null; penales: "local" | "visitante" | null; minuto: string | null };

type FixtureVivo = {
  fixture: { id: number; status: { short: string; elapsed?: number | null; extra?: number | null } };
  league: { id: number };
  goals: { home: number | null; away: number | null };
  score: { penalty: { home: number | null; away: number | null } };
};
type JuegoVivo = {
  game: { id: number; status: { short: string; timer?: string | null } };
  league: { id: number };
  scores: { home: { total: number | null }; away: { total: number | null } };
};

export function filaFutbol(f: FixtureVivo): FilaLigera {
  const estatus = estatusFutbol(f.fixture.status.short);
  const pl = f.score.penalty.home, pv = f.score.penalty.away;
  const conMarcador = estatus === "final" || estatus === "en_curso";
  return {
    id: `futbol:${f.fixture.id}`, estatus,
    goles_local: conMarcador ? f.goals.home : null, goles_visitante: conMarcador ? f.goals.away : null,
    penales: f.fixture.status.short === "PEN" && pl != null && pv != null && pl !== pv ? (pl > pv ? "local" : "visitante") : null,
    minuto: minutoFutbol(f.fixture.status.short, f.fixture.status.elapsed, f.fixture.status.extra),
  };
}

export function filaAmericano(g: JuegoVivo): FilaLigera {
  const estatus = estatusAmericano(g.game.status.short);
  const conMarcador = estatus === "final" || estatus === "en_curso";
  return {
    id: `americano:${g.game.id}`, estatus,
    goles_local: conMarcador ? g.scores.home.total : null, goles_visitante: conMarcador ? g.scores.away.total : null, penales: null,
    minuto: estatus === "en_curso" ? [g.game.status.short, g.game.status.timer].filter(Boolean).join(" ") : null,
  };
}

/**
 * El filtro `live` del futbol solo acepta «all» o dos ids o más (`39-140`): con una sola liga
 * contesta error (medido el 8 de diciembre de 2026, Champions sola). Con una se pide todo y se
 * filtra aquí; cuesta la misma petición.
 */
export function parametroLive(ids: number[]): string {
  return ids.length >= 2 ? ids.join("-") : "all";
}

/** Lo que estaba en juego y ya no aparece en la lista en vivo: se pide por id. */
export function desaparecidos(enCurso: string[], vistos: Set<string>, ligasConsultadas: Set<"futbol" | "americano">): { futbol: string[]; americano: string[] } {
  const faltan = enCurso.filter((id) => !vistos.has(id));
  return {
    futbol: faltan.filter((id) => id.startsWith("futbol:") && ligasConsultadas.has("futbol")).map((id) => id.slice(7)),
    americano: faltan.filter((id) => id.startsWith("americano:") && ligasConsultadas.has("americano")).map((id) => id.slice(10)),
  };
}

export type ResultadoLigero = { ligas: string[]; peticiones: number; filas: number; cambios: number; marcador: number; finales: number; calificados: number; errores: string[]; ms: number };

export async function correrLigero(base: Base): Promise<ResultadoLigero> {
  const t0 = Date.now();
  const r: ResultadoLigero = { ligas: [], peticiones: 0, filas: 0, cambios: 0, marcador: 0, finales: 0, calificados: 0, errores: [], ms: 0 };
  r.ligas = (await rpc<{ clave: string }[]>(base, "ligas_por_ingerir")).map((f) => f.clave);
  const ligas = LIGAS.filter((l) => r.ligas.includes(l.clave));
  if (!ligas.length) { r.ms = Date.now() - t0; return r; }

  const filas: FilaLigera[] = [];
  const consultadas = new Set<"futbol" | "americano">();
  const futbol = ligas.filter((l) => l.api === "futbol");
  if (futbol.length) {
    try {
      const ids = new Set(futbol.map((l) => l.id));
      const vivos = await pedir<FixtureVivo>("futbol", "/fixtures", { live: parametroLive(futbol.map((l) => l.id)) });
      r.peticiones++; consultadas.add("futbol");
      filas.push(...vivos.filter((f) => ids.has(f.league.id)).map(filaFutbol));
    } catch (e) { r.errores.push(e instanceof Error ? e.message : String(e)); }
  }
  const americano = ligas.filter((l) => l.api === "americano");
  if (americano.length) {
    try {
      const ids = new Set(americano.map((l) => l.id));
      const vivos = await pedir<JuegoVivo>("americano", "/games", { live: "all" });
      r.peticiones++; consultadas.add("americano");
      filas.push(...vivos.filter((g) => ids.has(g.league.id)).map(filaAmericano));
    } catch (e) { r.errores.push(e instanceof Error ? e.message : String(e)); }
  }

  // Lo que terminó sale de la lista en vivo: se pide por id para que el final llegue ya.
  try {
    const enCurso = (await rpc<string[]>(base, "partidos_en_curso_ids")) ?? [];
    const faltan = desaparecidos(enCurso, new Set(filas.map((f) => f.id)), consultadas);
    for (let i = 0; i < faltan.futbol.length; i += 20) {
      const lote = await pedir<FixtureVivo>("futbol", "/fixtures", { ids: faltan.futbol.slice(i, i + 20).join("-") });
      r.peticiones++;
      filas.push(...lote.map(filaFutbol));
    }
    for (const id of faltan.americano.slice(0, 4)) {
      const lote = await pedir<JuegoVivo>("americano", "/games", { id });
      r.peticiones++;
      filas.push(...lote.map(filaAmericano));
    }
  } catch (e) { r.errores.push(e instanceof Error ? e.message : String(e)); }

  r.filas = filas.length;
  if (filas.length) {
    const m = await rpc<{ cambios: number; marcador: number; finales: number[] }>(base, "marcador_vivo", { p: filas });
    r.cambios = m.cambios; r.marcador = m.marcador; r.finales = m.finales.length;
    // Un final se califica ya: la tabla y la tarjeta de «terminó» no esperan a la pasada de 5 minutos.
    if (m.finales.length) r.calificados = (await rpc<{ partidos: number }>(base, "calificar")).partidos;
  }
  r.ms = Date.now() - t0;
  return r;
}

/** ¿Está encendida una fila de `funciones_activas`? Sin la fila (antes de su migración), no. */
export async function funcionActiva(base: Base, clave: string): Promise<boolean> {
  const r = await fetch(`${base.url}/rest/v1/funciones_activas?clave=eq.${encodeURIComponent(clave)}&pais_codigo=is.null&select=activa`, {
    headers: { apikey: base.llave }, cache: "no-store",
  });
  if (!r.ok) return false;
  const filas = (await r.json()) as { activa: boolean }[];
  return filas[0]?.activa === true;
}
