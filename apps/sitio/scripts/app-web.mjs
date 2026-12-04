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

// En Vercel la instalación solo trae lo del sitio: si falta Expo, se instala el monorepo entero
// desde la raíz (la caché de compilación lo conserva para la siguiente).
const raiz = resolve(aqui, "../../..");
if (!existsSync(join(raiz, "node_modules/expo/package.json")) && !existsSync(join(movil, "node_modules/expo/package.json"))) {
  console.log("app-web: falta Expo; instalando las dependencias del monorepo");
  const i = spawnSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: raiz, stdio: "inherit" });
  if (i.status !== 0) { console.error("app-web: la instalación del monorepo falló"); process.exit(i.status ?? 1); }
}

if (existsSync(destino)) rmSync(destino, { recursive: true });
const r = spawnSync("npx", ["expo", "export", "--platform", "web", "--output-dir", destino], { cwd: movil, stdio: "inherit", env: { ...process.env, CI: "1" } });
if (r.status !== 0) { console.error("app-web: la exportación de Expo falló"); process.exit(r.status ?? 1); }

const url = /^EXPO_PUBLIC_SUPABASE_URL=(.+)$/m.exec(readFileSync(join(movil, ".env"), "utf8"))?.[1]?.trim();
const js = join(destino, "_expo/static/js/web");
const lleva = url && readdirSync(js).some((f) => readFileSync(join(js, f), "utf8").includes(url));
if (!existsSync(join(destino, "index.html")) || !lleva) { console.error("app-web: el paquete no lleva la dirección de la base o falta index.html"); process.exit(1); }
console.log("app-web: lista en public/app");
