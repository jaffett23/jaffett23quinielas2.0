/**
 * La versión de la app sale de app.json (la de las tiendas, 2.0.0) salvo que el entorno de EAS
 * diga otra: el entorno `preview` de expo.dev lleva VERSION_APP=2.1.0 desde el 8 de diciembre
 * de 2026, para la compilación interna de widgets y Coin.
 *
 * Por qué así: con `runtimeVersion: appVersion`, la versión decide a qué teléfonos llega una
 * OTA. Con esto, `eas update --environment production` sigue llegando a la 2.0.0 de las tiendas
 * y `--environment preview` llega a la 2.1.0 interna, sin que nadie tenga que acordarse de
 * cambiar app.json. Cuando la 2.1.0 vaya a las tiendas, se sube app.json y se borra la variable.
 */
module.exports = ({ config }) => ({
  ...config,
  version: process.env.VERSION_APP || config.version,
});
