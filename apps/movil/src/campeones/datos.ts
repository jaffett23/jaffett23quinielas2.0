/**
 * Campeones de temporada (063 y 065, decisiones.md §10). La base corona y guarda; la app
 * solo pregunta:
 *   mi_ceremonia      → la ceremonia que me toca ver (Telón y luego «Tu temporada»), o null.
 *   ceremonia_vista   → lo que ya vi o me salté (D1: si me la salto, sale una vez más y ya).
 *   campeones_liga    → los títulos de la última temporada coronada de una liga: el sello.
 *   salon_de_la_fama  → una tarjeta por temporada coronada, con el podio de mi país y mi lugar.
 *   vitrina           → los títulos de una persona, para su perfil.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, createElement, type ReactNode, useCallback, useContext, useMemo } from "react";
import { supabase } from "@/datos";

export type LugarPodio = { lugar: number; usuario: string; es_ia: boolean; semilla: number | null; titulo: boolean; puntos: number; exactos?: number };
export type CampeonGrupo = { grupo_id?: string; grupo: string; campeon: string; puntos: number };

export type Ceremonia = {
  temporada_id: number; temporada: string; liga: string; liga_nombre: string;
  paso: "telon" | "temporada";
  podio: LugarPodio[];
  soy_campeon: boolean;
  mio: {
    puntos: number | null; exactos: number | null; resultados: number | null;
    puesto: number | null; de: number | null;
    mejor_jornada: { nombre: string; puntos: number } | null;
    duelo: { gane: number; perdi: number; mios: number | null; suyos: number | null } | null;
  };
  grupos: CampeonGrupo[];
};

export type TemporadaSalon = {
  temporada_id: number; temporada: string; coronada_en: string;
  podio: LugarPodio[];
  mio: { puntos: number; puesto: number } | null;
  grupos: CampeonGrupo[];
};

export type Titulo = {
  juego: "quiniela" | "ultimo_en_pie" | "fantasy"; ambito: "pais" | "grupo"; pais: string | null;
  liga: string; liga_nombre: string; temporada: string; puntos: number | null; grupo: string | null;
};

type TituloLiga = { usuario_id: string; usuario: string; ambito: "pais" | "grupo"; pais: string | null; grupo_id: string | null; temporada: string };

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const useMiCeremonia = () =>
  useQuery({ queryKey: ["campeones", "ceremonia"], staleTime: 10 * 60_000, queryFn: () => rpc<Ceremonia | null>("mi_ceremonia") });

/** Marca lo visto. No invalida la consulta: la ceremonia abierta se queda hasta que se cierra. */
export function useCeremoniaVista() {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: (v: { temporada: number; que: "telon" | "temporada" | "salto" }) => rpc<null>("ceremonia_vista", { p_temporada: v.temporada, p_que: v.que }),
    onSuccess: (_d, v) => { if (v.que !== "telon") consultas.setQueryData(["campeones", "ceremonia"], null); },
  });
}

export const useSalon = (liga: string, activa = true) =>
  useQuery({ queryKey: ["campeones", "salon", liga], enabled: activa, staleTime: 30 * 60_000, queryFn: async () => (await rpc<TemporadaSalon[] | null>("salon_de_la_fama", { p_liga: liga })) ?? [] });

export const useVitrina = (usuario: string | null) =>
  useQuery({ queryKey: ["campeones", "vitrina", usuario?.toLowerCase()], enabled: !!usuario, staleTime: 30 * 60_000, queryFn: async () => (await rpc<Titulo[] | null>("vitrina", { p_usuario: usuario })) ?? [] });

const useTitulosLiga = (liga: string | null) =>
  useQuery({ queryKey: ["campeones", "liga", liga], enabled: !!liga, staleTime: 30 * 60_000, queryFn: async () => (await rpc<TituloLiga[] | null>("campeones_liga", { p_liga: liga })) ?? [] });

// ── El sello (D2 · A) ───────────────────────────────────────────────────────
// La pantalla dice en qué liga (y grupo) se está; cualquier fila de tabla pregunta si su
// persona es campeona. En una liga: quien tenga el título de su país. En un grupo: además,
// quien ganó ese grupo.
const SelloCtx = createContext<(usuario: string) => boolean>(() => false);

export function ConSello({ liga, grupo, children }: { liga: string | null; grupo?: string | null; children: ReactNode }) {
  const titulos = useTitulosLiga(liga).data;
  const campeones = useMemo(() => new Set((titulos ?? [])
    .filter((c) => c.ambito === "pais" || (grupo != null && c.grupo_id === grupo))
    .map((c) => c.usuario.toLowerCase())), [titulos, grupo]);
  const es = useCallback((usuario: string) => campeones.has(usuario.toLowerCase()), [campeones]);
  return createElement(SelloCtx.Provider, { value: es }, children);
}

export const useEsCampeon = () => useContext(SelloCtx);
