/**
 * La versión de la app sale de app.json salvo que el entorno diga otra (VERSION_APP). Con
 * `runtimeVersion: appVersion`, la versión decide a qué teléfonos llega una OTA.
 *
 * Desde la 2.1.1 (la que estrena Coin) hay teléfonos en tres versiones, y cada OTA de tiendas se
 * publica una vez por versión, con la versión en la línea de la orden:
 *   (sin nada)           → 2.1.1
 *   VERSION_APP=2.1.0    → quien no ha actualizado, y todo iPhone mientras Apple no apruebe la 2.1.1
 *   VERSION_APP=2.0.0    → los de la primera versión
 * El entorno `preview` de EAS lleva VERSION_APP=2.1.0: es la compilación interna que hay en el
 * teléfono de pruebas. Si se compila una interna 2.1.1, esa variable se borra.
 */
module.exports = ({ config }) => ({
  ...config,
  version: process.env.VERSION_APP || config.version,
});
