/**
 * El simulador de postemporada de la NFL en la web · variante B «Llave al centro» (elegida el
 * 14 de diciembre de 2026, decisiones.md §9). Sin cuenta: el escenario vive en `?e=` y es el
 * mismo enlace que comparte la app (D6). La vista previa al compartir es la imagen elegida:
 * la llave con el campeón al centro, o «Mi equipo» con `v=equipo&t=<id>`.
 */
import type { Metadata } from "next";
import { leerSimulador } from "../../../lib/simulador-datos";
import { SIMULADOR as T } from "../../../lib/simulador-textos";
import { Cabecera, FUENTES, Pie, Tiendas } from "../../_sitio/Piezas";
import { SimuladorWeb } from "./SimuladorWeb";
import "../../portada.css";
import "./simulador.css";

type Busqueda = Promise<{ [k: string]: string | string[] | undefined }>;
const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 400) : undefined);

export async function generateMetadata({ searchParams }: { searchParams: Busqueda }): Promise<Metadata> {
  const q = await searchParams;
  const e = uno(q.e), v = uno(q.v), t = uno(q.t);
  const imagen = new URLSearchParams();
  if (e) imagen.set("e", e);
  if (v === "equipo" && t) { imagen.set("v", "equipo"); imagen.set("t", t); }
  const ruta = `/simulador/nfl/imagen${imagen.size ? `?${imagen.toString()}` : ""}`;
  const title = e ? T.meta.tituloEscenario : T.meta.titulo;
  return {
    title, description: T.meta.descripcion, alternates: { canonical: "/simulador/nfl" },
    openGraph: { title, description: T.meta.descripcion, type: "website", locale: "es_MX", images: [{ url: ruta, width: 1200, height: 630, alt: T.meta.alt }] },
    twitter: { card: "summary_large_image", title, description: T.meta.descripcion, images: [ruta] },
  };
}

export default async function PaginaSimulador({ searchParams }: { searchParams: Busqueda }) {
  const [datos, q] = await Promise.all([leerSimulador(), searchParams]);
  return (
    <div className={`pt ${FUENTES}`}>
      <div className="pt-dentro sm-dentro">
        <Cabecera />
        <main>
          <section className="sm-hero">
            {datos ? <span className="pt-sello">{T.sello(datos.temporada)}</span> : null}
            <h1>{T.titulo.antes}<b>{T.titulo.rosa}</b></h1>
            <p className="pt-sub">{T.sub}</p>
          </section>
          {datos ? <SimuladorWeb datos={datos} inicial={uno(q.e) ?? null} /> : <p className="sm-vacio pt-vidrio">{T.vacio}</p>}
          <section className="sm-app pt-vidrio">
            <div><h2>{T.app.titulo}</h2><p>{T.app.texto}</p></div>
            <Tiendas />
          </section>
        </main>
        <Pie nota={T.nota} />
      </div>
    </div>
  );
}
