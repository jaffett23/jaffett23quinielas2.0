/**
 * Los archivos de asociación del dominio con la app (docs/etapa-6/77, 18 de diciembre de 2026):
 * con ellos, y con `associatedDomains` / `intentFilters` en apps/movil/app.json (entran en la
 * próxima compilación de tiendas), tocar jaffett23.com/g/<código> abre la app directo en el grupo.
 * Solo /g/*: el resto del sitio, /app incluida, sigue en el navegador.
 *
 * Puro: lo sirven app/.well-known/…/route.ts.
 */

/** El Team ID de Apple (el mismo de scripts/apple-secreto.mjs) y el identificador de la app. */
export const APPLE_EQUIPO = "7Q4P7USD7V";
export const IDENTIFICADOR = "com.jaffett23.app";
export const RUTAS_DE_LA_APP = ["/g/*"] as const;

/**
 * Las huellas SHA-256 de los certificados que firman la app de Android. La de **firma de apps
 * de Google Play** (Play Console › Integridad de la app › Firma de apps) es la que cuenta en las
 * instalaciones desde Play; la de la llave de EAS, en las compilaciones internas. Son públicas
 * (no son secretos). Sin huellas, Android abre el enlace en el navegador, como hoy.
 * La de firma de apps la copió Braulio de Play Console › Protegido con Play › Protección de Play
 * Store («Clave clásica») el 18 de diciembre de 2026. No es la de subida (esa empieza CB:50:E6:43,
 * docs/etapa-5/decisiones.md): las compilaciones internas de EAS no abren el enlace hasta agregarla.
 */
export const HUELLAS_ANDROID: readonly string[] = [
  "68:99:AC:3B:95:7D:DD:00:51:D8:CB:40:6F:90:E8:C7:59:BA:CE:65:FF:47:56:18:66:F5:E4:9B:32:23:75:97",
];

export function aasa(equipo = APPLE_EQUIPO, id = IDENTIFICADOR) {
  return {
    applinks: { details: [{ appIDs: [`${equipo}.${id}`], components: RUTAS_DE_LA_APP.map((ruta) => ({ "/": ruta })) }] },
  };
}

const HUELLA = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
export function assetlinks(huellas: readonly string[] = HUELLAS_ANDROID, id = IDENTIFICADOR) {
  const validas = huellas.map((h) => h.trim().toUpperCase()).filter((h) => HUELLA.test(h));
  if (validas.length === 0) return [];
  return [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: id, sha256_cert_fingerprints: validas } }];
}
