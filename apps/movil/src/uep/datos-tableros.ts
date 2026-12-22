/**
 * Los tableros de Último en pie (057, artefacto 55): tu país, que arrastra a tus grupos
 * generales, y uno por cada grupo con elección propia. Cada tablero propio tiene su elección,
 * sus vidas y, en Normal, sus usados; en Difícil solo viaja el vetado (Memoria: la base no
 * manda los usados, así que la pantalla no puede dar pistas aunque quisiera).
 */
import { queryOptions, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/datos";
import { type DificultadUep, type MiGrupo, useMisGrupos } from "@/grupos/datos";

export type Tablero = {
  eleccion: "propia" | "general"; dificultad: DificultadUep;
  estado: "en_espera" | "fuera" | "terminado" | "jugando";
  temporada: { id: number; nombre: string; inicia: string | null } | null;
  jornada_id: number | null; vidas: number | null; vidas_total?: number; diferencia: number | null; oficial: boolean;
  elegido: { partido_id: number; equipo_id: number; repetida: boolean } | null;
  /** Solo en Normal: los equipos del ciclo, con su jornada. */
  usados: { equipo_id: number; jornada: number }[] | null;
  /** Solo en Difícil: el favorito vetado de esta jornada, si hay castigo. */
  vetado: number | null;
  castigo: { repitio: number; jornada: number; vetado: number } | null;
};
export type TableroGrupo = { grupo: MiGrupo; tablero: Tablero | null; cargando: boolean };

const consultaTablero = (clave: string, grupo: string) => queryOptions({
  queryKey: ["uep", clave, "tablero", grupo],
  refetchInterval: 60_000,
  queryFn: async (): Promise<Tablero | null> => {
    const { data, error } = await supabase.rpc("uep_grupo_tablero", { p_grupo: grupo });
    if (error) throw error;
    return (data as Tablero | null) ?? null;
  },
});
/** El tablero de un solo grupo, para elegir dentro de él (grupos/ParrillaUep.tsx). */
export const useTablero = (clave: string, grupo: string) => useQuery(consultaTablero(clave, grupo));

/** Los grupos de esta liga: los propios con su tablero y los generales, para el «vale también para». */
export function useTableros(clave: string) {
  const mios = useMisGrupos();
  const deLaLiga = (mios.data ?? []).filter((g) => g.liga_clave === clave && g.modalidad === "ultimo_en_pie");
  const propios = deLaLiga.filter((g) => g.uep_eleccion === "propia" && !g.en_espera);
  const generales = deLaLiga.filter((g) => g.uep_eleccion === "general" && !g.en_espera);
  const consultas = useQueries({
    queries: propios.map((g) => consultaTablero(clave, g.id)),
  });
  const tableros: TableroGrupo[] = propios.map((g, i) => ({ grupo: g, tablero: consultas[i]?.data ?? null, cargando: !!consultas[i]?.isPending }));
  return { tableros, generales, recargar: () => Promise.all(consultas.map((c) => c.refetch())) };
}

/** Elegir en un tablero propio. La base valida todo (cierre, vetado, repetido en Normal, vidas). */
export function useElegirEnGrupo(clave: string) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: async (v: { grupo: string; partido: number; equipo: number }) => {
      const { error } = await supabase.rpc("elegir_uep_grupo", { p_grupo: v.grupo, p_partido: v.partido, p_equipo: v.equipo });
      if (error) throw error;
    },
    onMutate: async (v) => {
      const llave = ["uep", clave, "tablero", v.grupo];
      await consultas.cancelQueries({ queryKey: llave, exact: true });
      const antes = consultas.getQueryData<Tablero | null>(llave);
      consultas.setQueryData<Tablero | null>(llave, (d) => (d ? { ...d, elegido: { partido_id: v.partido, equipo_id: v.equipo, repetida: false } } : d));
      return { antes, llave };
    },
    onError: (_e, _v, c) => { if (c) consultas.setQueryData(c.llave, c.antes); },
    onSettled: (_r, _e, v) => {
      void consultas.invalidateQueries({ queryKey: ["uep", clave, "tablero", v.grupo] });
      void consultas.invalidateQueries({ queryKey: ["grupos"] });
      void consultas.invalidateQueries({ queryKey: ["grupo", v.grupo] });
    },
  });
}
