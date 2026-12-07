/** Lo que lee la pestaña Pronos (migración 020): una llamada por liga y jornada. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { JornadaDuelo } from "@jaffett23/reglas";
import { supabase } from "@/datos";
import type { JornadaCorta, Partido } from "@/liga/datos";

export type DePronos = { local: number; visitante: number; puntos: number | null; razon: string | null };
export type PartidoPronos = Partido & { pronos: DePronos | null; pronos_lleno: boolean };
export type TipoReto = "ganale" | "el_que_fallo" | "cinco_resultados" | "todo_a_tiempo" | "de_visita";
export type Reto = { tipo: TipoReto; monedas: number; estado: "abierto" | "logrado" | "perdido"; avance: number | null; meta: number | null };
export type Pronos = {
  ligas: { clave: string; nombre: string }[];
  liga: { clave: string; nombre: string; deporte: string; marcador_max: number };
  pronos: { usuario: string; juega: boolean } | null;
  temporada: { mios: number; suyos: number; jornadas: JornadaDuelo[] };
  jornadas: JornadaCorta[];
  jornada: { id: number; numero: number; nombre: string; cerrada: boolean; empezo: boolean } | null;
  partidos: PartidoPronos[];
  retos: Reto[];
  resumen: { titulo: string; cuerpo: string; publicado_en: string } | null;
};

const llave = (liga: string | null, jornada: number | null) => ["pronos", liga, jornada];

export function usePronos(liga: string | null, jornada: number | null) {
  return useQuery({
    queryKey: llave(liga, jornada),
    refetchInterval: 60_000,
    placeholderData: (antes) => antes,
    queryFn: async (): Promise<Pronos | null> => {
      const { data, error } = await supabase.rpc("pronos_abierto", { p_liga: liga, p_jornada: jornada });
      if (error) throw error;
      return (data as Pronos | null) ?? null;
    },
  });
}

/** Guardar mi marcador desde la pestaña: se ve al instante y se deshace si Postgres dice que no. */
export function useGuardarPronos(liga: string | null, jornada: number | null) {
  const consultas = useQueryClient();
  const k = llave(liga, jornada);
  return useMutation({
    mutationFn: async (v: { partido: number; local: number; visitante: number }) => {
      const { error } = await supabase.rpc("guardar_prediccion", { p_partido: v.partido, p_local: v.local, p_visitante: v.visitante });
      if (error) throw error;
    },
    onMutate: async (v) => {
      await consultas.cancelQueries({ queryKey: k });
      const antes = consultas.getQueryData<Pronos | null>(k);
      consultas.setQueryData<Pronos | null>(k, (d) => d && { ...d, partidos: d.partidos.map((p) => (p.partido_id === v.partido ? { ...p, mi_local: v.local, mi_visitante: v.visitante } : p)) });
      return { antes };
    },
    onError: (_e, _v, contexto) => { if (contexto?.antes !== undefined) consultas.setQueryData(k, contexto.antes); },
    onSettled: () => { void consultas.invalidateQueries({ queryKey: ["home"] }); void consultas.invalidateQueries({ queryKey: ["jornada"] }); void consultas.invalidateQueries({ queryKey: ["pronos"] }); },
  });
}
