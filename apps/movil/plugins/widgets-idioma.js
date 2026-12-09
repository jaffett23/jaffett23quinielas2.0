/**
 * La extensión de widgets que genera expo-widgets (58.0.31) trae un Info.plist mínimo: sin idiomas
 * (iOS la trata como inglesa: «2 days, 3 hr» con el teléfono en español, 8 de diciembre de 2026) y
 * con `CFBundleVersion` tomado de `ios.buildNumber` (sin él, «1», mientras la app iba en 3).
 *
 * Este plugin corre después del de expo-widgets y le agrega a ese Info.plist los mismos idiomas
 * que la app (es, en; manda el español). El número de compilación sale de `ios.buildNumber` en
 * app.json, que desde la 2.1.0 se lleva a mano (eas.json, `appVersionSource: local`).
 */
const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("expo/config-plugins");
const plist = require("@expo/plist").default;

const OBJETIVO = "ExpoWidgetsTarget";

module.exports = function widgetsIdioma(config) {
  return withDangerousMod(config, [
    "ios",
    (cfg) => {
      const ruta = path.join(cfg.modRequest.platformProjectRoot, OBJETIVO, "Info.plist");
      if (!fs.existsSync(ruta)) throw new Error(`widgets-idioma: no encontré ${ruta}; ¿cambió expo-widgets?`);
      const datos = plist.parse(fs.readFileSync(ruta, "utf8"));
      datos.CFBundleDevelopmentRegion = "es";
      datos.CFBundleLocalizations = ["es", "en"];
      datos.CFBundleAllowMixedLocalizations = true;
      fs.writeFileSync(ruta, plist.build(datos));
      return cfg;
    },
  ]);
};
