/**
 * Los minijuegos en el tablero (090): de lo que contesta `admin_minijuegos()` a tres tarjetas y un
 * renglón por modo. Puro y con su prueba.
 */
import type { GenteMinijuegos, Minijuegos } from "../app/panel/tipos.ts";
import { barritas, cambio, pct, type Tarjeta } from "./panel-tablero.ts";
import { cifra, MINIJUEGOS as T, tiempo } from "./panel-textos.ts";

/** El cambio en tiempo se dice en tiempo, no en segundos sueltos. */
function cambioTiempo(ahora: number, antes: number) {
  const c = cambio(ahora, antes);
  return ahora === antes ? c : { ...c, texto: `${ahora > antes ? "+" : "−"}${tiempo(Math.abs(ahora - antes))}` };
}

export function tarjetasMinijuegos(d: Minijuegos): Tarjeta[] {
  const porPersona = d.personas > 0 ? (d.partidas / d.personas).toFixed(1).replace(/\.0$/, "") : "0";
  return [
    { clave: "personas", rotulo: T.personas, cifra: cifra.format(d.personas), cambio: cambio(d.personas, d.personas_antes), grafico: barritas(d.serie, d.hoy, T.nPersonas), pie: T.piePersonas(d.personas_hoy) },
    { clave: "tiempo", rotulo: T.tiempo, cifra: tiempo(d.segundos), cambio: cambioTiempo(d.segundos, d.segundos_antes), grafico: null, pie: T.pieTiempo(d.mediana) },
    { clave: "partidas", rotulo: T.partidas, cifra: cifra.format(d.partidas), cambio: cambio(d.partidas, d.partidas_antes), grafico: null, pie: T.piePartidas(porPersona) },
  ];
}

export function modos(d: Minijuegos): { clave: string; celdas: string[] }[] {
  return d.modos.map((m) => ({
    clave: m.modo,
    celdas: [T.modo[m.modo] ?? m.modo, cifra.format(m.personas), cifra.format(m.partidas), `${pct(m.terminadas, m.partidas)} %`, tiempo(m.segundos), m.partidas > 0 ? tiempo(m.segundos / m.partidas) : "—"],
  }));
}

/** «Tres tiros 4 · Elige y mira 2»; con un solo modo basta su nombre, porque la cifra ya va al lado. */
export function modosDe(f: GenteMinijuegos["filas"][number]): string {
  const nombre = (m: string) => T.modo[m] ?? m;
  return f.modos.length === 1 ? nombre(f.modos[0]!.modo) : f.modos.map((m) => `${nombre(m.modo)} ${cifra.format(m.partidas)}`).join(" · ");
}
