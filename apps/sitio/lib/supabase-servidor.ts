/**
 * El cliente de Supabase en el servidor, con la sesión de QUIEN MIRA (sus
 * cookies) y la llave publicable. El panel nunca usa la llave secreta: cada
 * función `admin_*` comprueba en Postgres el rol y el segundo factor de esa
 * sesión. Si alguien llegara a una página sin serlo, la base no le contesta.
 */
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { llamarDePrueba, modoPrueba } from "./prueba";

export async function supabaseServidor() {
  const galletas = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_LLAVE!, {
    cookies: {
      getAll: () => galletas.getAll(),
      // En un componente de servidor no se pueden escribir cookies: las renueva proxy.ts.
      setAll: (lista) => { try { for (const { name, value, options } of lista) galletas.set(name, value, options); } catch { /* render: se ignora */ } },
    },
  });
}

export class ErrorPanel extends Error {
  constructor(public codigo: string) { super(codigo); }
}

/** Llamar a una función de la base como quien mira. El error trae el código que levantó Postgres. */
export async function llamar<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (modoPrueba()) return llamarDePrueba<T>(fn, args);
  const base = await supabaseServidor();
  const { data, error } = await base.rpc(fn, args);
  if (error) throw new ErrorPanel(error.message);
  return data as T;
}
