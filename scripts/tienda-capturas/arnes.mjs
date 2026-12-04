import { createRequire } from "node:module";
import { D, YO, partido, jornadaCorta, deporte } from "./mocks.mjs";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("playwright");
export const REF = "wsqazxvtfuopzsoalkyt";
export const HOST = `https://${REF}.supabase.co`;
export const sinLog = new Set();

const MARCADORES = [[2, 1], [1, 1], [0, 2], [3, 1], [1, 0], [2, 2], [1, 2], [2, 0], [0, 1], [3, 2], [1, 3], [2, 1], [0, 0], [2, 1]];
const MARC_NFL = [[24, 17], [20, 27], [31, 21], [17, 14], [27, 24], [21, 28], [30, 20], [23, 20], [13, 16], [34, 27], [28, 17], [20, 24], [26, 23]];
/** Marcadores inventados; `cuantos` = cuántos partidos llevan marcador (el resto, vacíos). */
export function lleno(clave, ps, cuantos) {
  const M = clave === "nfl" ? MARC_NFL : MARCADORES;
  return ps.map((p, i) => partido(p, i < cuantos ? M[i % M.length] : null));
}

export async function abrir({ ancho = 402, alto = 827, sesion = true, rutas = {}, tablas = {}, ruta = "/app/" } = {}) {
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 3, locale: "es-MX", timezoneId: "America/Mexico_City", reducedMotion: "reduce" });
  const ahora = Math.floor(Date.now() / 1000);
  const usuario = { id: YO.id, aud: "authenticated", role: "authenticated", email: YO.correo, app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-11-01T00:00:00Z" };
  const ses = { access_token: "x.y.z", token_type: "bearer", expires_in: 36000, expires_at: ahora + 36000, refresh_token: "r", user: usuario };
  if (sesion) await contexto.addInitScript(([k, v]) => localStorage.setItem(k, v), [`sb-${REF}-auth-token`, JSON.stringify(ses)]);
  const json = (route, cuerpo, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(cuerpo) });
  await contexto.route(`${HOST}/**`, async (route) => {
    const req = route.request(); const url = new URL(req.url()); const p = url.pathname;
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (p.startsWith("/auth/v1/user")) return json(route, usuario);
    if (p.startsWith("/auth/v1/token")) return json(route, ses);
    if (p.startsWith("/auth/")) return json(route, {});
    if (p.startsWith("/rest/v1/rpc/")) {
      const fn = p.split("/").pop(); const args = req.postDataJSON?.() ?? {};
      const h = rutas[fn];
      if (h) return json(route, typeof h === "function" ? h(args) : h);
      sinLog.add("rpc " + fn); return json(route, null);
    }
    if (p.startsWith("/rest/v1/")) {
      const t = p.split("/").pop(); const h = tablas[t];
      const unico = (req.headers()["accept"] || "").includes("vnd.pgrst.object");
      if (h !== undefined) { const v = typeof h === "function" ? h(url) : h; return json(route, unico && Array.isArray(v) ? v[0] ?? null : v); }
      sinLog.add("tabla " + t + " " + url.search.slice(0, 80)); return json(route, unico ? null : []);
    }
    return json(route, {});
  });
  const pagina = await contexto.newPage();
  pagina.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 200)));
  await pagina.goto(`http://localhost:8099${ruta}`);
  return { navegador, pagina };
}
