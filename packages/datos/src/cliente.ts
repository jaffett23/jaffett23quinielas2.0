import { createClient, type SupabaseClient, type SupportedStorage } from "@supabase/supabase-js";
import type { Database } from "./tipos.ts";

export type Cliente = SupabaseClient<Database>;

/**
 * El cliente de Supabase, igual para la app y el sitio. Solo recibe la llave
 * PUBLICABLE: la secreta ignora todo el RLS y no sale nunca del servidor.
 */
export function crearCliente(url: string, llavePublicable: string, almacen?: SupportedStorage): Cliente {
  return createClient<Database>(url, llavePublicable, {
    auth: {
      storage: almacen,
      persistSession: almacen != null,
      autoRefreshToken: almacen != null,
      detectSessionInUrl: false,
    },
  });
}
