/** Lo que leen y escriben los grupos (migración 017). Todo pasa por funciones de la base. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Platform, Share } from "react-native";
import { supabase } from "@/datos";
import type { JornadaCorta } from "@/liga/datos";
import type { FilaEnPie } from "@/uep/datos";

export type Juego = "quiniela" | "ultimo_en_pie";
/** Cómo juega un grupo de Último en pie (057): la elección del país o una propia; Difícil solo con propia. */
export type EleccionUep = "general" | "propia";
export type DificultadUep = "normal" | "dificil";
/** `uep_vidas` (060): con cuántas vidas arranca el grupo, de 1 a 5; null en la quiniela. */
type ReglasUep = { uep_eleccion: EleccionUep; uep_dificultad: DificultadUep; en_espera: boolean; temporada: string | null; uep_vidas: number | null };
export type MiGrupo = {
  id: string; nombre: string; liga_clave: string; liga: string; deporte: string; modalidad: Juego; publico: boolean; favorito: boolean; soy_admin: boolean;
  miembros: number; puesto: number | null; puntos: number | null; vidas: number | null; oficial: boolean; lider: string | null; pendientes: number;
  imagen: string | null; portada: string | null;
} & ReglasUep;
export type GrupoPublico = { id: string; nombre: string; liga: string; liga_clave: string; modalidad: Juego; miembros: number; imagen: string | null; portada: string | null } & ReglasUep;
export type VistaGrupo = { id: string; nombre: string; liga: string; liga_clave: string; modalidad: Juego; miembros: number; imagen: string | null; portada: string | null; admin: string; ya_soy: boolean; vetado: boolean; juego_la_liga: boolean };
/** `protegido` e `inactivo` solo llegan a quien administra: son los candados para sacar a alguien. */
export type Miembro = { usuario: string; es_ia: boolean; semilla: number | null; es_admin: boolean; soy_yo: boolean; protegido: boolean | null; inactivo: boolean | null };
export type Motivo = "sin_invitacion" | "cuenta_falsa" | "conducta" | "inactivo";
export const MOTIVOS: Motivo[] = ["sin_invitacion", "cuenta_falsa", "conducta", "inactivo"];
export type Movimiento = { usuario: string; por: string | null; motivo: Motivo; fecha: string; vetado: boolean };
/** Un cambio de reglas del grupo (060): hoy solo las vidas, a la vista de todos. */
export type CambioGrupo = { cambio: "vidas"; por: string | null; antes: number; despues: number; fecha: string };
export type Expulsion = { id: number; grupo: string; por: string | null; motivo: Motivo; creado_en: string; reclamado: boolean; levantado: boolean };
export type Grupo = {
  id: string; nombre: string; liga: string; liga_clave: string; deporte: string; modalidad: Juego; publico: boolean; con_ia: boolean; imagen: string | null; portada: string | null;
  soy_miembro: boolean; soy_admin: boolean; favorito: boolean; codigo: string | null;
  arranca: { id: number; numero: number; nombre: string } | null; en_curso: number | null; jornadas: JornadaCorta[]; miembros: Miembro[]; movimientos: Movimiento[];
  uep_eleccion: EleccionUep; uep_dificultad: DificultadUep; en_espera: boolean;
  uep_vidas: number | null; vidas_editables: boolean | null; cambios?: CambioGrupo[];
  temporada: { id: number; nombre: string; inicia: string | null; edicion: number | null; ediciones: number } | null;
};
export type FilaTablaGrupo = { usuario: string; es_ia: boolean; semilla: number | null; soy_yo: boolean; total: number; exactos: number; por_jornada: Record<string, [number, number]> };
export type TablaGrupo = { jornadas: { id: number; numero: number; nombre: string; terminada: boolean }[]; filas: FilaTablaGrupo[] };
export type MarcadorMiembro = { usuario: string; es_ia: boolean; semilla: number | null; soy_yo: boolean; local: number; visitante: number; puntos: number | null };
export type PartidoGrupo = {
  partido_id: number; inicia_en: string; estatus: string; goles_local: number | null; goles_visitante: number | null; minuto: string | null; penales: "local" | "visitante" | null;
  local: string; local_color1: string | null; local_color2: string | null; local_patron: string | null;
  visitante: string; visitante_color1: string | null; visitante_color2: string | null; visitante_patron: string | null;
  empezo: boolean; llenaron: number; marcadores: MarcadorMiembro[] | null;
};
export type JornadaGrupo = { miembros: number; partidos: PartidoGrupo[] };
export type UepGrupo = { jornada_id: number; filas: FilaEnPie[]; eleccion?: EleccionUep; dificultad?: DificultadUep; en_espera?: boolean; oculta?: boolean; vidas_total?: number };
/** El pozo de una jornada (040). `estado` ya viene con «cerrado» si el primer partido empezó. */
export type EnPozoGrupo = { usuario: string; semilla: number | null; soy_yo: boolean; puntos: number };
export type Pozo = { id: number; cuota: number; estado: "abierto" | "cerrado" | "repartido" | "cancelado"; motivo: "admin" | "pocos" | "grupo" | null; soy_admin: boolean; estoy: boolean; dentro: EnPozoGrupo[]; premios: Record<string, number> };
export type GrupoPozo = { activo: boolean; empezo: boolean; cierra: string | null; soy_miembro: boolean; puedo_armar: boolean; saldo: number; pozo: Pozo | null };
export type LigaParaGrupo = { clave: string; nombre: string; modalidades: Juego[] };
export type Arranque = { id: number; numero: number; nombre: string; empieza: string };
/** Una edición que se ofrece al crear (057, `temporadas_para_grupo`): la en curso y la siguiente. */
export type TemporadaParaGrupo = {
  tipo: "en_curso" | "siguiente"; temporada_id: number; nombre: string; edicion: number; ediciones: number;
  primera: number | null; ultima: number | null; empieza: string | null; calendario: boolean; arranques: Arranque[];
};

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const useMisGrupos = () => useQuery({ queryKey: ["grupos", "mios"], refetchInterval: 60_000, queryFn: async () => (await rpc<MiGrupo[] | null>("mis_grupos")) ?? [] });
export const useGruposPublicos = (activa: boolean) => useQuery({ queryKey: ["grupos", "publicos"], enabled: activa, queryFn: async () => (await rpc<GrupoPublico[] | null>("grupos_publicos")) ?? [] });
export const useMisExpulsiones = () => useQuery({ queryKey: ["grupos", "expulsiones"], queryFn: async () => (await rpc<Expulsion[] | null>("mis_expulsiones")) ?? [] });
export const useGrupo = (id: string) => useQuery({ queryKey: ["grupo", id], queryFn: () => rpc<Grupo | null>("grupo_abierto", { p_grupo: id }) });
export const useGrupoTabla = (id: string, activa: boolean) => useQuery({ queryKey: ["grupo", id, "tabla"], enabled: activa, refetchInterval: 60_000, queryFn: () => rpc<TablaGrupo | null>("grupo_tabla", { p_grupo: id }) });
export const useGrupoJornada = (id: string, jornada: number | null, activa: boolean) =>
  useQuery({ queryKey: ["grupo", id, "jornada", jornada], enabled: activa && jornada != null, refetchInterval: 60_000, queryFn: () => rpc<JornadaGrupo | null>("grupo_jornada", { p_grupo: id, p_jornada: jornada }) });
