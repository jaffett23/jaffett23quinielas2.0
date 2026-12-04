/**
 * La portada del sitio · variante B («La app»): el teléfono con el Inicio, los avisos alrededor
 * y las insignias de las tiendas. El botón principal manda a la tienda; la app web vive en /app
 * y se ofrece cuando exista (APP_WEB). Los textos, en lib/portada-textos.ts.
 * Sin escudos ni logotipos de liga: las camisetas son de ejemplo y no son de ningún equipo.
 */
import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { APP_WEB, PORTADA as T, TIENDAS } from "../lib/portada-textos";
import "./portada.css";

const titulo = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--fuente-titulo", display: "swap" });
const texto = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--fuente-texto", display: "swap" });

export const metadata: Metadata = {
  title: T.meta.titulo,
  description: T.meta.descripcion,
  openGraph: { title: T.meta.titulo, description: T.meta.descripcion, type: "website", locale: "es_MX" },
};

/** El 23 de la marca: una silueta, no texto, para no depender de que la fuente haya llegado. */
const V23 =
  "M569 0L41 0L41-160L304-325Q320-335 337-348Q354-361 368.5-378Q383-395 392-415.5Q401-436 401-461Q401-487 389.5-505Q378-523 356.5-532.5Q335-542 304-542Q269-542 247.5-531Q226-520 214.5-500.5Q203-481 199-456Q195-431 195-404L40-437Q38-512 70-565.5Q102-619 162.5-648Q223-677 307-677Q381-677 438.5-654Q496-631 528.5-585.5Q561-540 561-472Q561-422 544-381.5Q527-341 500-310Q473-279 440.5-255.5Q408-232 378-215L231-133L231-124L569-130M847 14Q780 14 730.5 1Q681-12 648-36.5Q615-61 596.5-97Q578-133 573-178L718-224Q720-197 729.5-175.5Q739-154 756-139Q773-124 797-116.5Q821-109 851-109Q886-109 912.5-119.5Q939-130 953.5-151.5Q968-173 968-205Q968-245 939.5-271.5Q911-298 852-308Q793-318 702-308L702-397L921-526L921-535L608-532L608-661L1084-661L1084-514L878-385L878-375Q973-382 1027.5-358Q1082-334 1105.5-291Q1129-248 1129-199Q1129-133 1098.5-85.5Q1068-38 1005.5-12Q943 14 847 14";

const colores = (c1: string, c2: string) => ({ "--c1": c1, "--c2": c2 }) as CSSProperties;
const variable = (nombre: string, valor: string) => ({ [nombre]: valor }) as CSSProperties;

/** Los iconos dibujados de «Todo lo que trae». Ningún glifo tipográfico hace de icono. */
const ICONO: Record<string, ReactNode> = {
  vivo: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6Z" /></svg>,
  pozo: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5c.5 4.9 2.6 7 7.5 7.5v4c-4.9.5-7 2.6-7.5 7.5h0c-.5-4.9-2.6-7-7.5-7.5v-4c4.9-.5 7-2.6 7.5-7.5Z" transform="translate(0 0)" /></svg>,
  avisos: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2Z" /><path d="M10 21h4" /></svg>,
};

function Tiendas() {
  return (
    <div className="pt-tiendas">
      <a href={TIENDAS.apple} rel="noopener"><img src="/tiendas/app-store-es-mx.svg" alt={T.tiendas.apple} width={150} height={50} /></a>
      <a href={TIENDAS.google} rel="noopener"><img src="/tiendas/google-play-es-419.png" alt={T.tiendas.google} width={168} height={50} /></a>
      {APP_WEB.lista ? <Link className="pt-web" href={APP_WEB.ruta}>{T.tiendas.web}</Link> : null}
    </div>
  );
}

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
    <div className={`pt ${titulo.variable} ${texto.variable}`}>
      <div className="pt-dentro">
        <header className="pt-cab">
          <Link href="/" className="pt-marca" aria-label={T.marca}>
            <span className="pt-bola"><svg viewBox="39 -677 1090 691" aria-hidden="true"><path d={V23} /></svg></span>
            {T.marca}
          </Link>
          <nav>
            <a href="#trae">{T.nav.trae}</a>
            <Link href="/reglas">{T.nav.reglas}</Link>
            {APP_WEB.lista ? <Link className="pt-entrar" href={APP_WEB.ruta}>{T.nav.entrar}</Link> : null}
          </nav>
        </header>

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

        <section className="pt-final">
          <div>
            <h2>{T.cierre.titulo}</h2>
            <p>{T.cierre.baja}</p>
          </div>
          <Tiendas />
        </section>

        <footer className="pt-pie">
          <div className="pt-pie-fila">
            <b>{T.marca}</b>
            <Link href="/reglas">{T.pie.reglas}</Link>
            <Link href="/terminos">{T.pie.terminos}</Link>
            <Link href="/privacidad">{T.pie.privacidad}</Link>
            <Link href="/borrar-cuenta">{T.pie.borrar}</Link>
            <span className="pt-correo">{T.pie.correo}</span>
            <span>{T.pie.edad}</span>
          </div>
          <p className="pt-marcas">{T.pie.marcas}</p>
        </footer>
      </div>
    </div>
  );
}
