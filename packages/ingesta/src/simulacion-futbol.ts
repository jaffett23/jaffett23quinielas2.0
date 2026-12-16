/**
 * Los simuladores de la Champions y de la Liga MX, al final de cada corrida.
 * ---------------------------------------------------------------------------
 * Decidido el 15 de diciembre de 2026 (docs/etapa-6/65-simuladores-ligas-paso-1.md,
 * D1–D10) y construido en el paso 4 (16 de diciembre). Gemelo de `simulacion.ts`.
 *
 * Por liga:
 * 1. Pide `simulacion_futbol_entrada(liga)` (077): equipos, lo jugado, lo
 *    pendiente con la predicción del proveedor, la llave publicada, la
 *    temporada anterior y dos huellas.
 * 2. Si las huellas coinciden, no corre.
 * 3. Si no: Fuerza 23 con lo jugado (la Liga MX arranca con el torneo anterior
 *    arrastrado; la Champions, en la base: medido con 2024-25 → 2025-26, la
 *    edición anterior NO mejora el pronóstico de la J7–J8: 0.940 contra 0.918),
 *    los goles esperados de cada pendiente (D6: el proveedor si lo publicó, si
 *    no Fuerza 23; nunca la línea del mercado), 10,000 vueltas y a guardar con
 *    `guardar_liga_datos(liga, 'simulacion', …)`.
 *
 * Lo que se guarda es lo que el teléfono necesita para su propio escenario:
 * lo jugado, cada pendiente con sus probabilidades y goles esperados, la llave
 * y la simulación de referencia.
 */
import {
  FUERZA_CHAMPIONS, FUERZA_LIGA_MX, arrastrar, fuerzaFutbol, lambdasDesdeProbabilidades, probabilidadesFutbol, simularFutbol,
  type Criterio, type ParametrosFutbol, type PartidoTabla, type SimulacionFutbol,
} from "@jaffett23/reglas";
import { rpc, type Base } from "./base.ts";

export const LIGAS_SIMULADOR = ["champions", "liga-mx"] as const;
export type LigaSimulador = (typeof LIGAS_SIMULADOR)[number];

type Marcador = [string, string, number, number];
export type EntradaFutbolBase = {
  liga: LigaSimulador;
  temporada: number;
  equipos: string[];
  jugados: Marcador[];
  pendientes: { partido: number; local: string; visita: string; inicia_en: string; jornada: number; nombre: string; proveedor: { local: number; empate: number; visita: number } | null }[];
  llave: { partido: number; local: string; visita: string; inicia_en: string; nombre: string; gl: number | null; gv: number | null; penales: string | null }[];
  previos: Marcador[];
  huella: string;
  huella_guardada: string | null;
};

export type PendienteFutbolGuardado = Omit<EntradaFutbolBase["pendientes"][number], "proveedor"> & {
  /** De dónde salen los goles esperados (D6): el proveedor, rotulado en la pantalla, o Fuerza 23. */
  fuente: "proveedor" | "fuerza";
  /** Lo que publicó el proveedor, tal cual (en %). */
  proveedor?: { local: number; empate: number; visita: number };
  /** Lo que usa la simulación: las tres probabilidades y los goles esperados. */
  prob: { local: number; empate: number; visita: number };
  lambda: [number, number];
};

export type DatosSimulacionFutbol = {
  huella: string;
  calculado_en: string;
  fuerza: Record<string, number>;
  jugados: Marcador[];
  pendientes: PendienteFutbolGuardado[];
  llave: EntradaFutbolBase["llave"];
} & SimulacionFutbol;

export type ResultadoSimulacionFutbol = Record<LigaSimulador, { corrida: boolean; motivo?: string; pendientes?: number; ms?: number; error?: string }>;

const r1 = (x: number) => Math.round(x * 10) / 10;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const marcador = ([local, visita, gl, gv]: Marcador): PartidoTabla => ({ local, visita, gl, gv });

export const parametrosDe = (liga: LigaSimulador): ParametrosFutbol => (liga === "champions" ? FUERZA_CHAMPIONS : FUERZA_LIGA_MX);
const criterioDe = (liga: LigaSimulador): Criterio => (liga === "champions" ? "champions" : "liga-mx");

/** Una predicción del proveedor que se pueda usar: tres números que suman ~100. */
function proveedorValido(p: EntradaFutbolBase["pendientes"][number]["proveedor"]) {
  if (!p) return null;
  const [l, e, v] = [Number(p.local), Number(p.empate), Number(p.visita)];
  if (![l, e, v].every((x) => Number.isFinite(x) && x >= 0) || Math.abs(l + e + v - 100) > 2) return null;
  return { local: l, empate: e, visita: v };
}

