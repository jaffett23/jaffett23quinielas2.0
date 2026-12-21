import type { MetadataRoute } from "next";
import { PAGINAS_JUEGO } from "../lib/juegos-publicos";

const BASE = "https://jaffett23.com";

/**
 * La portada, las dieciséis páginas por juego y liga (seis de quiniela, cinco de Último en pie y
 * cinco de Fantasy), los simuladores, la ayuda y los textos legales. Las de juego cambian con la
 * jornada.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE}/`, changeFrequency: "weekly", priority: 1 },
    ...PAGINAS_JUEGO.map((p) => ({ url: `${BASE}/${p.ruta}`, changeFrequency: "daily" as const, priority: p.juego === "quiniela" ? 0.8 : 0.7 })),
    { url: `${BASE}/simulador`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE}/simulador/nfl`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE}/simulador/champions`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE}/simulador/liga-mx`, changeFrequency: "daily", priority: 0.7 },
    ...["ayuda", "terminos", "privacidad", "reglas", "borrar-cuenta"].map((r) => ({ url: `${BASE}/${r}`, changeFrequency: "yearly" as const, priority: 0.3 })),
  ];
}
