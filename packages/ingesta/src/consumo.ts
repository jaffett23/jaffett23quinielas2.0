/**
 * Lo que llevamos gastado hoy, según el propio proveedor. `/status` dice el
 * plan, cuándo vence y las peticiones del día de cada API (futbol y americano
 * se cuentan aparte). Se anota al final de cada pasada para el medidor.
 */
import { rpc, type Base } from "./base.ts";
import { HOST, type Api } from "./ligas.ts";

export type Consumo = { api: Api; usadas: number; limite: number; plan: string | null; vence: string | null };
type Estado = { response?: { subscription?: { plan?: string; end?: string }; requests?: { current?: number; limit_day?: number } } };

export function consumoDe(api: Api, estado: Estado): Consumo | null {
  const r = estado.response?.requests;
  if (typeof r?.current !== "number" || typeof r.limit_day !== "number") return null;
  return { api, usadas: r.current, limite: r.limit_day, plan: estado.response?.subscription?.plan ?? null, vence: estado.response?.subscription?.end ?? null };
}

export async function registrarConsumo(base: Base, llave = process.env.APISPORTS_KEY ?? "inyectada-por-el-proxy"): Promise<Consumo[]> {
  const lista: Consumo[] = [];
  for (const api of Object.keys(HOST) as Api[]) {
    try {
      const r = await fetch(`${HOST[api]}/status`, { headers: { "x-apisports-key": llave }, cache: "no-store" });
      const c = r.ok ? consumoDe(api, (await r.json()) as Estado) : null;
      if (c) lista.push(c);
    } catch { /* El medidor nunca tumba la ingesta. */ }
  }
  if (lista.length) await rpc(base, "registrar_consumo", { p: lista }).catch(() => {});
  return lista;
}
