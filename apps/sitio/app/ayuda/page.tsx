/**
 * jaffett23.com/ayuda · la página de soporte (la «Support URL» de las tiendas). Misma plantilla que
 * los textos legales; los textos, en lib/ayuda-textos.ts. Con ?lang=en, en inglés.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { CORREO_AYUDA, textoAyuda } from "../../lib/ayuda-textos";
import { idiomaDe, MAGENTA, PintaBloque, TINTA, TINTA2 } from "../_legal/PaginaLegal";

export const metadata: Metadata = { title: "Ayuda · Jaffett23" };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const idioma = await idiomaDe(searchParams);
  const t = textoAyuda(idioma);
  const q = idioma === "en" ? "?lang=en" : "";
  const enlaces: [string, string][] = [["/reglas" + q, t.enlaces.reglas], ["/terminos" + q, t.enlaces.terminos], ["/privacidad" + q, t.enlaces.privacidad], ["/borrar-cuenta" + q, t.enlaces.borrar], [idioma === "en" ? "/ayuda" : "/ayuda?lang=en", t.enlaces.otroIdioma]];
  return (
    <main lang={idioma} style={{ maxWidth: 760, margin: "0 auto", padding: "40px max(16px, env(safe-area-inset-left)) 80px", color: TINTA, lineHeight: 1.6, fontSize: 16, fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}>
      <p style={{ margin: "0 0 6px" }}><Link href="/" style={{ color: MAGENTA, fontWeight: 800, textDecoration: "none" }}>Jaffett23</Link></p>
      <h1 style={{ fontSize: 34, lineHeight: 1.1, letterSpacing: "-.02em", margin: "0 0 12px" }}>{t.titulo}</h1>
      <nav style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 14, margin: "0 0 18px" }}>
        {enlaces.map(([href, texto]) => <Link key={href} href={href} style={{ color: TINTA2 }}>{texto}</Link>)}
      </nav>
      <p style={{ color: TINTA2 }}>{t.entrada}</p>
      <p style={{ margin: "18px 0 0" }}>
        <a href={`mailto:${CORREO_AYUDA}`} style={{ display: "inline-block", padding: "12px 20px", borderRadius: 999, background: MAGENTA, color: "#fff", fontWeight: 700, textDecoration: "none" }}>{CORREO_AYUDA}</a>
      </p>
      {t.secciones.map((s) => (
        <section key={s.id} id={s.id} style={{ marginTop: 26 }}>
          <h2 style={{ fontSize: 21, letterSpacing: "-.01em", margin: "0 0 10px" }}>{s.titulo}</h2>
          {s.bloques.map((b, i) => <PintaBloque key={i} b={b} />)}
        </section>
      ))}
    </main>
  );
}
