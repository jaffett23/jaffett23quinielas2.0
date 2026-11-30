"use client";
/** El cliente de Supabase en el navegador: la sesión vive en cookies, para que el servidor la lea. */
import { createBrowserClient } from "@supabase/ssr";

export const supabaseNavegador = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_LLAVE!);
