/**
 * Lo que lee el simulador en la web: una sola llamada a `simulador_nfl()` (072), sin cookies y
 * con la llave publicable (anon). Tolerante: si la base no contesta, null. Ninguna regla vive
 * aquí: el escenario lo arma @jaffett23/reglas (simulador-nfl.ts), igual que en la app.
 */
import type { DatosSimulador, EquipoSimulador } from "@jaffett23/reglas";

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
