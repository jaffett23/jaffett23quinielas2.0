/**
 * Dos oficios. /app exacto: un teléfono va a su tienda y lo demás sigue a la app web
 * (lib/app-destino.ts). /panel: renueva la sesión de Supabase en cada visita al panel. Los componentes de
 * servidor no pueden escribir cookies; aquí sí. No decide quién entra: eso lo
 * hacen el layout del panel y, de verdad, Postgres.
 */
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { destinoDeApp } from "./lib/app-destino";
import { TIENDAS } from "./lib/portada-textos";

export async function proxy(peticion: NextRequest) {
  if (peticion.nextUrl.pathname === "/app") {
    const destino = destinoDeApp(peticion.headers.get("user-agent"));
    // 307 y no 308: mañana un teléfono podría abrir la web, y un permanente se queda en caché.
    return destino.tipo === "tienda" ? NextResponse.redirect(TIENDAS[destino.tienda], 307) : NextResponse.next();
  }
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

export const config = { matcher: ["/app", "/panel/:path*"] };
