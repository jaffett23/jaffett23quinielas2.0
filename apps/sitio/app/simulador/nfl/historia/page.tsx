/**
 * /simulador/nfl/historia?e=…: la historia de Instagram de un escenario, con su botón. La abre la
 * app (D2, 18 dic 2026) en la hoja de Safari mientras llega expo-sharing con la próxima
 * compilación: ahí «Compartir imagen» entrega el PNG a Instagram, WhatsApp o Fotos.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { SIMULADOR as T } from "../../../../lib/simulador-textos";
import { FUENTES } from "../../../_sitio/Piezas";
import { rutaHistoria } from "../../../../lib/simulador-historia";
import { CompartirHistoria } from "../CompartirHistoria";
import "../../../portada.css";
import "../simulador.css";

type Busqueda = Promise<{ [k: string]: string | string[] | undefined }>;

export const metadata: Metadata = { title: T.historia.meta, robots: { index: false, follow: false } };

export default async function PaginaHistoria({ searchParams }: { searchParams: Busqueda }) {
  const q = await searchParams;
  const e = typeof q.e === "string" ? q.e.slice(0, 400) : null;
  const volver = e ? `/simulador/nfl?e=${encodeURIComponent(e)}` : "/simulador/nfl";
  return (
    <div className={`sh ${FUENTES}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- es la imagen misma que se comparte */}
      <img className="sh-img" src={rutaHistoria(e)} width={1080} height={1920} alt={T.historia.meta} />
      <div className="sh-acciones">
        <CompartirHistoria codigo={e} clase="sm-btn sh-prim" texto={T.historia.compartir} />
        <p>{T.historia.guardar}</p>
        <Link href={volver} className="sh-volver">{T.imagen.url}</Link>
      </div>
    </div>
  );
}
