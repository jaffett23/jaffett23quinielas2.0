/** La bandeja de avisos y la oferta del permiso (migración 030). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/datos";

export type Aviso = { id: number; familia: string; titulo: string; cuerpo: string; destino: string | null; fecha: string; sono: boolean; estado: string; leido: boolean };

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const useMisAvisos = (activa: boolean) => useQuery({ queryKey: ["avisos", "bandeja"], enabled: activa, queryFn: async () => (await rpc<Aviso[] | null>("mis_avisos")) ?? [] });
export function useLeerAvisos() {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[] | null) => rpc<null>("leer_avisos", { p_ids: ids }),
    onSuccess: () => { void consultas.invalidateQueries({ queryKey: ["avisos"] }); void consultas.invalidateQueries({ queryKey: ["amigos", "pendientes"] }); },
  });
}
export const pushOfrecer = () => rpc<boolean>("push_ofrecer");
export const pushPosponer = () => rpc<null>("push_posponer");
