/**
 * La portada del sitio · variante B («La app»): el teléfono con el Inicio, los avisos alrededor
 * y las insignias de las tiendas. El botón principal manda a la tienda; la app web vive en /app
 * y se ofrece cuando exista (APP_WEB). Los textos, en lib/portada-textos.ts.
 * Sin escudos ni logotipos de liga: las camisetas son de ejemplo y no son de ningún equipo.
 */
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { LIGAS_PUBLICAS } from "../lib/ligas-publicas";
import { PORTADA as T } from "../lib/portada-textos";
import Link from "next/link";
import { Cabecera, FUENTES, Pie, Tiendas } from "./_sitio/Piezas";
import { Casco } from "./simulador/nfl/Casco";
import "./portada.css";

export const metadata: Metadata = {
  title: T.meta.titulo,
  description: T.meta.descripcion,
  alternates: { canonical: "/" },
  openGraph: { title: T.meta.titulo, description: T.meta.descripcion, type: "website", locale: "es_MX" },
};

const colores = (c1: string, c2: string) => ({ "--c1": c1, "--c2": c2 }) as CSSProperties;
const variable = (nombre: string, valor: string) => ({ [nombre]: valor }) as CSSProperties;

/** Los iconos dibujados de «Todo lo que trae». Ningún glifo tipográfico hace de icono. */
const ICONO: Record<string, ReactNode> = {
  vivo: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6Z" /></svg>,
  pozo: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5c.5 4.9 2.6 7 7.5 7.5v4c-4.9.5-7 2.6-7.5 7.5h0c-.5-4.9-2.6-7-7.5-7.5v-4c4.9-.5 7-2.6 7.5-7.5Z" transform="translate(0 0)" /></svg>,
  avisos: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2Z" /><path d="M10 21h4" /></svg>,
};

function Mini({ c1, c2, nombre, valor }: { c1: string; c2: string; nombre: string; valor?: number }) {
  return (
    <div className="pt-mini">
      <span className="pt-camisa" style={colores(c1, c2)} />
      {nombre}
      <span className={valor === undefined ? "pt-caja vacia" : "pt-caja"}>{valor}</span>
    </div>
  );
}

export default function Portada() {
  const e = T.escena;
  return (
    <div className={`pt ${FUENTES}`}>
      <div className="pt-dentro">
        <Cabecera />

        <main>
          <section className="pt-hero">
            <span className="pt-sello">{T.sello}</span>
            <h1>{T.titulo.antes}<b>{T.titulo.rosa}</b></h1>
            <p className="pt-sub">{T.sub}</p>
            <Tiendas />
            <div className="pt-escena" role="img" aria-label={e.descripcion}>
              {e.avisos.map((a) => (
                <div key={a.clase} className={`pt-vidrio pt-flota ${a.clase}`} aria-hidden="true">
                  {a.figura === "blob" ? <span className="pt-blob" style={variable("--c", "#FFB3D9")} /> : a.figura === "robot" ? <span className="pt-robot" /> : <span className="pt-sello">{e.puntos}</span>}
                  <span>{a.titulo}<small>{a.baja}</small></span>
                </div>
              ))}
              <div className="pt-tel" aria-hidden="true">
                <div className="pt-pantalla">
                  <span className="pt-hola">{e.hola}</span>
                  <div className="pt-vidrio pt-liga">
                    <div className="pt-liga-t"><span>{e.liga1}</span><span className="pt-cierra">{e.cierra}</span></div>
                    <Mini c1="#0B3D91" c2="#F5C400" nombre={e.local} valor={2} />
                    <Mini c1="#C8102E" c2="#FFFFFF" nombre={e.visita} valor={1} />
                  </div>
                  <div className="pt-vidrio pt-liga">
                    <div className="pt-liga-t"><span>{e.liga2}</span><span className="pt-faltan">{e.faltan}</span></div>
                    <Mini c1="#1B5E20" c2="#FDD835" nombre={e.local} />
                    <Mini c1="#4A148C" c2="#FFFFFF" nombre={e.visita} />
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>

      <div className="pt-tira">
        <ul className="pt-dentro">
          {T.tira.map((x) => <li key={x.cifra}><b>{x.cifra}</b><span>{x.baja}</span></li>)}
        </ul>
      </div>

      <div className="pt-dentro">
        <section className="pt-seccion pt-ligas" id="ligas">
          <h2>{T.ligas.titulo}</h2>
          <p className="pt-baja">{T.ligas.baja}</p>
          <ul>
            {LIGAS_PUBLICAS.map((l) => (
              <li key={l.ruta}>
                <Link href={`/${l.ruta}`} className="pt-vidrio pt-liga-enlace">
                  <b>{l.nombre}</b>
                  <span>{T.ligas.accion}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="pt-seccion" id="trae">
          <h2>{T.trae.titulo}</h2>
          <p className="pt-baja">{T.trae.baja}</p>
          <ul className="pt-rejilla">
            {T.trae.piezas.map((p) => (
              <li key={p.icono} className="pt-vidrio pt-pieza">
                {p.icono === "blob" ? <span className="pt-blob" style={{ ...variable("--t", "44px"), ...variable("--c", "#9FE3C1") }} /> : <span className={`pt-icono ${p.icono}`}>{ICONO[p.icono]}</span>}
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ul>
          <p className="pt-nota">{T.trae.notaPozo}</p>
        </section>

        <section className="pt-vidrio pt-simu">
          <div>
            <span className="pt-sello">{T.simuladores.sello}</span>
            <h2>{T.simuladores.titulo}</h2>
            <p>{T.simuladores.texto}</p>
          </div>
          <div className="pt-simu-pie">
            {/* Cascos de ejemplo: dos colores, ningún equipo real. */}
            <span className="pt-simu-cascos" aria-hidden="true">
              <Casco e={{ c1: "#1F86EA", c2: "#FFFFFF" }} tamano={52} />
              <Casco e={{ c1: "#EF3093", c2: "#0C0B12" }} tamano={52} />
              <Casco e={{ c1: "#D8FF5E", c2: "#0C0B12" }} tamano={52} />
            </span>
            <Link className="pt-simu-btn" href="/simulador">{T.simuladores.accion}</Link>
          </div>
        </section>

        <section className="pt-final">
          <div>
            <h2>{T.cierre.titulo}</h2>
            <p>{T.cierre.baja}</p>
          </div>
          <Tiendas />
        </section>

        <Pie nota={T.pie.marcas} />
      </div>
    </div>
  );
}
