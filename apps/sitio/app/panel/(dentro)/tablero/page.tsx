/**
 * El tablero (artefacto 67 · A «Diez tarjetas», elegido el 15 de diciembre de 2026): diez
 * cifras con su cambio contra los 7 días anteriores y su tendencia. Una sola lectura,
 * `admin_tablero()` (076), que vuelve a pasar por `admin_ok()`. Las cuentas, en
 * lib/panel-tablero.ts; los textos, en lib/panel-textos.ts.
 */
import { llamar } from "../../../../lib/supabase-servidor";
import type { Tablero } from "../../tipos";
import { Vista } from "./Vista";

export default async function TableroPanel() {
  return <Vista t={await llamar<Tablero>("admin_tablero")} />;
}
