/** Lo que lee Home: una llamada para las ligas y otra para lo que cierra pronto. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/datos";

export type LigaHome = {
  liga_id: number; clave: string; nombre: string; deporte: string; orden: number; modalidades: string[];
  jornada_id: number | null; jornada: string | null;
  partidos: number; llenos: number; cierra_en: string | null;
  puntos: number | null; puesto: number | null;
  uep_vidas: number | null; uep_vidas_compradas: number; uep_en_pie: number; uep_jugadores: number; uep_puesto: number | null;
  uep_equipo: string | null; uep_color1: string | null; uep_color2: string | null; uep_patron: string | null; uep_cierra_en: string | null;
  aparte_partidos: number | null; aparte_cierra_en: string | null; aparte_jornada: string | null; aparte_tipo: "adelantado" | "aplazado" | null;
};

export type Urgente = {
  partido_id: number; liga_id: number; deporte: string; inicia_en: string;
  local: string; local_color1: string | null; local_color2: string | null; local_patron: string | null;
  visitante: string; visitante_color1: string | null; visitante_color2: string | null; visitante_patron: string | null;
};

export type LigaCatalogo = { id: number; nombre: string; deporte: string; orden: number };

/** «Cierra pronto» del brief: menos de 30 minutos. */
export const MINUTOS_PRONTO = 30;
const CADA_MINUTO = 60_000;

/** `cadaMinuto: false` para quien solo escucha (los widgets, fuera/Fuera.tsx): no agrega su propia consulta cada minuto. */
export function useResumenHome(cadaMinuto = true) {
  return useQuery({
    queryKey: ["home", "resumen"],
    refetchInterval: cadaMinuto ? CADA_MINUTO : false,
    queryFn: async (): Promise<LigaHome[]> => {
      const { data, error } = await supabase.rpc("resumen_home");
      if (error) throw error;
      return (data ?? []) as LigaHome[];
    },
  });
}

export function useCierranPronto() {
  return useQuery({
    queryKey: ["home", "pronto"],
    refetchInterval: CADA_MINUTO,
    queryFn: async (): Promise<Urgente[]> => {
      const { data, error } = await supabase.rpc("cierran_pronto", { p_minutos: MINUTOS_PRONTO });
      if (error) throw error;
      return (data ?? []) as Urgente[];
    },
  });
}

export function useCatalogoLigas() {
  return useQuery({
    queryKey: ["ligas", "catalogo"],
    staleTime: Infinity,
    queryFn: async (): Promise<LigaCatalogo[]> => {
      const { data, error } = await supabase.from("ligas").select("id, nombre, orden, deportes(clave)").eq("activa", true).order("orden");
      if (error) throw error;
      type Fila = { id: number; nombre: string; orden: number; deportes: { clave: string } | { clave: string }[] | null };
      return ((data ?? []) as Fila[]).map((l) => {
        const d = Array.isArray(l.deportes) ? l.deportes[0] : l.deportes;
        return { id: l.id, nombre: l.nombre, orden: l.orden, deporte: d?.clave ?? "" };
      });
    },
  });
}

export function useAgregarLiga(usuarioId: string | undefined) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: async (ligaId: number) => {
      const { error } = await supabase.from("ligas_usuario").insert({ usuario_id: usuarioId, liga_id: ligaId });
      if (error && error.code !== "23505") throw error;
    },
    onSuccess: () => consultas.invalidateQueries({ queryKey: ["home"] }),
  });
}
