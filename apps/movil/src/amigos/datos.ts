/**
 * Amigos (migración 029). Pedir, aceptar, quitar, el cara a cara y las invitaciones
 * a un grupo. Los topes y las reglas son de Postgres; aquí se pregunta y se traduce.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/datos";
import { t } from "@/textos";

export type Amigo = { usuario: string; semilla: number | null; desde: string; juega: boolean; puntos: number; exactos: number; ganadas: number; empatadas: number; perdidas: number };
export type Solicitud = { usuario: string; semilla: number | null; fecha: string };
export type Sugerencia = { usuario: string; semilla: number | null; grupo: string };
export type MisAmigos = {
  liga: string | null; liga_nombre: string | null; ligas: { clave: string; nombre: string }[]; mis_puntos: number;
  amigos: Amigo[]; recibidas: Solicitud[]; enviadas: Solicitud[]; sugerencias: Sugerencia[];
};
export type CaraACara = {
  usuario: string; liga: string | null; ganadas: number; empatadas: number; perdidas: number;
  jornadas: { nombre: string; mios: number; suyos: number }[];
  uep: { equipo: string; jornada: string; resultado: "gano" | "fallo" | null } | null;
};
export type Invitacion = { id: number; grupo_id: string; grupo: string; liga: string; modalidad: string; de: string; fecha: string; miembros: number; imagen: string | null; portada: string | null };
export type AmigoParaInvitar = { usuario: string; semilla: number | null; miembro: boolean; invitado: boolean; vetado: boolean };
export type Pendientes = { solicitudes: number; invitaciones: number; avisos: number };

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const useMisAmigos = (liga: string | null) => useQuery({ queryKey: ["amigos", "lista", liga], queryFn: () => rpc<MisAmigos>("mis_amigos", { p_liga: liga }) });
export const useCaraACara = (usuario: string | null, liga: string | null) =>
  useQuery({ queryKey: ["amigos", "cara", usuario?.toLowerCase(), liga], enabled: !!usuario && !!liga, queryFn: () => rpc<CaraACara>("cara_a_cara", { p_usuario: usuario, p_liga: liga }) });
export const useInvitaciones = () => useQuery({ queryKey: ["amigos", "invitaciones"], queryFn: async () => (await rpc<Invitacion[] | null>("mis_invitaciones")) ?? [] });
export const useAmigosParaInvitar = (grupo: string, activa: boolean) =>
  useQuery({ queryKey: ["amigos", "para-invitar", grupo], enabled: activa, queryFn: async () => (await rpc<AmigoParaInvitar[] | null>("amigos_para_invitar", { p_grupo: grupo })) ?? [] });
/** Lo que enciende el punto de las pestañas Yo y Grupos. */
export const usePendientesSociales = () => useQuery({ queryKey: ["amigos", "pendientes"], refetchInterval: 60_000, queryFn: () => rpc<Pendientes>("pendientes_sociales") });

function useEscritura<V, R = unknown>(hacer: (v: V) => Promise<R>) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: hacer,
    onSuccess: () => {
      for (const k of ["amigos", "persona", "grupos", "grupo", "liga", "home"]) void consultas.invalidateQueries({ queryKey: [k] });
    },
  });
}
/** El usuario tal como está escrito, o null si no se encuentra a nadie. */
export const buscarPersona = (usuario: string) => rpc<string | null>("buscar_persona", { p_usuario: usuario });
export const usePedirAmistad = () => useEscritura((usuario: string) => rpc<"enviada" | "amigos">("pedir_amistad", { p_usuario: usuario }));
export const useResponderAmistad = () => useEscritura((v: { usuario: string; aceptar: boolean }) => rpc<null>("responder_amistad", { p_usuario: v.usuario, p_aceptar: v.aceptar }));
export const useQuitarAmistad = () => useEscritura((usuario: string) => rpc<null>("quitar_amistad", { p_usuario: usuario }));
export const useInvitarAGrupo = () => useEscritura((v: { grupo: string; usuario: string }) => rpc<null>("invitar_a_grupo", { p_grupo: v.grupo, p_usuario: v.usuario }));
export const useResponderInvitacion = () => useEscritura((v: { id: number; aceptar: boolean }) => rpc<string | null>("responder_invitacion", { p_id: v.id, p_aceptar: v.aceptar }));

const ERRORES: [string, keyof typeof t.amigos][] = [
  ["eres_tu", "errTu"], ["no_encontrado", "sinNadie"], ["ya_son_amigos", "errYaAmigos"], ["ya_enviada", "errYaEnviada"], ["tope_amigos_suyo", "errTopeSuyo"],
  ["tope_amigos", "errTopeAmigos"], ["tope_pendientes", "errTopePendientes"], ["tope_diario", "errTopeDiario"], ["cuenta_suspendida", "errSuspendida"],
  ["vetado", "errNoPuedeEntrar"], ["grupo_lleno", "errGrupoLleno"], ["ya_invitado", "errYaInvitado"], ["ya_es_miembro", "errYaMiembro"],
];
/** Lo que contestó Postgres, en una frase. */
export function errorDeAmigos(err: unknown): string {
  const m = String((err as { message?: string })?.message ?? "");
  const clave = ERRORES.find(([k]) => m.includes(k))?.[1];
  return clave ? (t.amigos[clave] as string) : t.amigos.errGeneral;
}
