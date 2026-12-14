/**
 * La simulación de la temporada de la NFL, al final de cada corrida.
 * ---------------------------------------------------------------------------
 * Decidido el 14 de diciembre de 2026 (docs/etapa-6/decisiones.md §9, paso 4).
 *
 * 1. Pide `simulacion_nfl_entrada()` (072): equipos con división, partidos
 *    jugados y pendientes, y dos huellas (la de hoy y la de lo guardado).
 * 2. Si las huellas coinciden, no hay nada nuevo: no corre (cuesta ~2 s).
 * 3. Si no, calcula Fuerza 23 con lo jugado, la probabilidad de cada pendiente
 *    con ella (la NFL no tiene predicción del proveedor y la línea del mercado
 *    es solo de Pronos: nunca entra aquí), corre 10,000 vueltas y guarda todo
 *    con `guardar_liga_datos('nfl', 'simulacion', …)`.
 *
 * Lo que se guarda es lo que el teléfono necesita para su propio escenario:
 * lo jugado, cada pendiente con su probabilidad y la simulación de referencia.
 */
import { FUERZA_NFL, fuerzaNfl, probabilidadLocal, simularNfl, type Conferencia, type EquipoNfl, type ResultadoNfl, type SimulacionNfl } from "@jaffett23/reglas";
import { rpc, type Base } from "./base.ts";

export type EntradaNfl = {
  temporada: number;
  equipos: { id: string; division: string }[];
  jugados: [string, string, number, number][];
  pendientes: { partido: number; local: string; visita: string; inicia_en: string; jornada: number; nombre: string }[];
  huella: string;
  huella_guardada: string | null;
};

export type PendienteGuardado = EntradaNfl["pendientes"][number] & { prob: number };

export type DatosSimulacion = {
  huella: string;
  calculado_en: string;
  fuerza: Record<string, number>;
  jugados: EntradaNfl["jugados"];
  pendientes: PendienteGuardado[];
} & SimulacionNfl;

export type ResultadoSimulacion = { corrida: boolean; motivo?: string; pendientes?: number; ms?: number; error?: string };

const r1 = (x: number) => Math.round(x * 10) / 10;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** Los equipos, con su conferencia sacada de la división («AFC Norte» → AFC). Exige la NFL completa. */
export function equiposNfl(filas: EntradaNfl["equipos"]): EquipoNfl[] {
  const equipos = filas.map((f) => ({ id: f.id, division: f.division, conferencia: f.division.slice(0, 3) as Conferencia }));
  const porDivision = new Map<string, number>();
  for (const e of equipos) {
    if (e.conferencia !== "AFC" && e.conferencia !== "NFC") throw new Error(`División sin conferencia: «${e.division}»`);
    porDivision.set(e.division, (porDivision.get(e.division) ?? 0) + 1);
  }
  if (equipos.length !== 32 || porDivision.size !== 8 || [...porDivision.values()].some((n) => n !== 4))
    throw new Error(`La NFL debe tener 32 equipos en 8 divisiones de 4; llegaron ${equipos.length} en ${porDivision.size}.`);
  return equipos;
}

/** Pura: de la entrada a lo que se guarda. */
export function calcularSimulacion(e: EntradaNfl, opc: { vueltas?: number; ahora?: Date } = {}): DatosSimulacion {
  const equipos = equiposNfl(e.equipos);
  const fuerza = fuerzaNfl(e.jugados.map(([local, visita, puntosLocal, puntosVisita]) => ({ local, visita, puntosLocal, puntosVisita })));
  const elo = (id: string) => fuerza.get(id) ?? FUERZA_NFL.base;
  const pendientes = e.pendientes.map((p) => ({ ...p, prob: r3(probabilidadLocal(elo(p.local), elo(p.visita))) }));
  const jugados: ResultadoNfl[] = e.jugados.map(([local, visita, pl, pv]) => ({
    local, visita, puntosLocal: pl, puntosVisita: pv, ganador: pl > pv ? local : pv > pl ? visita : null,
  }));
  const sim = simularNfl({
    equipos, jugados,
    pendientes: pendientes.map((p) => ({ local: p.local, visita: p.visita, probLocal: p.prob })),
    vueltas: opc.vueltas ?? 10_000,
    semilla: e.huella, // la misma entrada da la misma salida
  });
  return {
    huella: e.huella,
    calculado_en: (opc.ahora ?? new Date()).toISOString(),
    fuerza: Object.fromEntries(equipos.map((q) => [q.id, r1(elo(q.id))])),
    jugados: e.jugados,
    pendientes,
    ...sim,
  };
}

export async function correrSimulacion(base: Base, opc: { forzar?: boolean; vueltas?: number } = {}): Promise<ResultadoSimulacion> {
  const t0 = Date.now();
  try {
    const e = await rpc<EntradaNfl | null>(base, "simulacion_nfl_entrada");
    if (!e) return { corrida: false, motivo: "fuera de temporada" };
    if (!opc.forzar && e.huella === e.huella_guardada) return { corrida: false, motivo: "sin cambios" };
    const datos = calcularSimulacion(e, { vueltas: opc.vueltas });
    await rpc(base, "guardar_liga_datos", { p_liga: "nfl", p_tipo: "simulacion", p_datos: datos });
    return { corrida: true, pendientes: datos.pendientes.length, ms: Date.now() - t0 };
  } catch (err) {
    return { corrida: false, error: err instanceof Error ? err.message : String(err), ms: Date.now() - t0 };
  }
}
