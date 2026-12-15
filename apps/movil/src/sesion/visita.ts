/**
 * La visita del día (076, tablero del panel, 15 dic 2026): al abrir la app y al volver a ella,
 * la base anota una fila por persona y día (`registrar_visita`). Solo el día, la plataforma y
 * la hora de la primera apertura. La base descarta las repetidas, así que aquí basta con no
 * llamar más de una vez por hora. Un fallo (sin red, o la 076 aún sin aplicar) se calla: no es
 * algo que quien juega deba ver.
 */
import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { supabase } from "@/datos";

const HORA = 60 * 60_000;
let ultima = 0;

async function anotar(): Promise<void> {
  if (Date.now() - ultima < HORA) return;
  ultima = Date.now();
  const plataforma = Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : "web";
  const { error } = await supabase.rpc("registrar_visita", { p_plataforma: plataforma });
  if (error) ultima = 0;
}

export function useVisita(activa: boolean): void {
  useEffect(() => {
    if (!activa) return;
    void anotar().catch(() => { ultima = 0; });
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") void anotar().catch(() => { ultima = 0; }); });
    return () => sub.remove();
  }, [activa]);
}
