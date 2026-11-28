/**
 * El cliente de API-Sports. Una función: pedir y devolver `response`.
 * La llave va en `x-apisports-key`; en las sesiones de la nube la inyecta el
 * proxy y aquí viaja un marcador. Un error del proveedor es un error, no una
 * lista vacía: cargar «cero partidos» borraría la jornada de la pantalla.
 */
import { HOST, type Api } from "./ligas.ts";

export async function pedir<T>(api: Api, ruta: string, params: Record<string, string | number>, llave = process.env.APISPORTS_KEY ?? "inyectada-por-el-proxy"): Promise<T[]> {
  const url = new URL(ruta, HOST[api]);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  for (let intento = 1; ; intento++) {
    const r = await fetch(url, { headers: { "x-apisports-key": llave } });
    if (r.status === 429 && intento < 4) { await new Promise((ok) => setTimeout(ok, 1500 * intento)); continue; }
    if (!r.ok) throw new Error(`API-Sports ${r.status} en ${url.pathname}${url.search}`);
    const cuerpo = (await r.json()) as { errors: unknown; response: T[] };
    const errores = Array.isArray(cuerpo.errors) ? cuerpo.errors : Object.values(cuerpo.errors ?? {});
    if (errores.length) throw new Error(`API-Sports en ${url.pathname}${url.search}: ${JSON.stringify(cuerpo.errors)}`);
    return cuerpo.response;
  }
}
