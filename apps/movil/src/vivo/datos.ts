/** Lo que lee la pestaña En vivo (migración 019): una llamada para los partidos y otra para las noticias. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/datos";
import type { Detalle, Partido } from "@/liga/datos";

export type PartidoVivo = Partido & {
  liga_clave: string; liga: string; deporte: string; marcador_max: number;
  uep: "local" | "visitante" | null;
  detalle: Pick<Detalle, "eventos" | "estadisticas" | "anotaciones" | "datos" | "prediccion"> | null;
};
export type Cerca = { usuario: string; es_ia: boolean; semilla: number | null; soy_yo: boolean; puesto: number; total: number; vivo: number };
export type GrupoVivo = { id: string; nombre: string; liga_clave: string; miembros: number; puesto: number; antes: number; total: number; vivo: number; cerca: Cerca[] };
export type EnVivo = { ahora: string; partidos: PartidoVivo[]; grupos: GrupoVivo[] };
export type Noticia = { id: number; liga_clave: string; liga: string; titular: string; fuente: string; url: string; imagen_url: string | null; credito: string | null; publicada_en: string };

const LLAVE = ["vivo"];

/** Con algo en juego se pregunta cada 30 segundos; sin nada, cada dos minutos. */
export function useEnVivo() {
  return useQuery({
    queryKey: LLAVE,
    refetchInterval: (q) => ((q.state.data as EnVivo | undefined)?.partidos.some((p) => p.estatus === "en_curso") ? 30_000 : 120_000),
    queryFn: async (): Promise<EnVivo> => {
      const { data, error } = await supabase.rpc("en_vivo");
      if (error) throw error;
      return (data as EnVivo | null) ?? { ahora: new Date().toISOString(), partidos: [], grupos: [] };
    },
  });
}

export function useNoticias(liga: string | null, activa: boolean) {
  return useQuery({
    queryKey: ["noticias", liga],
    enabled: activa,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Noticia[]> => {
      const { data, error } = await supabase.rpc("noticias_mias", { p_liga: liga, p_limite: 80 });
      if (error) throw error;
      return (data ?? []) as Noticia[];
    },
  });
}

/** Guardar un marcador desde En vivo: se ve al instante y se deshace si Postgres dice que no. */
export function useGuardarVivo() {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: async (v: { partido: number; local: number; visitante: number }) => {
      const { error } = await supabase.rpc("guardar_prediccion", { p_partido: v.partido, p_local: v.local, p_visitante: v.visitante });
      if (error) throw error;
    },
    onMutate: async (v) => {
      await consultas.cancelQueries({ queryKey: LLAVE });
      const antes = consultas.getQueryData<EnVivo>(LLAVE);
      consultas.setQueryData<EnVivo>(LLAVE, (d) => d && { ...d, partidos: d.partidos.map((p) => (p.partido_id === v.partido ? { ...p, mi_local: v.local, mi_visitante: v.visitante } : p)) });
      return { antes };
    },
    onError: (_e, _v, contexto) => { if (contexto?.antes) consultas.setQueryData(LLAVE, contexto.antes); },
    onSettled: () => { void consultas.invalidateQueries({ queryKey: ["home"] }); void consultas.invalidateQueries({ queryKey: ["jornada"] }); },
  });
}

/** «hace 3 h», «hace 2 d»: la edad de una noticia. */
export function hace(iso: string, ahora: number, r: { min: string; h: string; d: string; ahora: string }): string {
  const m = Math.max(0, Math.floor((ahora - new Date(iso).getTime()) / 60_000));
  if (m < 2) return r.ahora;
  if (m < 60) return `${m} ${r.min}`;
  if (m < 60 * 24) return `${Math.floor(m / 60)} ${r.h}`;
  return `${Math.floor(m / 1440)} ${r.d}`;
}
