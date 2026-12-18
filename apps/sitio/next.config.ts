import type { NextConfig } from "next";

const config: NextConfig = {
  // Dos direcciones de la v1 que ya circulan: la Champions corta, y la Ligue 1, que la v2 no trae
  // (permanente desde el 18 dic 2026: Search Console la seguía tratando como página propia).
  redirects: async () => [
    { source: "/champions", destination: "/quiniela-champions-league", permanent: true },
    { source: "/quiniela-ligue-1", destination: "/", permanent: true },
    // Las pantallas de la v1: la 1.0.2 de las tiendas es un envoltorio web que carga estas rutas de
    // jaffett23.com. Al relevo irían a 404; van a la portada (no a /app, que en un teléfono manda a la
    // tienda). Temporales: se quitan cuando la 2.0.0 sea la que está instalada (docs/etapa-5/38).
    ...["/quiniela", "/bienvenida", "/vivo", "/tabla", "/entrar", "/registro", "/registro/:resto*", "/grupos", "/grupos/:resto*", "/amigos", "/invitacion/:resto*", "/p/:resto*", "/confirmar", "/nueva-contrasena"]
      .map((source) => ({ source, destination: "/", permanent: false })),
  ],
  // La app web (la app de Expo exportada a public/app por scripts/app-web.mjs) es de una sola
  // página: cualquier ruta bajo /app que no sea un archivo es su index.html.
  rewrites: async () => ({ beforeFiles: [], afterFiles: [], fallback: [{ source: "/app/:ruta*", destination: "/app/index.html" }, { source: "/app", destination: "/app/index.html" }] }),
  transpilePackages: ["@jaffett23/legal", "@jaffett23/reglas", "@jaffett23/datos", "@jaffett23/ingesta"],
};

export default config;
