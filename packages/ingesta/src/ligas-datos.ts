/**
 * Refrescar las posiciones y los líderes de cada liga. Las posiciones, cada 5
 * horas (o cada hora si la liga acaba de tener movimiento); los líderes del
 * futbol, una vez al día. Una liga que falla no detiene a las demás.
 */
import { pedir } from "./apisports.ts";
import { rpc, type Base } from "./base.ts";
import { lideres, posicionesAmericano, posicionesFutbol, RUTA_LIDER, type TipoLider } from "./liga-datos.ts";
import { LIGAS } from "./ligas.ts";

const HORA = 3_600_000;
export type ResultadoLigaDatos = { pedidos: number; guardados: number; errores: string[] };

export async function correrLigaDatos(base: Base, conMovimiento: string[], ahora = Date.now()): Promise<ResultadoLigaDatos> {
  const edades = await rpc<{ liga: string; tipo: string; actualizado_en: string }[]>(base, "liga_datos_edad");
  const edad = (liga: string, tipo: string) => { const f = edades.find((e) => e.liga === liga && e.tipo === tipo); return f ? ahora - new Date(f.actualizado_en).getTime() : Infinity; };
  const r: ResultadoLigaDatos = { pedidos: 0, guardados: 0, errores: [] };
  const guardar = async (liga: string, tipo: string, datos: unknown[]) => {
    // Una respuesta vacía no pisa lo que había: sería borrar la tabla de la pantalla.
    if (datos.length === 0) return;
    await rpc(base, "guardar_liga_datos", { p_liga: liga, p_tipo: tipo, p_datos: datos }); r.guardados++;
  };
  const intento = async (que: string, f: () => Promise<void>) => { try { await f(); } catch (e) { r.errores.push(`${que}: ${e instanceof Error ? e.message : String(e)}`); } };

  for (const liga of LIGAS) {
    if (edad(liga.clave, "posiciones") > (conMovimiento.includes(liga.clave) ? HORA : 5 * HORA)) {
      await intento(`posiciones ${liga.clave}`, async () => {
        r.pedidos++;
        const params = { league: liga.id, season: liga.temporada };
        if (liga.api === "futbol") await guardar(liga.clave, "posiciones", posicionesFutbol(await pedir("futbol", "/standings", params), liga.clave));
        else await guardar(liga.clave, "posiciones", posicionesAmericano(await pedir("americano", "/standings", params)));
      });
    }
    if (liga.api !== "futbol") continue; // Los líderes de la NFL llegan con ESPN, en la fase 2.
    for (const tipo of Object.keys(RUTA_LIDER) as TipoLider[]) {
      if (edad(liga.clave, tipo) <= 20 * HORA) continue;
      await intento(`${tipo} ${liga.clave}`, async () => {
        r.pedidos++;
        await guardar(liga.clave, tipo, lideres(await pedir("futbol", RUTA_LIDER[tipo], { league: liga.id, season: liga.temporada }), tipo));
      });
    }
  }
  return r;
}
