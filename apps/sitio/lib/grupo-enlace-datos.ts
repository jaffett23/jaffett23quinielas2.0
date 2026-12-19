/**
 * Lo que lee la página del enlace de un grupo: `grupo_por_enlace(código)` (079), sin cookies y con
 * la llave publicable (anon). Solo nombre, liga, juego, cuántos y la imagen aprobada: nunca
 * personas ni el id. Tolerante: si la base no contesta o el código no existe, null.
 */
import { codigoDeGrupo } from "@jaffett23/reglas";

export type GrupoEnlace = {
  codigo: string; nombre: string; liga: string; liga_clave: string; modalidad: "quiniela" | "ultimo_en_pie";
  temporada: string | null; miembros: number; lleno: boolean; uep_vidas: number | null; imagen: string | null; portada: string | null;
};

/** Un minuto: lo que cambia es cuántos son. */
export const FRESCURA_GRUPO = 60;

export async function leerGrupoEnlace(crudo: string): Promise<GrupoEnlace | null> {
  const codigo = codigoDeGrupo(crudo);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, llave = process.env.NEXT_PUBLIC_SUPABASE_LLAVE;
  if (!codigo || !url || !llave) return null;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/grupo_por_enlace`, {
      method: "POST", headers: { apikey: llave, "Content-Type": "application/json" },
      body: JSON.stringify({ p_codigo: codigo }), next: { revalidate: FRESCURA_GRUPO },
    });
    if (!r.ok) return null;
    return (await r.json()) as GrupoEnlace | null;
  } catch { return null; }
}