export const useGrupoUep = (id: string, jornada: number | null, activa: boolean) =>
  useQuery({ queryKey: ["grupo", id, "uep", jornada], enabled: activa, refetchInterval: 60_000, queryFn: () => rpc<UepGrupo | null>("grupo_uep", { p_grupo: id, p_jornada: jornada }) });

export const useGrupoPozo = (id: string, jornada: number | null, activa: boolean) =>
  useQuery({ queryKey: ["grupo", id, "pozo", jornada], enabled: activa && jornada != null, refetchInterval: 60_000, queryFn: () => rpc<GrupoPozo | null>("grupo_pozo", { p_grupo: id, p_jornada: jornada }) });

export function useLigasParaGrupo() {
  return useQuery({
    queryKey: ["ligas", "para-grupo"], staleTime: Infinity,
    queryFn: async (): Promise<LigaParaGrupo[]> => {
      const { data, error } = await supabase.from("ligas").select("clave, nombre, modalidades, orden").eq("activa", true).order("orden");
      if (error) throw error;
      return (data ?? []) as LigaParaGrupo[];
    },
  });
}
export const useArranques = (liga: string | null, activa: boolean) =>
  useQuery({ queryKey: ["grupos", "arranques", liga], enabled: activa && !!liga, queryFn: async () => (await rpc<Arranque[] | null>("jornadas_para_arrancar", { p_liga: liga })) ?? [] });

export const useTemporadasParaGrupo = (liga: string | null, activa: boolean) =>
  useQuery({ queryKey: ["grupos", "temporadas", liga], enabled: activa && !!liga, queryFn: async () => (await rpc<TemporadaParaGrupo[] | null>("temporadas_para_grupo", { p_liga: liga })) ?? [] });

export const buscarPorCodigo = (codigo: string) => rpc<VistaGrupo | null>("grupo_por_codigo", { p_codigo: codigo });

