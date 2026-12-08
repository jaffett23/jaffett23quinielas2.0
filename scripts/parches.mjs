/**
 * postinstall: aplica patches/ con patch-package. El parche de @expo/ui (reloj con horas) solo
 * importa en la compilación nativa; Vercel instala de tal forma que el binario no aparece en
 * el postinstall de la raíz (8 de diciembre de 2026), así que ahí se salta. En EAS es obligatorio.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let cli;
try { cli = require.resolve("patch-package/dist/index.js"); } catch { cli = null; }
if (!cli) {
  if (process.env.EAS_BUILD) { console.error("parches: falta patch-package en EAS"); process.exit(1); }
  console.log("parches: patch-package no está instalado aquí; se salta (solo hace falta en la compilación nativa)");
  process.exit(0);
}
const r = spawnSync(process.execPath, [cli], { stdio: "inherit" });
process.exit(r.status ?? 1);
