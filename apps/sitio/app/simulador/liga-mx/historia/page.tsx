/**
 * /simulador/liga-mx/historia?e=…: la historia de Instagram de un escenario de la Liguilla, con
 * su botón. La abre la app en la hoja de Safari mientras llega expo-sharing con la próxima
 * compilación: ahí «Compartir imagen» entrega el PNG a Instagram, WhatsApp o Fotos.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { SIMULADOR as N, SIMULADOR_MX as T, SIMULADOR_UCL as U } from "../../../../lib/simulador-textos";
import { FUENTES } from "../../../_sitio/Piezas";
import { rutaHistoria } from "../../../../lib/simulador-historia";
import { CompartirHistoria } from "../../nfl/CompartirHistoria";
import "../../../portada.css";
import "../../nfl/simulador.css";

type Busqueda = Promise<{ [k: string]: string | string[] | undefined }>;

export const metadata: Metadata = { title: T.historia.meta, robots: { index: false, follow: false } };

export default async function PaginaHistoria({ searchParams }: { searchParams: Busqueda }) {
  const q = await searchParams;
  const e = typeof q.e === "string" ? q.e.slice(0, 400) : null;
  const volver = e ? `/simulador/liga-mx?e=${encodeURIComponent(e)}` : "/simulador/liga-mx";
  return (
    <div className={`sh ${FUENTES}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- es la imagen misma que se comparte */}
      <img className="sh-img" src={rutaHistoria(e, "liga-mx")} width={1080} height={1920} alt={T.historia.meta} />
      <div className="sh-acciones">
        <CompartirHistoria codigo={e} liga="liga-mx" archivo={T.historia.archivo} titulo={T.historia.meta} clase="sm-btn sh-prim" texto={N.historia.compartir} />
        <p>{N.historia.guardar}</p>
        <Link href={volver} className="sh-volver">{U.imagen.url}</Link>
      </div>
    </div>
  );
}
