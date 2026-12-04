/**
 * A dónde lleva jaffett23.com/app, la dirección impresa en el anuncio de la App Store: un
 * teléfono va a su tienda —ahí la app es mejor que la web— y todo lo demás abre la app web.
 * Solo decide por la dirección exacta /app: una ruta interior (/app/acceso, el regreso de
 * Google o Apple) siempre es la app web. Puro —dice QUÉ tienda; la dirección la pone proxy.ts—.
 */
export type DestinoApp = { tipo: "web" } | { tipo: "tienda"; tienda: "apple" | "google" };

export function destinoDeApp(agente: string | null | undefined): DestinoApp {
  const a = agente ?? "";
  if (/iPhone|iPod/.test(a)) return { tipo: "tienda", tienda: "apple" };
  // Android de teléfono lleva «Mobile»; una tableta o una Chromebook, no, y ahí cabe la web.
  if (/Android/.test(a) && /Mobile/.test(a)) return { tipo: "tienda", tienda: "google" };
  return { tipo: "web" };
}
