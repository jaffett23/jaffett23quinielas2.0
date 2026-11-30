/**
 * Borrar las cuentas cuyo plazo de 14 días ya venció. Postgres dice cuáles y deja
 * en orden sus grupos (`cuentas_por_borrar`); aquí se borra el usuario de Auth, y
 * con él cae en cascada todo lo suyo. Va solo en la pasada completa (cada seis
 * horas): no hay prisa, y un fallo se reintenta en la siguiente.
 */
import { rpc, type Base } from "./base.ts";

export type ResultadoCuentas = { vencidas: number; borradas: number; errores: string[] };

export async function borrarCuentasVencidas(base: Base): Promise<ResultadoCuentas> {
  const r: ResultadoCuentas = { vencidas: 0, borradas: 0, errores: [] };
  const ids = await rpc<string[]>(base, "cuentas_por_borrar");
  r.vencidas = ids.length;
  for (const id of ids) {
    try {
      const res = await fetch(`${base.url}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: { apikey: base.llave }, cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      r.borradas++;
    } catch (e) { r.errores.push(`${id.slice(0, 8)}: ${e instanceof Error ? e.message : String(e)}`); }
  }
  return r;
}
