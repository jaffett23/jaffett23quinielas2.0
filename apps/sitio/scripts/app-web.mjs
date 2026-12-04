/**
 * La app web: exporta la app de Expo (apps/movil) para navegador y la deja en public/app, de
 * donde la sirve el sitio en /app. Corre antes de `next build`. La dirección base (/app) la
 * dice `experiments.baseUrl` en apps/movil/app.json; las variables públicas, apps/movil/.env.
 * Al terminar comprueba que el paquete lleve la dirección de la base: una exportación sin ella
 * arranca en blanco (docs/etapa-5/decisiones.md, «Las actualizaciones por OTA…»).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const movil = resolve(aqui, "../../movil");
const destino = resolve(aqui, "../public/app");

if (existsSync(destino)) rmSync(destino, { recursive: true });
const r = spawnSync("npx", ["expo", "export", "--platform", "web", "--output-dir", destino], { cwd: movil, stdio: "inherit", env: { ...process.env, CI: "1" } });
if (r.status !== 0) { console.error("app-web: la exportación de Expo falló"); process.exit(r.status ?? 1); }

const url = /^EXPO_PUBLIC_SUPABASE_URL=(.+)$/m.exec(readFileSync(join(movil, ".env"), "utf8"))?.[1]?.trim();
const js = join(destino, "_expo/static/js/web");
const lleva = url && readdirSync(js).some((f) => readFileSync(join(js, f), "utf8").includes(url));
if (!existsSync(join(destino, "index.html")) || !lleva) { console.error("app-web: el paquete no lleva la dirección de la base o falta index.html"); process.exit(1); }
console.log("app-web: lista en public/app");
