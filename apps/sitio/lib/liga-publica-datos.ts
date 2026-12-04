/**
 * Lo que lee la página de una liga: una sola llamada a `liga_publica(clave)` (041), sin cookies
 * y con la llave publicable. Tolerante: si la base no contesta, devuelve null y la página se
 * pinta sin partidos; nunca lanza. Ninguna regla vive aquí.
 */
import type { Jornada } from "./ligas-publicas";

export type Lado = { abr: string; nombre: string; c1: string | null; c2: string | null };
export type PartidoPublico = {
  id: number; inicia_en: string; estatus: string; minuto: string | null;
  goles_local: number | null; goles_visitante: number | null; empezo: boolean;
  local: Lado; visitante: Lado; pronos: { local: number; visitante: number } | null;
};
export type LigaDatos = { clave: string; nombre: string; deporte: string; marcador_max: number; temporada: string | null; jornada: Jornada; ahora: string; partidos: PartidoPublico[] };

/** Cada cuánto se vuelve a pedir, en segundos. El marcador en vivo de verdad está en la app. */
export const FRESCURA = 120;

export async function leerLiga(clave: string): Promise<LigaDatos | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, llave = process.env.NEXT_PUBLIC_SUPABASE_LLAVE;
  if (!url || !llave) return null;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/liga_publica`, {
      method: "POST", headers: { apikey: llave, "Content-Type": "application/json" },
      body: JSON.stringify({ p_clave: clave }), next: { revalidate: FRESCURA },
    });
    if (!r.ok) return null;
    return (await r.json()) as LigaDatos | null;
  } catch { return null; }
}
