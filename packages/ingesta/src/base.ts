/**
 * Hablar con la base v2 desde el servidor. Las funciones de la ingesta solo las
 * ejecuta service_role, así que esto lleva la llave SECRETA: nunca se importa
 * desde la app ni desde el navegador. Las llaves sb_secret_ no son JWT: viajan
 * solas en `apikey`, sin Authorization.
 */
export type Base = { url: string; llave: string };

export function baseDelEntorno(): Base {
  const url = process.env.SUPABASE_URL, llave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !llave) throw new Error("Faltan SUPABASE_URL y SUPABASE_SECRET_KEY");
  return { url, llave };
}

export async function rpc<T = unknown>(base: Base, fn: string, cuerpo: unknown = {}): Promise<T> {
  const r = await fetch(`${base.url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: base.llave, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  const texto = await r.text();
  return (texto ? JSON.parse(texto) : null) as T;
}

/** Leer una tabla por REST (PostgREST), con la llave secreta. Solo para lo que no tiene función. */
export async function leer<T = unknown>(base: Base, ruta: string): Promise<T> {
  const r = await fetch(`${base.url}/rest/v1/${ruta}`, { headers: { apikey: base.llave }, cache: "no-store" });
  if (!r.ok) throw new Error(`${ruta.split("?")[0]}: ${r.status} ${await r.text()}`);
  return (await r.json()) as T;
}
