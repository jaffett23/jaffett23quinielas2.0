/**
 * La ficha de una persona, reportar y bloquear (migración 028).
 * Los candados son de Postgres: aquí solo se pregunta y se traduce el error.
 * La lista de bloqueados se pide una vez y la usan todas las listas para tapar
 * a quien bloqueaste.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { supabase } from "@/datos";
import { t } from "@/textos";

export type FichaPersona = {
  usuario: string; es_ia: boolean; soy_yo: boolean; semilla: number | null; puestos: string[]; bloqueado: boolean; reportado: boolean; amistad: "ninguna" | "amigos" | "enviada" | "recibida";
  liga: string | null; puesto: number | null; jugadores: number | null; puntos: number; exactos: number;
};
export type MotivoPersona = "nombre_ofensivo" | "conducta" | "cuenta_falsa" | "trampa" | "otro";
export type MotivoGrupo = "nombre_ofensivo" | "imagen" | "otro";
export const MOTIVOS_PERSONA: MotivoPersona[] = ["nombre_ofensivo", "conducta", "cuenta_falsa", "trampa", "otro"];
export const MOTIVOS_GRUPO: MotivoGrupo[] = ["nombre_ofensivo", "imagen", "otro"];
export type Bloqueado = { usuario: string; desde: string };
export type MiReporte = { id: number; tipo: "persona" | "grupo"; objetivo: string | null; motivo: MotivoPersona; fecha: string; atendido: boolean };
/** «Otro» se explica: cinco letras como mínimo, igual que en la base. */
export const DETALLE_MIN = 5;

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const useFicha = (usuario: string | null, liga: string | null) =>
  useQuery({ queryKey: ["persona", usuario?.toLowerCase(), liga], enabled: !!usuario, queryFn: () => rpc<FichaPersona | null>("ficha_persona", { p_usuario: usuario, p_liga: liga }) });
export const useBloqueados = () => useQuery({ queryKey: ["persona", "bloqueados"], staleTime: 5 * 60_000, queryFn: async () => (await rpc<Bloqueado[] | null>("mis_bloqueados")) ?? [] });
export const useMisReportes = () => useQuery({ queryKey: ["persona", "reportes"], queryFn: async () => (await rpc<MiReporte[] | null>("mis_reportes")) ?? [] });

/** ¿A esta persona la bloqueé? Para tapar su nombre y su Blobatar en cualquier lista. */
export function useEsBloqueado(): (usuario: string) => boolean {
  const lista = useBloqueados().data;
  return useCallback((usuario: string) => !!lista?.some((b) => b.usuario.toLowerCase() === usuario.toLowerCase()), [lista]);
}
/** El nombre que se enseña: el suyo, o «Usuario bloqueado». */
export function useNombre(): (usuario: string) => string {
  const bloqueado = useEsBloqueado();
  return useCallback((usuario: string) => (bloqueado(usuario) ? t.persona.bloqueado : usuario), [bloqueado]);
}

function useEscritura<V>(hacer: (v: V) => Promise<unknown>) {
  const consultas = useQueryClient();
  return useMutation({ mutationFn: hacer, onSuccess: () => { void consultas.invalidateQueries({ queryKey: ["persona"] }); void consultas.invalidateQueries({ queryKey: ["grupos"] }); } });
}
export const useReportarPersona = () => useEscritura((v: { usuario: string; motivo: MotivoPersona; detalle: string; grupo: string | null }) =>
  rpc<null>("reportar_persona", { p_usuario: v.usuario, p_motivo: v.motivo, p_detalle: v.detalle || null, p_grupo: v.grupo }));
export const useReportarGrupo = () => useEscritura((v: { grupo: string; motivo: MotivoGrupo; detalle: string }) =>
  rpc<null>("reportar_grupo", { p_grupo: v.grupo, p_motivo: v.motivo, p_detalle: v.detalle || null }));
export const useBloquear = () => useEscritura((usuario: string) => rpc<null>("bloquear", { p_usuario: usuario }));
export const useDesbloquear = () => useEscritura((usuario: string) => rpc<null>("desbloquear", { p_usuario: usuario }));

/** Lo que contestó Postgres, en una frase. */
export function errorDeReporte(err: unknown): string {
  const m = String((err as { message?: string })?.message ?? "");
  if (m.includes("tope_diario")) return t.persona.errTope;
  if (m.includes("ya_reportado")) return t.persona.errYa;
  if (m.includes("falta_detalle")) return t.persona.errDetalle;
  return t.persona.errEnviar;
}
