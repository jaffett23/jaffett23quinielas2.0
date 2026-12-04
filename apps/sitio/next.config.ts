import type { NextConfig } from "next";

const config: NextConfig = {
  // Dos direcciones de la v1 que ya circulan: la Champions corta, y la Ligue 1, que la v2 no trae.
  redirects: async () => [
    { source: "/champions", destination: "/quiniela-champions-league", permanent: true },
    { source: "/quiniela-ligue-1", destination: "/", permanent: false },
  ],
  transpilePackages: ["@jaffett23/legal", "@jaffett23/reglas", "@jaffett23/datos", "@jaffett23/ingesta"],
};

export default config;
