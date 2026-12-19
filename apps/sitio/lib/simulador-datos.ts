/**
 * Lo que lee el simulador en la web: una sola llamada a `simulador_nfl()` (072), sin cookies y
 * con la llave publicable (anon). Tolerante: si la base no contesta, null. Ninguna regla vive
 * aquí: el escenario lo arma @jaffett23/reglas (simulador-nfl.ts), igual que en la app.
 */
import type { DatosSimFutbol, DatosSimulador, EquipoSimulador } from "@jaffett23/reglas";

export type SimuladorWeb = { temporada: string; actualizado_en: string; equipos: EquipoSimulador[]; simulacion: DatosSimulador };

/** La simulación cambia cuando termina un partido: diez minutos de caché bastan. */
export const FRESCURA_SIMULADOR = 600;

export async function leerSimulador(): Promise<SimuladorWeb | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, llave = process.env.NEXT_PUBLIC_SUPABASE_LLAVE;
  if (!url || !llave) return null;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/simulador_nfl`, {
      method: "POST", headers: { apikey: llave, "Content-Type": "application/json" }, body: "{}", next: { revalidate: FRESCURA_SIMULADOR },
    });
    if (!r.ok) return null;
    return (await r.json()) as SimuladorWeb | null;
  } catch { return null; }
}

/** Un equipo de futbol en el simulador: su jersey (dos colores y patrón), nunca su escudo. */
export type EquipoFutbolWeb = { id: string; abrev: string; nombre: string; corto: string; c1: string | null; c2: string | null; patron: string | null };
export type SimuladorFutbolWeb = { liga: "champions" | "liga-mx"; temporada: string; actualizado_en: string; equipos: EquipoFutbolWeb[]; simulacion: DatosSimFutbol };

/** `simulador_futbol(p_liga)` (077), igual de tolerante que la de la NFL. */
export async function leerSimuladorFutbol(liga: "champions" | "liga-mx"): Promise<SimuladorFutbolWeb | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, llave = process.env.NEXT_PUBLIC_SUPABASE_LLAVE;
  if (!url || !llave) return null;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/simulador_futbol`, {
      method: "POST", headers: { apikey: llave, "Content-Type": "application/json" }, body: JSON.stringify({ p_liga: liga }), next: { revalidate: FRESCURA_SIMULADOR },
    });
    if (!r.ok) return null;
    const d = (await r.json()) as SimuladorFutbolWeb | null;
    return d?.simulacion?.pendientes ? d : null;
  } catch { return null; }
}
