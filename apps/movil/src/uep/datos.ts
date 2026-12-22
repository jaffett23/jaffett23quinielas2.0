/** Lo que lee y escribe Último en pie por dentro (migración 014). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/datos";

export type EquipoUep = { id: number; abrev: string; nombre: string; c1: string | null; c2: string | null; patron: string | null; puesto: number | null; g: number; e: number; p: number; forma: string };
export type PartidoUep = { partido_id: number; inicia_en: string; estatus: string; goles_local: number | null; goles_visitante: number | null; minuto: string | null; local: EquipoUep; visitante: EquipoUep };
export type PasoHistorial = {
  jornada: number; jornada_nombre: string; equipo: EquipoUep; rival: string; local: boolean; mios: number | null; suyos: number | null;
  estatus: string; minuto: string | null; inicia_en: string; resultado: "gano" | "fallo" | null; anulada: boolean;
};
export type Uep = {
  liga_id: number; clave: string; nombre: string; deporte: string; temporada_id: number;
  jornada: { id: number; numero: number; nombre: string } | null; cierra_en: string | null;
  /** La edición en juego: en las ligas largas hay dos por temporada, una por vuelta. */
  edicion: { numero: number; de: number; primera: string | null; ultima: string | null; siguiente: string | null };
  /** `oficial` falso: juegas como espectador, sin puesto ni podio, hasta la siguiente edición. */
  yo: { vidas: number; compradas: number; ciclo: number; diferencia: number; fuera: boolean; oficial: boolean; puesto: number | null; en_pie: number; jugadores: number };
  eleccion: { partido_id: number; equipo_id: number } | null;
  usados: { equipo_id: number; jornada: number; nombre: string }[];
  partidos: PartidoUep[];
  historial: PasoHistorial[];
};
export type FilaEnPie = {
  puesto: number; usuario: string; es_ia: boolean; semilla: number | null; vidas: number; compradas: number; soy_yo: boolean; oficial: boolean; jugadores: number;
  eligio: boolean; juega_en: string | null; equipo: string | null; equipo_c1: string | null; equipo_c2: string | null; equipo_patron: string | null;
  estatus: string | null; mios: number | null; suyos: number | null; minuto: string | null;
  /** La jornada en que empezó a jugar (088). Se enseña solo en los espectadores. */
  desde?: string | null;
};

const enJuego = (d: Uep | null | undefined) => !!d?.partidos.some((p) => p.estatus === "en_curso");

export function useUep(clave: string) {
  return useQuery({
    queryKey: ["uep", clave],
    refetchInterval: (q) => (enJuego(q.state.data as Uep | null | undefined) ? 30_000 : 60_000),
    queryFn: async (): Promise<Uep | null> => {
      const { data, error } = await supabase.rpc("uep_liga", { p_liga: clave });
      if (error) throw error;
      return (data as Uep | null) ?? null;
    },
  });
}

export function useEnPie(clave: string, activa: boolean) {
  return useQuery({
    queryKey: ["uep", clave, "tabla"],
    enabled: activa,
    refetchInterval: 60_000,
    queryFn: async (): Promise<FilaEnPie[]> => {
      const { data, error } = await supabase.rpc("uep_tabla", { p_liga: clave });
      if (error) throw error;
      return (data ?? []) as FilaEnPie[];
    },
  });
}

/** Elegir equipo. La pantalla lo marca al instante y lo deshace si Postgres dice que no. */
export function useElegir(clave: string) {
  const consultas = useQueryClient();
  const llave = ["uep", clave];
  return useMutation({
    mutationFn: async (v: { partido: number; equipo: number }) => {
      const { error } = await supabase.rpc("elegir_ultimo_en_pie", { p_partido: v.partido, p_equipo: v.equipo });
      if (error) throw error;
    },
    onMutate: async (v) => {
      await consultas.cancelQueries({ queryKey: llave, exact: true });
      const antes = consultas.getQueryData<Uep | null>(llave);
      consultas.setQueryData<Uep | null>(llave, (d) => (d ? { ...d, eleccion: { partido_id: v.partido, equipo_id: v.equipo } } : d));
      return { antes };
    },
    onError: (_e, _v, contexto) => { if (contexto) consultas.setQueryData(llave, contexto.antes); },
    onSettled: () => {
      void consultas.invalidateQueries({ queryKey: llave });
      void consultas.invalidateQueries({ queryKey: ["home"] });
      void consultas.invalidateQueries({ queryKey: ["reto-uep"] });
    },
  });
}

/**
 * «De visita», el reto de Último en pie (048, `reto_uep`): elige a un visitante y sobrevive.
 * Lo leen la pestaña de Pronos (con su jornada) y Último en pie (con la suya). null cuando no
 * aplica, y también si la base todavía no tiene la función: la app no se cae por eso.
 */
export type RetoUep = {
  tipo: "de_visita"; monedas: number; estado: "abierto" | "logrado" | "perdido";
  liga: string; liga_nombre: string; jornada: { id: number; numero: number; nombre: string };
  eleccion: {
    equipo_id: number; partido_id: number; nombre: string; abrev: string; c1: string | null; c2: string | null; patron: string | null;
    de_visita: boolean; estatus: string; minuto: string | null; inicia_en: string; mios: number | null; suyos: number | null;
  } | null;
};

export function useRetoUep(liga: string | null | undefined, jornada: number | null | undefined) {
  return useQuery({
    queryKey: ["reto-uep", liga, jornada ?? null],
    enabled: !!liga,
    retry: false,
    refetchInterval: (q) => ((q.state.data as RetoUep | null | undefined)?.eleccion?.estatus === "en_curso" ? 30_000 : 60_000),
    queryFn: async (): Promise<RetoUep | null> => {
      const { data, error } = await supabase.rpc("reto_uep", { p_liga: liga, p_jornada: jornada ?? null });
      if (error) return null;
      return (data as RetoUep | null) ?? null;
    },
  });
}
