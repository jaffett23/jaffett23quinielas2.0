/**
 * Quién está dentro y en qué punto: sin sesión, con sesión pero sin perfil
 * (acaba de registrarse o entró por Google o Apple) o listo. La sesión se
 * guarda siempre en el aparato: no hay interruptor de «mantener sesión».
 */
import type { Session } from "@supabase/supabase-js";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "@/datos";
import { olvidarAparato } from "@/fuera/base";

export type Perfil = { id: string; usuario: string; pais_codigo: string; foto_url: string | null };
export type Estado = "cargando" | "sin_sesion" | "sin_perfil" | "listo";
type Valor = { estado: Estado; sesion: Session | null; perfil: Perfil | null; recargarPerfil: () => Promise<void>; salir: () => Promise<void> };

const Contexto = createContext<Valor | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined);

  const leerPerfil = useCallback(async (id: string | undefined) => {
    if (!id) return setPerfil(null);
    const { data } = await supabase.from("perfiles").select("id, usuario, pais_codigo, foto_url").eq("id", id).maybeSingle();
    setPerfil((data as Perfil | null) ?? null);
  }, []);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => setSesion(nueva));
    return () => data.subscription.unsubscribe();
  }, []);

  const idUsuario = sesion?.user.id;
  useEffect(() => {
    if (sesion === undefined) return;
    setPerfil(undefined);
    void leerPerfil(idUsuario);
  }, [sesion === undefined, idUsuario, leerPerfil]); // eslint-disable-line react-hooks/exhaustive-deps

  const valor = useMemo<Valor>(() => {
    const estado: Estado = sesion === undefined || (sesion && perfil === undefined) ? "cargando" : !sesion ? "sin_sesion" : perfil ? "listo" : "sin_perfil";
    return {
      estado,
      sesion: sesion ?? null,
      perfil: perfil ?? null,
      recargarPerfil: () => leerPerfil(idUsuario),
      // Antes de salir, este teléfono deja de recibir tu partido en la pantalla (052).
      salir: async () => { await olvidarAparato(); await supabase.auth.signOut(); },
    };
  }, [sesion, perfil, idUsuario, leerPerfil]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): Valor {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useSesion fuera de ProveedorSesion");
  return valor;
}
