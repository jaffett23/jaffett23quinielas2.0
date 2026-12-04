import type { MetadataRoute } from "next";

/** Lo público se indexa; el panel, las tareas y la app web (una sola página con sesión) no. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/panel", "/api/", "/app"] }],
    sitemap: "https://jaffett23.com/sitemap.xml",
  };
}
