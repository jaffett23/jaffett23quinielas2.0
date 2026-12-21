/**
 * El simulador de la Liga MX en la web (paso 5, 21 de diciembre de 2026, decisiones.md §9).
 * Sin cuenta: el escenario vive en `?e=` y es el mismo enlace que comparte la app.
 */
import type { Metadata } from "next";
import { leerSimuladorFutbol } from "../../../lib/simulador-datos";
import { SIMULADOR_MX as T } from "../../../lib/simulador-textos";
import { Cabecera, FUENTES, Pie, Tiendas } from "../../_sitio/Piezas";
import { SIMULADOR_UCL as U } from "../../../lib/simulador-textos";
import { SimuladorLigaMx } from "./SimuladorLigaMx";
import "../../portada.css";
import "../nfl/simulador.css";
import "../champions/champions.css";
import "./liga-mx.css";

type Busqueda = Promise<{ [k: string]: string | string[] | undefined }>;
const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 400) : undefined);

export async function generateMetadata({ searchParams }: { searchParams: Busqueda }): Promise<Metadata> {
  const e = uno((await searchParams).e);
  const title = e ? T.meta.tituloEscenario : T.meta.titulo;
  const ruta = `/simulador/liga-mx/imagen${e ? `?e=${encodeURIComponent(e)}` : ""}`;
  return {
    title, description: T.meta.descripcion, alternates: { canonical: "/simulador/liga-mx" },
    openGraph: { title, description: T.meta.descripcion, type: "website", locale: "es_MX", images: [{ url: ruta, width: 1200, height: 630, alt: T.imagen.alt }] },
    twitter: { card: "summary_large_image", title, description: T.meta.descripcion, images: [ruta] },
  };
}

export default async function PaginaLigaMx({ searchParams }: { searchParams: Busqueda }) {
  const [datos, q] = await Promise.all([leerSimuladorFutbol("liga-mx"), searchParams]);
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
          {datos ? <SimuladorLigaMx datos={datos} inicial={uno(q.e) ?? null} /> : <p className="sm-vacio pt-vidrio">{T.vacio}</p>}
          <section className="sm-app pt-vidrio">
            <div><h2>{U.app.titulo}</h2><p>{U.app.texto}</p></div>
            <Tiendas />
          </section>
        </main>
        <Pie nota={T.nota} />
      </div>
    </div>
  );
}
