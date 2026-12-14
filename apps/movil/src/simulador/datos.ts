/**
 * Lo que lee el simulador de postemporada (072): la simulación del servidor y,
 * para rellenar con tu quiniela (D4), tus marcadores de las semanas que faltan.
 * El escenario no se guarda en la base (D6): vive aquí y en el enlace. Tu equipo
 * se recuerda en el teléfono.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import type { DatosSimulador, EquipoSimulador, PendienteSimulador, QuinielaSimulador } from "@jaffett23/reglas";
import { supabase } from "@/datos";
import { useLiga, type Partido } from "@/liga/datos";
import { useEquipos } from "@/vivo/datos";

export type Simulador = { temporada: string; actualizado_en: string; equipos: EquipoSimulador[]; simulacion: DatosSimulador };

export function useSimulador() {
  return useQuery({
    queryKey: ["simulador", "nfl"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Simulador | null> => {
      const { data, error } = await supabase.rpc("simulador_nfl");
      if (error) throw error;
      return (data as Simulador | null) ?? null;
    },
  });
}

/** Tus marcadores de los partidos pendientes: los de las jornadas que faltan, con la misma llave que la liga. */
export function useQuinielaSimulador(pendientes: PendienteSimulador[] | undefined, activa: boolean): QuinielaSimulador {
  const liga = useLiga("nfl");
  const numeros = useMemo(() => [...new Set((pendientes ?? []).map((p) => p.jornada))], [pendientes]);
  const ids = useMemo(() => (liga.data?.jornadas ?? []).filter((j) => numeros.includes(j.numero)).map((j) => j.id), [liga.data, numeros]);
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

const LLAVE_EQUIPO = "simulador:nfl:equipo";

/** Tu equipo: el que tocaste en la tabla o, si no, tu primer favorito de la NFL. */
export function useTuEquipo(equipos: EquipoSimulador[] | undefined): [string | null, (id: string) => void] {
  const [guardado, setGuardado] = useState<string | null | undefined>(undefined);
  const favoritos = useEquipos();
  useEffect(() => { AsyncStorage.getItem(LLAVE_EQUIPO).then((v) => setGuardado(v ?? null)).catch(() => setGuardado(null)); }, []);
  const ids = new Set((equipos ?? []).map((e) => e.id));
  const favorito = favoritos.data?.equipos.find((e) => e.favorito && e.liga_clave === "nfl" && ids.has(String(e.id)));
  const actual = guardado && ids.has(guardado) ? guardado : favorito ? String(favorito.id) : null;
  const fijar = (id: string) => { setGuardado(id); AsyncStorage.setItem(LLAVE_EQUIPO, id).catch(() => {}); };
  return [actual, fijar];
}
