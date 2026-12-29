/**
 * Tres oficios.
 *   · /app exacto: un teléfono va a su tienda y lo demás sigue a la app web (lib/app-destino.ts). La
 *     ficha de la App Store lleva la campaña del origen (docs/etapa-6/73 · D7).
 *   · `?r=<origen>` en /app o en una página pública: la cookie `jf_origen` y una visita en
 *     `conteo_origen` (080). Se cuenta, no se identifica (D1): una visita por origen, navegador y día
 *     (D5), el último enlace gana (D8) y los rastreadores que pintan la tarjeta no cuentan (D4). La
 *     suma va en segundo plano (`waitUntil`): la página no la espera y, si falla, no se entera.
 *     Un teléfono Android se cuenta aparte (`web_android`, `pagina_android`, 091): mientras la app no
 *     esté en Google Play juega en la web, y así se sabe cuántos llegan.
 *   · /panel: renueva la sesión de Supabase en cada visita al panel. Los componentes de servidor no
 *     pueden escribir cookies; aquí sí. No decide quién entra: eso lo hacen el layout del panel y,
 *     de verdad, Postgres.
 */
import { COOKIE_ORIGEN, DIAS_COOKIE_ORIGEN, type DestinoVisita, detalleDeVisita, type DetalleVisita, diaDeMexico, esTelefonoAndroid, fichaConCampana, origenVigente, visitaConOrigen } from "@jaffett23/reglas";
import { createServerClient } from "@supabase/ssr";
import { type NextFetchEvent, type NextRequest, NextResponse } from "next/server";
import { destinoDeApp } from "./lib/app-destino";
import { TIENDAS } from "./lib/portada-textos";

/** Suma la visita con la llave publicable: `contar_origen` es de anon (080). Nunca lanza. */
async function contarVisita(origen: string, detalle: DetalleVisita): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, llave = process.env.NEXT_PUBLIC_SUPABASE_LLAVE;
  if (!url || !llave) return;
  try {
    await fetch(`${url}/rest/v1/rpc/contar_origen`, {
      method: "POST",
      headers: { apikey: llave, "Content-Type": "application/json" },
      body: JSON.stringify({ p_origen: origen, p_evento: "visita", p_detalle: detalle }),
      signal: AbortSignal.timeout(4000),
    });
  } catch { /* contar nunca rompe una visita */ }
}

/** La visita con `?r=`: cuenta si toca y deja la cookie en la respuesta. */
function anotarOrigen(peticion: NextRequest, respuesta: NextResponse, evento: NextFetchEvent, detalle: DestinoVisita): NextResponse {
  const visita = visitaConOrigen(
    peticion.nextUrl.searchParams.get("r"),
    peticion.cookies.get(COOKIE_ORIGEN)?.value,
    diaDeMexico(new Date()),
    peticion.headers.get("user-agent"),
  );
  if (visita.cookie) {
    // Sin httpOnly: la app web (mismo dominio) la lee al crear la cuenta para contar el alta (D6).
    respuesta.cookies.set(COOKIE_ORIGEN, visita.cookie, { maxAge: DIAS_COOKIE_ORIGEN * 86_400, path: "/", sameSite: "lax", secure: true });
  }
  if (visita.cuenta && visita.origen) evento.waitUntil(contarVisita(visita.origen, detalleDeVisita(detalle, esTelefonoAndroid(peticion.headers.get("user-agent")))));
  return respuesta;
}

export async function proxy(peticion: NextRequest, evento: NextFetchEvent) {
  const ruta = peticion.nextUrl.pathname;
  if (ruta === "/app") {
    const destino = destinoDeApp(peticion.headers.get("user-agent"));
    if (destino.tipo === "tienda") {
      const origen = origenVigente(peticion.nextUrl.searchParams.get("r"), peticion.cookies.get(COOKIE_ORIGEN)?.value);
      const ficha = fichaConCampana(destino.tienda, TIENDAS[destino.tienda], origen, process.env.APP_STORE_PROVEEDOR);
      // 307 y no 308: mañana un teléfono podría abrir la web, y un permanente se queda en caché.
      return anotarOrigen(peticion, NextResponse.redirect(ficha, 307), evento, destino.tienda === "apple" ? "tienda_apple" : "tienda_google");
    }
    // La app web es un solo index.html (next.config: rewrite de respaldo). Se reescribe aquí mismo
    // porque con el respaldo el proxy corre DOS veces para /app y la visita se contaba doble.
    return anotarOrigen(peticion, NextResponse.rewrite(new URL("/app/index.html", peticion.url)), evento, "app_web");
  }
  if (!ruta.startsWith("/panel")) return anotarOrigen(peticion, NextResponse.next(), evento, "pagina");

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

export const config = {
  matcher: [
    "/app",
    "/panel/:path*",
    // Las páginas públicas solo pasan por aquí cuando traen `?r=`: sin él, nada que hacer.
    // Fuera: la app web (/app/…), las rutas de API, los archivos de Next y todo lo que tenga extensión.
    { source: "/((?!app/|app$|api/|panel|_next/|\\.well-known/|.*\\.[A-Za-z0-9]+$).*)", has: [{ type: "query", key: "r" }] },
  ],
};
