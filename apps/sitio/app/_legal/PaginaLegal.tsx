/**
 * Un texto legal en el sitio: /terminos, /privacidad y /reglas, desde @jaffett23/legal (el mismo
 * dato que pinta la app). En español; con ?lang=en, la traducción, que avisa que manda el español.
 * Es la dirección que se da a Apple y a Google. Las reglas oficiales van agrupadas por juego, con un
 * índice arriba (artefacto 57 · B, 11 dic 2026); las de todos los juegos, al final.
 */
import { type Bloque, type Cual, type Idioma, pieLegal, textoLegal, trozos } from "@jaffett23/legal";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Seccion } from "@jaffett23/legal";

export const MAGENTA = "#EF3093", TINTA = "#0C0B12", TINTA2 = "#5F5C6B", LINEA = "rgba(20,10,40,.10)";

function Rico({ texto }: { texto: string }): ReactNode {
  return trozos(texto).map((x, i) => (x.negrita ? <strong key={i}>{x.t}</strong> : <span key={i}>{x.t}</span>));
}

/** Un bloque de texto (párrafo, lista o tabla). Lo usa también /ayuda. */
export function PintaBloque({ b }: { b: Bloque }) {
  if ("p" in b) return <p style={{ margin: "0 0 12px" }}><Rico texto={b.p} /></p>;
  if ("lista" in b) return <ul style={{ margin: "0 0 12px", paddingLeft: 20, display: "grid", gap: 6 }}>{b.lista.map((x, i) => <li key={i}><Rico texto={x} /></li>)}</ul>;
  if ("numerada" in b) return <ol style={{ margin: "0 0 12px", paddingLeft: 22, display: "grid", gap: 6 }}>{b.numerada.map((x, i) => <li key={i}><Rico texto={x} /></li>)}</ol>;
  const enc = b.tabla.encabezados.some(Boolean);
  return (
    <div style={{ overflowX: "auto", margin: "0 0 14px" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14.5 }}>
        {enc ? <thead><tr>{b.tabla.encabezados.map((h, i) => <th key={i} style={{ textAlign: "left", padding: "8px 10px", borderBottom: `1px solid ${LINEA}`, fontSize: 12, textTransform: "uppercase", letterSpacing: ".06em", color: TINTA2 }}>{h}</th>)}</tr></thead> : null}
        <tbody>{b.tabla.filas.map((f, i) => <tr key={i}>{f.map((c, j) => <td key={j} style={{ padding: "9px 10px", borderBottom: `1px solid ${LINEA}`, verticalAlign: "top", fontWeight: j === 0 ? 600 : 400, color: j === 0 ? TINTA : TINTA2 }}><Rico texto={c} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

const RUTA: Record<Cual, string> = { terminos: "/terminos", privacidad: "/privacidad", reglas: "/reglas" };

export function PaginaLegal({ cual, idioma }: { cual: Cual; idioma: Idioma }) {
  const t = textoLegal(cual, idioma);
  const q = idioma === "en" ? "?lang=en" : "";
  return (
    <main lang={idioma} style={{ maxWidth: 760, margin: "0 auto", padding: "40px max(16px, env(safe-area-inset-left)) 80px", color: TINTA, lineHeight: 1.6, fontSize: 16, fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}>
      <p style={{ margin: "0 0 6px" }}><Link href="/" style={{ color: MAGENTA, fontWeight: 800, textDecoration: "none" }}>Jaffett23</Link></p>
      <h1 style={{ fontSize: 34, lineHeight: 1.1, letterSpacing: "-.02em", margin: "0 0 12px" }}>{t.titulo}</h1>
      <nav style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 14, margin: "0 0 18px" }}>
        {(Object.keys(RUTA) as Cual[]).filter((c) => c !== cual).map((c) => <Link key={c} href={RUTA[c] + q} style={{ color: TINTA2 }}>{textoLegal(c, idioma).titulo}</Link>)}
        <Link href={idioma === "en" ? RUTA[cual] : `${RUTA[cual]}?lang=en`} style={{ color: TINTA2 }}>{idioma === "en" ? "Español" : "English"}</Link>
      </nav>
      {t.entrada ? <p style={{ fontStyle: "italic", color: TINTA2 }}>{t.entrada}</p> : null}
      {t.juegos?.length ? (
        <>
          <nav style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "4px 0 6px" }}>
            {[...t.juegos, ...(t.paraTodos ? [{ id: "todos", nombre: t.paraTodos }] : [])].map((j) => (
              <a key={j.id} href={`#juego-${j.id}`} style={{ padding: "6px 14px", borderRadius: 999, background: "rgba(20,10,40,.07)", color: TINTA, fontWeight: 600, fontSize: 14, textDecoration: "none" }}>{j.nombre}</a>
            ))}
          </nav>
          {t.juegos.map((j) => <Grupo key={j.id} id={j.id} nombre={j.nombre} secciones={t.secciones.filter((s) => s.juego === j.id)} />)}
          {t.paraTodos ? <Grupo id="todos" nombre={t.paraTodos} secciones={t.secciones.filter((s) => !s.juego)} /> : null}
        </>
      ) : t.secciones.map((s) => <Apartado key={s.id} s={s} nivel={2} />)}
      <p style={{ marginTop: 40, fontSize: 13, color: TINTA2 }}>{pieLegal(idioma)}</p>
    </main>
  );
}

function Apartado({ s, nivel }: { s: Seccion; nivel: 2 | 3 }) {
  const estilo = { fontSize: nivel === 2 ? 21 : 19, letterSpacing: "-.01em", margin: "0 0 10px" };
  return (
    <section id={s.id} style={{ marginTop: 26 }}>
      {nivel === 2 ? <h2 style={estilo}>{s.titulo}</h2> : <h3 style={estilo}>{s.titulo}</h3>}
      {s.bloques.map((b, i) => <PintaBloque key={i} b={b} />)}
    </section>
  );
}

function Grupo({ id, nombre, secciones }: { id: string; nombre: string; secciones: Seccion[] }) {
  return (
    <section id={`juego-${id}`} style={{ marginTop: 44, paddingTop: 22, borderTop: `2px solid ${MAGENTA}` }}>
      <h2 style={{ fontSize: 28, letterSpacing: "-.02em", margin: 0 }}>{nombre}</h2>
      {secciones.map((s) => <Apartado key={s.id} s={s} nivel={3} />)}
    </section>
  );
}

export const idiomaDe = async (sp: Promise<{ lang?: string }>): Promise<Idioma> => ((await sp).lang === "en" ? "en" : "es");
