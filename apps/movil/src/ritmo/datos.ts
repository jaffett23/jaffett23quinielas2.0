/** Lo que leen y escriben los pasos de quien llega (085). En qué paso va lo decide `ritmo()` de las reglas. */
import type { HechosRitmo } from "@jaffett23/reglas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/datos";
import { useSesion } from "@/sesion/Sesion";
import { contarPaso } from "./contar";

type Lados = {
  local: string; local_color1: string | null; local_color2: string | null; local_patron: string | null;
  visitante: string; visitante_color1: string | null; visitante_color2: string | null; visitante_patron: string | null;
};
export type Resultado = Lados & {
  partido_id: number; liga: string; liga_nombre: string; deporte: string; jornada_id: number; jornada: string;
  goles_local: number; goles_visitante: number; penales: "local" | "visitante" | null;
  mi_local: number; mi_visitante: number; pts_local: number; pts_visitante: number; pts_resultado: number; total: number;
  /** Lo que sumó Pronos en el mismo partido; null si no lo llenó. */
  pronos: number | null;
};
export type MiRitmo =
  | { activo: false; resultado: Resultado | null }
  | (HechosRitmo & { activo: true; resultado: Resultado | null; liga: string | null; primero: { local: string; visitante: string; inicia_en: string } | null });

export type PartidoRitmo = Lados & {
  partido_id: number; inicia_en: string; local_nombre: string; visitante_nombre: string; mi_local: number | null; mi_visitante: number | null;
};
export type LigaRitmo = { liga_id: number; clave: string; nombre: string; deporte: string; marcador_max: number; jornada: string; partidos: PartidoRitmo[] };

const APAGADO: MiRitmo = { activo: false, resultado: null };

/** Va bajo «home»: guardar un marcador, elegir equipo o entrar a un grupo ya la refresca. */
export function useMiRitmo() {
  const id = useSesion().perfil?.id;
  return useQuery({
    queryKey: ["home", "ritmo", id],
    enabled: !!id,
    retry: 1,
    staleTime: 60_000,
    refetchInterval: (q) => ((q.state.data as MiRitmo | undefined)?.activo ? 60_000 : false),
    queryFn: async (): Promise<MiRitmo> => {
      const { data, error } = await supabase.rpc("mi_ritmo");
      if (error) throw error;
      return (data as MiRitmo | null) ?? APAGADO;
    },
  });
}

export function useRitmoPartidos(activa: boolean) {
  return useQuery({
    queryKey: ["ritmo", "partidos"],
    enabled: activa,
    refetchInterval: 60_000,
    queryFn: async (): Promise<LigaRitmo[]> => {
      const { data, error } = await supabase.rpc("ritmo_partidos");
      if (error) throw error;
      return (data ?? []) as LigaRitmo[];
    },
  });
}

/** Lo que cambia los pasos: se ve al instante y la base manda después. */
export function useCambiarRitmo() {
  const consultas = useQueryClient();
  const llave = ["home", "ritmo", useSesion().perfil?.id];
  return useMutation({
    mutationFn: async (v: { que: "todo" } | { que: "recibo" } | { que: "saltar"; paso: 3 | 4 }) => {
      const { error } = v.que === "todo" ? await supabase.rpc("ritmo_todo") : v.que === "recibo" ? await supabase.rpc("ritmo_recibo") : await supabase.rpc("ritmo_saltar", { p_paso: v.paso });
      if (error) throw error;
    },
    onMutate: async (v) => {
      await consultas.cancelQueries({ queryKey: llave });
      const antes = consultas.getQueryData<MiRitmo>(llave);
      consultas.setQueryData<MiRitmo>(llave, (d) => {
        if (!d) return d;
        if (v.que === "todo") return { activo: false, resultado: d.resultado };
        if (v.que === "recibo") return { ...d, resultado: null };
        return d.activo ? { ...d, saltos: [...d.saltos, v.paso] } : d;
      });
      return { antes };
    },
    onError: (_e, _v, c) => { if (c?.antes) consultas.setQueryData(llave, c.antes); },
    onSettled: () => { void consultas.invalidateQueries({ queryKey: ["home"] }); },
  });
}

/** Los primeros marcadores: su liga entra a Inicio y se guardan uno por uno (Postgres valida cada cierre). */
export function useGuardarPrimeros() {
  const consultas = useQueryClient();
  const id = useSesion().perfil?.id;
  return useMutation({
    mutationFn: async (v: { liga: number; marcadores: { partido: number; local: number; visitante: number }[] }) => {
      const { error: fallo } = await supabase.from("ligas_usuario").insert({ usuario_id: id, liga_id: v.liga });
      if (fallo && fallo.code !== "23505") throw fallo;
      const errores = (await Promise.all(v.marcadores.map((m) =>
        supabase.rpc("guardar_prediccion", { p_partido: m.partido, p_local: m.local, p_visitante: m.visitante })))).map((r) => r.error).filter((x) => x != null);
      if (errores[0]) throw errores[0];
      // Aquí y no en la pantalla: la capa se va en cuanto hay marcadores y sus avisos ya no correrían.
      contarPaso("primeros_tres");
    },
    // También con error: lo que sí se guardó cuenta.
    onSettled: () => Promise.all([
      consultas.invalidateQueries({ queryKey: ["home"] }), consultas.invalidateQueries({ queryKey: ["jornada"] }), consultas.invalidateQueries({ queryKey: ["ritmo"] }),
    ]),
  });
}
