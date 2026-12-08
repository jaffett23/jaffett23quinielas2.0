/**
 * La tarea de cada minuto (D6): dos consultas ligeras separadas por 30 segundos, cada una
 * seguida de las Live Activities y la notificación fija de Android. Vercel no programa por
 * debajo del minuto, así que la segunda espera dentro de la misma llamada.
 * Se enciende con `funciones_activas.vivo_30s`; apagada, no gasta ni una petición.
 */
import type { Base } from "./base.ts";
import { correrActividades, type ResultadoActividades } from "./actividades.ts";
import { correrLigero, funcionActiva, type ResultadoLigero } from "./vivo-ligero.ts";

export type Pasada = { ligero: ResultadoLigero | { error: string }; actividades: ResultadoActividades | { error: string } };
export type ResultadoVivo30 = { encendida: boolean; pasadas: Pasada[]; ms: number };

const mensaje = (e: unknown) => ({ error: e instanceof Error ? e.message : String(e) });

async function pasada(base: Base): Promise<Pasada> {
  const ligero = await correrLigero(base).catch(mensaje);
  // Las actividades van aunque la consulta falle: un aparato apagado o un final por mandar no esperan.
  const actividades = await correrActividades(base).catch(mensaje);
  return { ligero, actividades };
}

export async function correrVivo30(base: Base, espera = 30_000): Promise<ResultadoVivo30> {
  const t0 = Date.now();
  if (!(await funcionActiva(base, "vivo_30s"))) return { encendida: false, pasadas: [], ms: Date.now() - t0 };
  const pasadas = [await pasada(base)];
  // Si en la primera no había nada en juego, la segunda tampoco lo tendrá.
  const primera = pasadas[0]!.ligero;
  if (!("ligas" in primera) || primera.ligas.length) {
    await new Promise((ok) => setTimeout(ok, Math.max(0, espera - (Date.now() - t0))));
    pasadas.push(await pasada(base));
  }
  return { encendida: true, pasadas, ms: Date.now() - t0 };
}
