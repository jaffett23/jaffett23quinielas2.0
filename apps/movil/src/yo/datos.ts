/** Lo que lee y escribe la pestaña Yo (migración 021). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { JornadaDuelo } from "@jaffett23/reglas";
import { supabase } from "@/datos";

export type Aviso = "cierre" | "resultado" | "retos" | "grupos";
export const AVISOS: Aviso[] = ["cierre", "resultado", "retos", "grupos"];
export type MiLiga = { clave: string; nombre: string; juego: boolean; por_defecto: boolean; puntos: number | null; puesto: number | null; jugadores: number | null; exactos: number | null; grupos: number };
export type Movimiento = { monto: number; motivo: string; fecha: string; reto: string | null; articulo: string | null };
export type Yo = {
  usuario: string; pais: string | null; pais_codigo: string | null; semilla: number | null; desde: string;
  chispas: number; movimientos: Movimiento[]; ligas: MiLiga[]; duelo: JornadaDuelo[]; reconocimientos: number;
  ajustes: { idioma: "es" | "en"; zona: string; avisos: Record<Aviso, boolean>; es_admin: boolean } | null;
};

const LLAVE = ["yo"];

export function useYo() {
  return useQuery({
    queryKey: LLAVE,
    queryFn: async (): Promise<Yo | null> => {
      const { data, error } = await supabase.rpc("yo_abierto");
      if (error) throw error;
      return (data as Yo | null) ?? null;
    },
  });
}

/** Cada cambio se ve al instante y se deshace si Postgres dice que no. */
function useCambio<V>(hacer: (v: V) => Promise<void>, pintar: (antes: Yo, v: V) => Yo, refresca: string[][] = []) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: hacer,
    onMutate: async (v: V) => {
      await consultas.cancelQueries({ queryKey: LLAVE });
      const antes = consultas.getQueryData<Yo | null>(LLAVE);
      if (antes) consultas.setQueryData<Yo | null>(LLAVE, pintar(antes, v));
      return { antes };
    },
    onError: (_e, _v, contexto) => { if (contexto?.antes !== undefined) consultas.setQueryData(LLAVE, contexto.antes); },
    onSettled: () => { void consultas.invalidateQueries({ queryKey: LLAVE }); for (const k of refresca) void consultas.invalidateQueries({ queryKey: k }); },
  });
}

export const usePonerLiga = () => useCambio(
  async (v: { liga: string; juego: boolean }) => { const { error } = await supabase.rpc("poner_liga", { p_liga: v.liga, p_juego: v.juego }); if (error) throw error; },
  (y, v) => ({ ...y, ligas: y.ligas.map((l) => (l.clave === v.liga ? { ...l, juego: v.juego } : l)) }),
  [["home"], ["vivo"], ["pronos"], ["noticias"]],
);

export const useCambiarAjustes = () => useCambio(
  async (v: { idioma?: "es" | "en"; zona?: string; avisos?: Partial<Record<Aviso, boolean>> }) => {
    const { error } = await supabase.rpc("cambiar_ajustes", { p_idioma: v.idioma ?? null, p_zona: v.zona ?? null, p_avisos: v.avisos ?? null });
    if (error) throw error;
  },
  (y, v) => (y.ajustes ? { ...y, ajustes: { ...y.ajustes, idioma: v.idioma ?? y.ajustes.idioma, zona: v.zona ?? y.ajustes.zona, avisos: { ...y.ajustes.avisos, ...v.avisos } } } : y),
);

export const zonaDelAparato = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
