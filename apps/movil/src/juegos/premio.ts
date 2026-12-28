/**
 * Las 5 Chispas por la primera victoria del día (093; D7 y D13, 26 dic 2026): solo si juegas tú y
 * contra Pronos. La base pone la semilla antes del primer toque y jaffett23.com vuelve a jugar la
 * partida antes de pagar: aquí no se decide nada, solo se pide y se enseña lo que contestó.
 * Sin red, o si hoy ya se cobró, se juega igual con una semilla propia.
 */
import { MOTOR_HILO } from "@jaffett23/reglas";
import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { supabase } from "@/datos";
import { useSesion } from "@/sesion/Sesion";
import { SITIO } from "@/simulador/compartir";
import type { Elenco } from "./elenco";
import type { Partida } from "./partida";

const LLAVE = ["minijuego-hoy"];
/** Lo que se aguanta el primer toque si la semilla no ha llegado. */
const ESPERA = 1500;
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Cuántas Chispas quedan por ganar hoy. 0: ya las ganaste, o no hay premio. */
export function usePremioHoy(): number {
  const id = useSesion().perfil?.id;
  return useQuery({
    queryKey: [...LLAVE, id], enabled: !!id, staleTime: 5 * 60_000, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("minijuego_hoy", { p_juego: "ultimo-hilo" });
      if (error) throw error;
      return (data as number | null) ?? 0;
    },
  }).data ?? 0;
}

export type EstadoPremio = { cual: "nada" | "pagado" | "falla"; chispas: number };

class Premio {
  /** Cambia cuando ya se sabe si pagó. */
  avisa: (e: EstadoPremio) => void = () => {};
  private id: string | null = null;
  private espera: boolean;
  private toque: (() => void) | null = null;
  private cobrando = false;
  private readonly partida: Partida;
  private readonly elenco: Elenco;
  private readonly consultas: QueryClient;

  constructor(partida: Partida, elenco: Elenco, hoy: number, consultas: QueryClient) {
    this.partida = partida; this.elenco = elenco; this.consultas = consultas;
    this.espera = hoy > 0 && elenco.modo !== "mira" && elenco.dePronos !== null;
  }

  async pide() {
    if (!this.espera) return;
    const { modo, pelotas, dePronos } = this.elenco;
    const llega = Promise.resolve(supabase.rpc("minijuego_empezar", { p_juego: "ultimo-hilo", p_modo: modo, p_pelotas: pelotas.length, p_de_pronos: dePronos, p_motor: MOTOR_HILO }));
    const r = await Promise.race([llega.then((x) => x.data as { partida: string; semilla: number } | null, () => null), pausa(ESPERA).then(() => null)]);
    if (r) { this.partida.siembra(r.semilla); this.id = r.partida; }
    this.espera = false;
    const toque = this.toque;
    this.toque = null;
    toque?.();
  }

  /** El toque que llegó antes que la semilla se guarda y se da en cuanto llegue. */
  aguanta(toque: () => void): boolean {
    if (this.espera) this.toque = toque;
    return this.espera;
  }

  async cobra() {
    if (!this.id || this.cobrando) return;
    this.cobrando = true;
    const cuerpo = JSON.stringify({ partida: this.id, toques: this.partida.toques.map((t) => [t.paso, t.x, t.y]) });
    for (const antes of [0, 1500, 4000]) {
      await pausa(antes);
      try {
        const token = (await supabase.auth.getSession()).data.session?.access_token;
        const r = await fetch(`${Platform.OS === "web" ? "" : SITIO}/api/minijuego`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: cuerpo });
        if (r.status >= 500) continue;
        const chispas = r.ok ? ((await r.json()) as { chispas: number }).chispas : 0;
        if (chispas > 0) {
          this.avisa({ cual: "pagado", chispas });
          for (const queryKey of [LLAVE, ["yo"], ["tienda"]]) void this.consultas.invalidateQueries({ queryKey });
        }
        return;
      } catch { /* sin red: se vuelve a intentar */ }
    }
    this.cobrando = false;
    this.avisa({ cual: "falla", chispas: 0 });
  }
}

export function usePremio(partida: Partida, elenco: Elenco) {
  const hoy = usePremioHoy(), consultas = useQueryClient();
  const [premio] = useState(() => new Premio(partida, elenco, hoy, consultas));
  const [estado, setEstado] = useState<EstadoPremio>({ cual: "nada", chispas: 0 });
  useEffect(() => {
    premio.avisa = setEstado;
    void premio.pide();
    return () => { premio.avisa = () => {}; };
  }, [premio]);
  return { premio, estado };
}
