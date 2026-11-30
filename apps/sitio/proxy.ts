/**
 * Renueva la sesión de Supabase en cada visita al panel. Los componentes de
 * servidor no pueden escribir cookies; aquí sí. No decide quién entra: eso lo
 * hacen el layout del panel y, de verdad, Postgres.
 */
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

export async function proxy(peticion: NextRequest) {
  let respuesta = NextResponse.next({ request: peticion });
  const base = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_LLAVE!, {
    cookies: {
      getAll: () => peticion.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) peticion.cookies.set(name, value);
        respuesta = NextResponse.next({ request: peticion });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
      },
    },
  });
  await base.auth.getUser();
  return respuesta;
}

export const config = { matcher: ["/panel/:path*"] };
