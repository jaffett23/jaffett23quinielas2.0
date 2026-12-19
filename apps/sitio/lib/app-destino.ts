/**
 * A dónde lleva jaffett23.com/app, la dirección impresa en el anuncio de la App Store: un
 * teléfono va a su tienda —ahí la app es mejor que la web— y todo lo demás abre la app web.
 * Solo decide por la dirección exacta /app: una ruta interior (/app/acceso, el regreso de
 * Google o Apple) siempre es la app web. Puro —dice QUÉ tienda; la dirección la pone proxy.ts—.
 *
 * Android a Play está APAGADO desde el 7 de diciembre de 2026 (decidido por Braulio): en Play
 * sigue la 1.0.2 de la v1, una TWA que vuelve a la portada, y quien llegaba por /app daba la
 * vuelta en círculo. Mientras la 2.0.0 de Android no pase a producción, un Android abre la app
 * web. El día que Play la publique, se vuelve a poner en `true` y se ajusta su prueba.
 */
export const ANDROID_A_PLAY = false;

export type DestinoApp = { tipo: "web" } | { tipo: "tienda"; tienda: "apple" | "google" };

export function destinoDeApp(agente: string | null | undefined, androidAPlay = ANDROID_A_PLAY): DestinoApp {
  const a = agente ?? "";
  if (/iPhone|iPod/.test(a)) return { tipo: "tienda", tienda: "apple" };
  // Android de teléfono lleva «Mobile»; una tableta o una Chromebook, no, y ahí cabe la web.
  if (androidAPlay && /Android/.test(a) && /Mobile/.test(a)) return { tipo: "tienda", tienda: "google" };
  return { tipo: "web" };
}

/**
 * Los botones de la página del enlace de un grupo (jaffett23.com/g/<código>, docs/etapa-6/77,
 * variante B «Boleto», elegida el 18 de diciembre de 2026). Misma lectura del aparato que /app:
 *   · iPhone: abrir la app por su esquema y, si no la tiene, la App Store;
 *   · teléfono Android: con Play encendido, igual que el iPhone con Google Play; apagado, la app
 *     web directo al grupo y, aparte, abrir la app (quien está en la prueba cerrada ya la tiene);
 *   · lo demás (computadora, tableta Android, rastreador): la app web directo al grupo.
 */
export type BotonesGrupo = { principal: "app" | "web"; tienda: "apple" | "google" | null; abrirAparte: boolean };

export function botonesDeGrupo(agente: string | null | undefined, androidAPlay = ANDROID_A_PLAY): BotonesGrupo {
  const a = agente ?? "";
  if (/iPhone|iPod/.test(a)) return { principal: "app", tienda: "apple", abrirAparte: false };
  if (/Android/.test(a) && /Mobile/.test(a)) {
    return androidAPlay ? { principal: "app", tienda: "google", abrirAparte: false } : { principal: "web", tienda: null, abrirAparte: true };
  }
  return { principal: "web", tienda: null, abrirAparte: false };
}
