/**
 * Lo que lee el simulador de la Champions (077, paso 5 del 18 de diciembre de 2026): la
 * simulación del servidor y tus marcadores de la quiniela en las jornadas que faltan, para
 * llenar el escenario (D4 de la NFL, igual aquí). El escenario no se guarda en la base: vive
 * en la pantalla y en el enlace `?e=`.
 */
import { useQueries, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { DatosSimFutbol, PendienteSimFutbol, QuinielaFutbol } from "@jaffett23/reglas";
import { supabase } from "@/datos";
import { useLiga, type Partido } from "@/liga/datos";

export type LigaFutbolSim = "champions" | "liga-mx";
export type EquipoFutbol = { id: string; abrev: string; nombre: string; corto: string; c1: string | null; c2: string | null; patron: string | null };
export type SimuladorFutbol = { liga: LigaFutbolSim; temporada: string; actualizado_en: string; equipos: EquipoFutbol[]; simulacion: DatosSimFutbol };

export function useSimuladorFutbol(liga: LigaFutbolSim) {
  return useQuery({
    queryKey: ["simulador", liga],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<SimuladorFutbol | null> => {
      const { data, error } = await supabase.rpc("simulador_futbol", { p_liga: liga });
      if (error) throw error;
      const d = data as SimuladorFutbol | null;
      return d?.simulacion?.pendientes ? d : null;
    },
  });
}

/** Tus marcadores de los partidos que faltan, con la misma llave de caché que la pantalla de la liga. */
export function useQuinielaFutbol(liga: LigaFutbolSim, pendientes: PendienteSimFutbol[] | undefined, activa: boolean): QuinielaFutbol {
  const datosLiga = useLiga(liga);
  const numeros = useMemo(() => [...new Set((pendientes ?? []).map((p) => p.jornada))], [pendientes]);
  const ids = useMemo(() => (datosLiga.data?.jornadas ?? []).filter((j) => numeros.includes(j.numero)).map((j) => j.id), [datosLiga.data, numeros]);
  const jornadas = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["jornada", id], enabled: activa, staleTime: 60_000,
      queryFn: async (): Promise<Partido[]> => {
        const { data, error } = await supabase.rpc("jornada_partidos", { p_jornada: id });
        if (error) throw error;
        return (data ?? []) as Partido[];
      },
    })),
  });
  const firma = jornadas.map((j) => j.dataUpdatedAt).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const q: Record<number, readonly [number, number]> = {};
    for (const j of jornadas) for (const p of j.data ?? []) if (p.mi_local != null && p.mi_visitante != null) q[p.partido_id] = [p.mi_local, p.mi_visitante];
    return q;
  }, [firma]);
}
