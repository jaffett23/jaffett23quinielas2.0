import type { MetadataRoute } from "next";
import { LIGAS_PUBLICAS } from "../lib/ligas-publicas";

const BASE = "https://jaffett23.com";

/** La portada, las seis páginas por liga, los simuladores, la ayuda y los textos legales. Las ligas cambian con la jornada. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE}/`, changeFrequency: "weekly", priority: 1 },
    ...LIGAS_PUBLICAS.map((l) => ({ url: `${BASE}/${l.ruta}`, changeFrequency: "daily" as const, priority: 0.8 })),
    { url: `${BASE}/simulador`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE}/simulador/nfl`, changeFrequency: "daily", priority: 0.7 },
    ...["ayuda", "terminos", "privacidad", "reglas", "borrar-cuenta"].map((r) => ({ url: `${BASE}/${r}`, changeFrequency: "yearly" as const, priority: 0.3 })),
  ];
}