/** Pura: de la entrada a lo que se guarda. */
export function calcularSimulacionFutbol(e: EntradaFutbolBase, opc: { vueltas?: number; ahora?: Date } = {}): DatosSimulacionFutbol {
  const par = parametrosDe(e.liga);
  const inicio = e.liga === "liga-mx" && e.previos.length ? arrastrar(fuerzaFutbol(e.previos.map(marcador), par), par) : undefined;
  const fuerza = fuerzaFutbol(e.jugados.map(marcador), par, inicio);
  const elo = (id: string) => fuerza.get(id) ?? par.base;

  const pendientes: PendienteFutbolGuardado[] = e.pendientes.map(({ proveedor: crudo, ...p }) => {
    const proveedor = proveedorValido(crudo);
    const lam = proveedor
      ? lambdasDesdeProbabilidades(proveedor.local / 100, proveedor.visita / 100, par)
      : probabilidadesFutbol(elo(p.local), elo(p.visita), par);
    // Las tres probabilidades de esos goles esperados (con el proveedor, el empate lo pone el modelo).
    const q = proveedor ? probabilidadesDeLambdas(lam.lambdaLocal, lam.lambdaVisita) : (lam as ReturnType<typeof probabilidadesFutbol>);
    return {
      ...p, fuente: proveedor ? "proveedor" : "fuerza", ...(proveedor ? { proveedor } : {}),
      prob: { local: r3(q.local), empate: r3(q.empate), visita: r3(q.visita) },
      lambda: [r3(lam.lambdaLocal), r3(lam.lambdaVisita)],
    };
  });

  const sim = simularFutbol({
    formato: criterioDe(e.liga),
    equipos: e.equipos,
    jugados: e.jugados.map(marcador),
    pendientes: pendientes.map((p) => ({ local: p.local, visita: p.visita, lambdaLocal: p.lambda[0], lambdaVisita: p.lambda[1] })),
    elo: Object.fromEntries(e.equipos.map((id) => [id, elo(id)])),
    parametros: par,
    llave: { partidos: e.llave.map((x) => ({ local: x.local, visita: x.visita, gl: x.gl, gv: x.gv, ...(x.penales ? { penales: x.penales } : {}) })) },
    vueltas: opc.vueltas ?? 10_000,
    semilla: e.huella, // la misma entrada da la misma salida
  });
  return {
    huella: e.huella,
    calculado_en: (opc.ahora ?? new Date()).toISOString(),
    fuerza: Object.fromEntries(e.equipos.map((id) => [id, r1(elo(id))])),
    jugados: e.jugados,
    pendientes,
    llave: e.llave,
    ...sim,
  };
}

/** Local, empate y visita de dos goles esperados (Poisson, hasta 10 goles). */
function probabilidadesDeLambdas(a: number, b: number) {
  const pois = (l: number) => { const p = [Math.exp(-l)]; for (let k = 1; k <= 10; k++) p.push((p[k - 1]! * l) / k); return p; };
  const x = pois(a), y = pois(b);
  let local = 0, empate = 0, visita = 0;
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const q = x[i]! * y[j]!; if (i > j) local += q; else if (i < j) visita += q; else empate += q; }
  const s = local + empate + visita;
  return { local: local / s, empate: empate / s, visita: visita / s };
}

export async function correrSimulacionFutbol(base: Base, opc: { forzar?: boolean; vueltas?: number } = {}): Promise<ResultadoSimulacionFutbol> {
  const r = {} as ResultadoSimulacionFutbol;
  for (const liga of LIGAS_SIMULADOR) {
    const t0 = Date.now();
    try {
      const e = await rpc<EntradaFutbolBase | null>(base, "simulacion_futbol_entrada", { p_liga: liga });
      if (!e) { r[liga] = { corrida: false, motivo: "sin temporada" }; continue; }
      if (!opc.forzar && e.huella === e.huella_guardada) { r[liga] = { corrida: false, motivo: "sin cambios" }; continue; }
      if (e.equipos.length < (liga === "champions" ? 24 : 8)) { r[liga] = { corrida: false, motivo: `solo ${e.equipos.length} equipos` }; continue; }
      const datos = calcularSimulacionFutbol(e, { vueltas: opc.vueltas });
      await rpc(base, "guardar_liga_datos", { p_liga: liga, p_tipo: "simulacion", p_datos: datos });
      r[liga] = { corrida: true, pendientes: datos.pendientes.length, ms: Date.now() - t0 };
    } catch (err) {
      r[liga] = { corrida: false, error: err instanceof Error ? err.message : String(err), ms: Date.now() - t0 };
    }
  }
  return r;
}
