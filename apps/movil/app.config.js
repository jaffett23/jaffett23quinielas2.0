/**
 * La versión de la app sale de app.json salvo que el entorno de EAS diga otra (VERSION_APP). Desde
 * el 9 de diciembre de 2026 app.json dice 2.1.0 (la compilación de tiendas con widgets y Coin) y
 * `preview` aún lleva VERSION_APP=2.1.0, que ya sobra. Mientras Apple y Google no aprueben la
 * 2.1.0, una OTA para la 2.0.0 de las tiendas necesita VERSION_APP=2.0.0 en `production`.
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
