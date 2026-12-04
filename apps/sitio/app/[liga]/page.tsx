/**
 * La página pública de una liga · variante B («Juega aquí»). Seis rutas fijas —las de la v1—;
 * cualquier otra palabra es la 404. Se genera estática y se refresca cada dos minutos, sin
 * cookies. Sin tabla de jugadores (decidido: no se enseñan a quien no tiene cuenta); de Pronos,
 * solo su marcador en los partidos que ya empezaron. Sin escudos ni logotipos de liga.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { leerLiga } from "../../lib/liga-publica-datos";
import { LIGA as T } from "../../lib/liga-textos";
import { LIGAS_PUBLICAS, descripcionDeLiga, ligaDeRuta, nombreDeJornada, tituloDeLiga } from "../../lib/ligas-publicas";
import { Cabecera, FUENTES, Pie } from "../_sitio/Piezas";
import { JornadaJugable } from "./JornadaJugable";
import "../portada.css";
import "./liga.css";

export const revalidate = 120;
export const dynamicParams = false;
export const generateStaticParams = () => LIGAS_PUBLICAS.map((l) => ({ liga: l.ruta }));

type Props = { params: Promise<{ liga: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const liga = ligaDeRuta((await params).liga);
  if (!liga) return {};
  const datos = await leerLiga(liga.clave);
  const title = tituloDeLiga(liga, datos?.jornada ?? null);
  const description = descripcionDeLiga(liga, datos?.jornada ?? null, datos?.partidos.length ?? 0);
  return { title, description, alternates: { canonical: `/${liga.ruta}` }, openGraph: { title, description, type: "website", locale: "es_MX" } };
}

export default async function PaginaLiga({ params }: Props) {
  const liga = ligaDeRuta((await params).liga);
  if (!liga) notFound();
  const datos = await leerLiga(liga.clave);
  const jornada = nombreDeJornada(datos?.jornada ?? null);
  const americano = datos?.deporte === "americano";
  return (
    <div className={`pt ${FUENTES}`}>
      <div className="pt-dentro">
        <Cabecera />
        <main>
          <section className="lg-hero">
            <span className="pt-sello">{T.sello(liga.nombre, jornada)}</span>
            <h1><span className="lg-oculto">{T.h1Oculto(liga.nombre)}. </span>{T.titulo.antes}<b>{T.titulo.rosa}</b></h1>
            <p className="pt-sub">{T.sub(liga.conArticulo)}</p>
          </section>

          {datos && datos.partidos.length > 0
            ? <JornadaJugable clave={liga.clave} partidos={datos.partidos} tope={datos.marcador_max} conPasos={!americano} />
            : <p className="lg-vacia pt-vidrio">{T.vacia}</p>}

          <section className="pt-seccion">
            <h2>{T.cuenta.titulo}</h2>
            <ul className="pt-rejilla">
              {T.cuenta.piezas.map((p) => (
                <li key={p.clase} className="pt-vidrio pt-pieza">
                  <span className={`lg-mas ${p.clase}`}>{T.cuenta.mas1}</span>
                  <h3>{p.titulo(americano)}</h3>
                  <p>{p.texto(americano)}</p>
                </li>
              ))}
            </ul>
            <p className="pt-nota">{T.pronosNota} <Link className="lg-enlace" href="/reglas">{T.cuenta.reglas}</Link></p>
          </section>

          <nav className="lg-otras" aria-label={T.otras}>
            <h2>{T.otras}</h2>
            <ul>
              {LIGAS_PUBLICAS.map((l) => (
                <li key={l.ruta}>
                  {l.ruta === liga.ruta ? <span aria-current="page">{l.nombre}</span> : <Link href={`/${l.ruta}`}>{l.nombre}</Link>}
                </li>
              ))}
            </ul>
          </nav>
        </main>
        <Pie nota={T.pie(liga.conArticulo)} />
      </div>
    </div>
  );
}
