/**
 * La página del enlace de un grupo, jaffett23.com/g/<código> · variante B «Boleto» (elegida por
 * Braulio el 18 de diciembre de 2026, docs/etapa-6/77-enlace-de-grupo.html). Un cartel magenta
 * con el nombre y un boleto con el código en su talón: si el enlace no abre la app (iOS no lo
 * conserva al instalar), el código se teclea. Los botones dependen del aparato
 * (lib/app-destino.ts › botonesDeGrupo). Sin cuenta y sin personas: lee `grupo_por_enlace` (079).
 * No se indexa: es una invitación, no una página pública.
 */
import { codigoALaVista, enlaceDeGrupo, esquemaDeGrupo, intentDeGrupo, siglaDeGrupo } from "@jaffett23/reglas";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { botonesDeGrupo } from "../../../lib/app-destino";
import { leerGrupoEnlace } from "../../../lib/grupo-enlace-datos";
import { GRUPO_ENLACE as T } from "../../../lib/grupo-enlace-textos";
import { TIENDAS, PORTADA as TP } from "../../../lib/portada-textos";
import { FUENTES, Pie, V23 } from "../../_sitio/Piezas";
import { Copiar } from "./Copiar";
import "../../portada.css";
import "./grupo.css";

type Props = { params: Promise<{ codigo: string }> };

const juegoDe = (m: string) => (m === "ultimo_en_pie" ? T.ultimoEnPie : T.quiniela);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = await leerGrupoEnlace((await params).codigo);
  const robots = { index: false, follow: false };
  if (!g) return { title: T.meta.noExiste, robots };
  const title = T.meta.titulo(g.nombre), description = T.meta.descripcion(g.liga, juegoDe(g.modalidad), g.miembros);
  const imagen = `/g/${g.codigo}/imagen`;
  return {
    title, description, robots,
    openGraph: { title, description, type: "website", locale: "es_MX", images: [{ url: imagen, width: 1200, height: 630, alt: T.meta.alt(g.nombre) }] },
    twitter: { card: "summary_large_image", title, description, images: [imagen] },
  };
}

export default async function PaginaGrupo({ params }: Props) {
  const [g, cab] = await Promise.all([params.then((p) => leerGrupoEnlace(p.codigo)), headers()]);
  const marca = <svg className="ge-23" viewBox="39 -677 1090 691" aria-hidden="true"><path d={V23} /></svg>;

  if (!g) {
    return (
      <div className={`pt ge ${FUENTES}`}>
        <section className="ge-cielo ge-cielo-tinta">{marca}<h1>{T.noExiste.titulo}</h1><p className="ge-meta">{T.noExiste.texto}</p></section>
        <div className="ge-boleto"><Link className="ge-boton" href="/">{T.noExiste.ir}</Link></div>
        <div className="ge-pie"><Pie nota={T.nota} /></div>
      </div>
    );
  }

  const b = botonesDeGrupo(cab.get("user-agent"));
  const web = `/app/g/${g.codigo}`;
  // Sin la app, el intent de Android cae a Google Play (con Play encendido) o a la app web del grupo.
  const respaldo = b.tienda === "google" ? TIENDAS.google : enlaceDeGrupo(g.codigo).replace("/g/", "/app/g/");
  const sigla = siglaDeGrupo(g.nombre);
  const meta = [g.liga, juegoDe(g.modalidad), g.modalidad === "ultimo_en_pie" && g.uep_vidas ? T.vidas(g.uep_vidas) : null, T.de100(g.miembros)].filter(Boolean).join(" · ");

  return (
    <div className={`pt ge ${FUENTES}`}>
      <section className="ge-cielo">
        {marca}
        <div className="ge-cara" style={g.imagen ? undefined : { background: sigla.tono }}>
          {g.imagen ? <img src={g.imagen} alt="" width={64} height={64} /> : <span>{sigla.letras}</span>}
        </div>
        <p className="ge-invita">{T.teInvitaron}</p>
        <h1>{g.nombre}</h1>
        <p className="ge-meta">{meta}</p>
      </section>

      <div className="ge-boleto">
        <div className="ge-talon">
          <div><span className="ge-rotulo">{T.codigo}</span><b className="ge-codigo">{codigoALaVista(g.codigo)}</b></div>
          <Copiar codigo={g.codigo} />
        </div>
        {g.lleno ? <p className="ge-lleno">{T.lleno}</p> : null}
        {b.principal === "app" ? <a className="ge-boton" href={esquemaDeGrupo(g.codigo)}>{T.abrirApp}</a>
          : b.principal === "intent" ? <a className="ge-boton" href={intentDeGrupo(g.codigo, respaldo)}>{T.abrirApp}</a>
          : <a className="ge-boton" href={web}>{T.entrar}</a>}
        {b.tienda ? (
          <a className="ge-tienda" href={TIENDAS[b.tienda]} rel="noopener">
            {b.tienda === "apple"
              ? <img src="/tiendas/app-store-es-mx.svg" alt={TP.tiendas.apple} width={150} height={50} />
              : <img src="/tiendas/google-play-es-419.png" alt={TP.tiendas.google} width={168} height={50} />}
          </a>
        ) : null}
        {b.webAparte ? <a className="ge-aparte" href={web}>{T.entrarWeb}</a> : null}
      </div>
      <div className="ge-pie"><Pie nota={T.nota} /></div>
    </div>
  );
}
