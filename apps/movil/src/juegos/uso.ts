/**
 * Cuánta gente juega y cuánto tiempo (090, pedido de Braulio, 26 dic 2026). La base suma por persona,
 * día y modo: partidas, terminadas y segundos. El tiempo corre desde que empieza la partida hasta que
 * acaba, solo con la app a la vista. Un fallo se calla: contar nunca detiene el juego.
 */
import type { ModoHilo } from "@jaffett23/reglas";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { supabase } from "@/datos";

class Uso {
  private segundos = 0;
  private corre = false;
  private readonly modo: ModoHilo;
  constructor(modo: ModoHilo) { this.modo = modo; }

  empieza() { if (!this.corre) { this.corre = true; this.manda(true, false); } }
  suma(dt: number) { if (this.corre) this.segundos += dt; }
  termina() { if (this.corre) { this.manda(false, true); this.corre = false; } }
  /** Al salir o dejar la app: guarda lo que va, sin dar la partida por terminada. */
  guarda() { if (this.corre && this.segundos >= 0.5) this.manda(false, false); }

  private manda(empieza: boolean, termina: boolean) {
    const segundos = Math.round(this.segundos);
    this.segundos -= segundos;
    void (async () => {
      await supabase.rpc("anotar_minijuego", { p_juego: "ultimo-hilo", p_modo: this.modo, p_empieza: empieza, p_termina: termina, p_segundos: segundos });
    })().catch(() => {});
  }
}

export function useUso(modo: ModoHilo): Uso {
  const [uso] = useState(() => new Uso(modo));
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "background") uso.guarda(); });
    return () => { sub.remove(); uso.guarda(); };
  }, [uso]);
  return uso;
}
