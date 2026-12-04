import type { NextConfig } from "next";

const config: NextConfig = {
  // Dos direcciones de la v1 que ya circulan: la Champions corta, y la Ligue 1, que la v2 no trae.
  redirects: async () => [
    { source: "/champions", destination: "/quiniela-champions-league", permanent: true },
    { source: "/quiniela-ligue-1", destination: "/", permanent: false },
  ],
  // La app web (la app de Expo exportada a public/app por scripts/app-web.mjs) es de una sola
  // página: cualquier ruta bajo /app que no sea un archivo es su index.html.
  rewrites: async () => ({ beforeFiles: [], afterFiles: [], fallback: [{ source: "/app/:ruta*", destination: "/app/index.html" }, { source: "/app", destination: "/app/index.html" }] }),
  transpilePackages: ["@jaffett23/legal", "@jaffett23/reglas", "@jaffett23/datos", "@jaffett23/ingesta"],
};

export default config;
