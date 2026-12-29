/**
 * El tablero del panel (artefacto 67 · A «Diez tarjetas», 15 dic 2026): de lo que contesta
 * `admin_tablero()` (076) a las diez tarjetas. Puro y con su prueba: aquí se decide cuánto
 * cambió una cifra, qué porcentaje lleva cada medidor y qué dice cada pie.
 */
import type { Tablero } from "../app/panel/tipos.ts";
import { TABLERO as T, cifra } from "./panel-textos.ts";

export type Cambio = { texto: string; clase: "sube" | "baja" | "igual" };
export type Grafico =
  | { tipo: "barritas"; barras: { alto: number; titulo: string }[] }
  | { tipo: "medidor"; parte: number; tono: "azul" | "verde" | "magenta" }
  | { tipo: "partes"; partes: { n: number; tono: "tinta" | "azul" | "magenta" | "velo" }[] };
export type Tarjeta = { clave: string; rotulo: string; cifra: string; cambio: Cambio | null; chip?: string; grafico: Grafico | null; pie: string; pie2?: string };

/** Porcentaje entero; sin base, 0. */
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** La diferencia en número, no en porcentaje (con pocas cuentas un porcentaje exagera, D4). */
export function cambio(ahora: number, antes: number): Cambio {
  const d = ahora - antes;
  if (d === 0) return { texto: T.igual, clase: "igual" };
  return d > 0 ? { texto: `+${cifra.format(d)}`, clase: "sube" } : { texto: `−${cifra.format(-d)}`, clase: "baja" };
}

/** Los 30 días que acaban en `hoy` (AAAA-MM-DD), del más viejo al de hoy. */
export function dias30(hoy: string): string[] {
  const base = Date.parse(`${hoy}T00:00:00Z`);
  return Array.from({ length: 30 }, (_, i) => new Date(base - (29 - i) * 86_400_000).toISOString().slice(0, 10));
}

/** Alto de cada barrita en porcentaje de la más alta; un día en cero se queda en un trazo. */
export function barritas(serie: number[], hoy: string, texto: (n: number) => string): Grafico {
  const max = Math.max(1, ...serie);
  const fechas = dias30(hoy);
  return { tipo: "barritas", barras: serie.map((n, i) => ({ alto: n === 0 ? 0 : Math.max(6, Math.round((n / max) * 100)), titulo: T.barra(fechas[i] ?? hoy, texto(n)) })) };
}

/** La adherencia: el promedio de activas por día entre las activas del mes. */
export const adherencia = (diaPromedio: number, mes: number) => (mes > 0 ? Math.min(100, Math.round((diaPromedio / mes) * 100)) : 0);

export function tarjetas(t: Tablero): Tarjeta[] {
  const { registradas: r, activas: a, predicciones: p, grupos: g, juegos: j, avisos: v } = t;
  const adher = adherencia(a.dia_promedio, a.mes);
  const vuelven = pct(a.vuelven, a.semana_antes);
  return [
    { clave: "registradas", rotulo: T.registradas, cifra: cifra.format(r.total), cambio: cambio(r.total, r.antes), grafico: barritas(r.serie, t.hoy, T.nRegistradas), pie: T.pieRegistradas(r.de_v1, r.nuevas_7d) + (r.testers ? ` · ${T.testers(r.testers)}` : ""), pie2: T.paises(r.paises) },
    { clave: "hoy", rotulo: T.activasHoy, cifra: cifra.format(a.hoy), cambio: cambio(a.hoy, a.hoy_antes), grafico: barritas(a.serie, t.hoy, T.personas), pie: T.pieHoy(t.hoy) },
    { clave: "semana", rotulo: T.activasSemana, cifra: cifra.format(a.semana), cambio: cambio(a.semana, a.semana_antes), grafico: { tipo: "medidor", parte: pct(a.semana, r.total), tono: "azul" }, pie: T.pieSemana(pct(a.semana, r.total)) },
    { clave: "mes", rotulo: T.activasMes, cifra: cifra.format(a.mes), cambio: null, grafico: { tipo: "medidor", parte: adher, tono: "azul" }, pie: T.pieMes(adher, Math.round((adher / 100) * 30)) },
    { clave: "vuelven", rotulo: T.vuelven, cifra: a.semana_antes ? `${vuelven} %` : "—", cambio: null, grafico: { tipo: "medidor", parte: vuelven, tono: "verde" }, pie: T.pieVuelven(a.vuelven, a.semana_antes) },
    { clave: "predicciones", rotulo: T.predicciones, cifra: cifra.format(p.semana), cambio: cambio(p.semana, p.semana_antes), grafico: barritas(p.serie, t.hoy, T.nPredicciones), pie: T.piePredicciones },
    { clave: "llenaron", rotulo: T.llenaron, cifra: cifra.format(p.llenaron), cambio: cambio(p.llenaron, p.llenaron_antes), grafico: { tipo: "medidor", parte: pct(p.llenaron, a.semana), tono: "magenta" }, pie: T.pieLlenaron(pct(p.llenaron, a.semana)) },
    { clave: "grupos", rotulo: T.grupos, cifra: cifra.format(g.total), cambio: null, chip: g.nuevos_7d > 0 ? T.nuevosGrupos(g.nuevos_7d) : undefined, grafico: null, pie: T.pieGrupos(g.miembros_promedio) },
    { clave: "juegos", rotulo: T.juegos, cifra: cifra.format(j.uep), cambio: null, grafico: { tipo: "partes", partes: [{ n: j.uep, tono: "tinta" }, { n: j.fantasy, tono: "magenta" }] }, pie: T.pieJuegos(j.uep_vivas, j.uep, j.fantasy) },
    { clave: "avisos", rotulo: T.avisos, cifra: cifra.format(v.personas), cambio: null, grafico: { tipo: "partes", partes: [{ n: v.ios, tono: "tinta" }, { n: v.android, tono: "azul" }, { n: Math.max(0, r.total - v.personas), tono: "velo" }] }, pie: T.pieAvisos(pct(v.personas, r.total), v.ios, v.android) },
  ];
}