/** Cada escritura refresca la pestaña, el grupo y Home (entrar a un grupo agrega su liga). */
function useEscritura<V, R>(hacer: (v: V) => Promise<R>) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: hacer,
    onSuccess: () => {
      void consultas.invalidateQueries({ queryKey: ["grupos"] });
      void consultas.invalidateQueries({ queryKey: ["grupo"] });
      void consultas.invalidateQueries({ queryKey: ["home"] });
      void consultas.invalidateQueries({ queryKey: ["yo"] }); // el saldo de Chispas, cuando se entra o se sale de un pozo
    },
  });
}
export type NuevoGrupo = {
  nombre: string; liga: string; juego: Juego; publico: boolean; arranca: number | null;
  /** Solo Último en pie: la edición siguiente (sin `arranca`), la elección y la dificultad. */
  temporada?: number | null; edicion?: number | null; eleccion?: EleccionUep; dificultad?: DificultadUep; vidas?: number;
};
export const useCrearGrupo = () => useEscritura((v: NuevoGrupo) =>
  rpc<{ id: string; codigo: string }>("crear_grupo", {
    p_nombre: v.nombre, p_liga: v.liga, p_modalidad: v.juego, p_publico: v.publico, p_arranca: v.arranca,
    p_temporada: v.temporada ?? null, p_edicion: v.edicion ?? null, p_eleccion: v.eleccion ?? "general", p_dificultad: v.dificultad ?? "normal", p_vidas: v.vidas ?? 5,
  }));
export const useUnirse = () => useEscritura((v: { codigo?: string; grupo?: string }) => rpc<string>("unirse_a_grupo", { p_codigo: v.codigo ?? null, p_grupo: v.grupo ?? null }));
export const useSalir = () => useEscritura((grupo: string) => rpc<null>("salir_de_grupo", { p_grupo: grupo }));
export const useEditarGrupo = () => useEscritura((v: { grupo: string; nombre?: string; publico?: boolean; conIa?: boolean; vidas?: number }) =>
  rpc<null>("editar_grupo", { p_grupo: v.grupo, p_nombre: v.nombre ?? null, p_publico: v.publico ?? null, p_con_ia: v.conIa ?? null, p_vidas: v.vidas ?? null }));
export const useFavorito = () => useEscritura((v: { grupo: string; favorito: boolean }) => rpc<null>("marcar_favorito", { p_grupo: v.grupo, p_favorito: v.favorito }));

export const useSacar = () => useEscritura((v: { grupo: string; usuario: string; motivo: Motivo }) => rpc<null>("sacar_de_grupo", { p_grupo: v.grupo, p_usuario: v.usuario, p_motivo: v.motivo }));
export const useReadmitir = () => useEscritura((v: { grupo: string; usuario: string }) => rpc<null>("readmitir_en_grupo", { p_grupo: v.grupo, p_usuario: v.usuario }));
export const useReclamar = () => useEscritura((v: { id: number; detalle: string }) => rpc<null>("reclamar_expulsion", { p_id: v.id, p_detalle: v.detalle || null }));
export const useDescartar = () => useEscritura((id: number) => rpc<null>("descartar_expulsion", { p_id: id }));

export const useCrearPozo = () => useEscritura((v: { grupo: string; jornada: number; cuota: number }) => rpc<number>("crear_pozo", { p_grupo: v.grupo, p_jornada: v.jornada, p_cuota: v.cuota }));
export const useEntrarPozo = () => useEscritura((pozo: number) => rpc<null>("entrar_al_pozo", { p_pozo: pozo }));
export const useSalirPozo = () => useEscritura((pozo: number) => rpc<null>("salir_del_pozo", { p_pozo: pozo }));
export const useCancelarPozo = () => useEscritura((pozo: number) => rpc<null>("cancelar_pozo", { p_pozo: pozo }));

/** Pasar el código: la hoja de compartir del teléfono; en la web, al portapapeles. true si se copió. */
export async function compartir(texto: string): Promise<boolean> {
  if (Platform.OS === "web") {
    try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
  }
  try { await Share.share({ message: texto }); } catch { /* cerró la hoja */ }
  return false;
}

/** El color de la sigla de un grupo sale de su nombre: siempre el mismo. */
const TONOS = ["#EF3093", "#1F86EA", "#18A058", "#E5484D", "#8E7CFF", "#E8A100", "#0C0B12", "#3ED6A6"];
export function siglaDe(nombre: string): { letras: string; tono: string } {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  const letras = ((palabras[0]?.[0] ?? "") + (palabras.length > 1 ? palabras[palabras.length - 1]![0] : palabras[0]?.[1] ?? "")).toUpperCase();
  let h = 0; for (const c of nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { letras, tono: TONOS[h % TONOS.length]! };
}
