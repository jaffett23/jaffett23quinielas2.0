/**
 * Las páginas públicas por juego y liga, todas en una ruta: las seis de quiniela (variante B
 * «Juega aquí», direcciones de la v1) y, desde el 14 de diciembre de 2026, las cinco de Último en
 * pie y las cinco de Fantasy (artefacto 66). Cualquier otra palabra es la 404. Se generan
 * estáticas y se refrescan solas, sin cookies. Sin tabla de jugadores (no se enseñan a quien no
 * tiene cuenta), sin escudos ni logotipos de liga. Arriba, las pestañas de los juegos de la liga.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { leerFantasy, leerUep } from "../../lib/juegos-publicos-datos";
import { type PaginaJuego, PAGINAS_JUEGO, descripcionDeJuego, otrasDelJuego, paginaDeRuta, tituloDeJuego } from "../../lib/juegos-publicos";
import { JUEGOS_TEXTOS as TJ } from "../../lib/juegos-textos";
import { leerLiga } from "../../lib/liga-publica-datos";
import { LIGA as T } from "../../lib/liga-textos";
import { LIGAS_PUBLICAS, descripcionDeLiga, nombreDeJornada, tituloDeLiga } from "../../lib/ligas-publicas";
import { costoDe, onceDeLaJornada, puntosDe } from "../../lib/once-jornada";
import { Cabecera, FUENTES, Pie } from "../_sitio/Piezas";
import { ComoSeJuega } from "./ComoSeJuega";
import { ElegirUno } from "./ElegirUno";
import { JornadaJugable } from "./JornadaJugable";
import { OnceJornada } from "./OnceJornada";
import { Pestanas } from "./Pestanas";
import "../portada.css";
import "./liga.css";
import "./juegos.css";

// Dos minutos: lo que pide la más viva (quiniela y Último en pie). Fantasy pide sus datos cada diez.
export const revalidate = 120;
export const dynamicParams = false;
export const generateStaticParams = () => PAGINAS_JUEGO.map((p) => ({ liga: p.ruta }));

type Props = { params: Promise<{ liga: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = paginaDeRuta((await params).liga);
  if (!p) return {};
  let title: string, description: string;
  if (p.juego === "quiniela") {
    const datos = await leerLiga(p.liga.clave);
    title = tituloDeLiga(p.liga, datos?.jornada ?? null);
    description = descripcionDeLiga(p.liga, datos?.jornada ?? null, datos?.partidos.length ?? 0);
  } else {
    const j = p.juego === "ultimo-en-pie" ? (await leerUep(p.liga.clave))?.jornada : (await leerFantasy(p.liga.clave))?.abierta;
    title = tituloDeJuego(p, j ? { numero: j.numero, nombre: j.nombre, tipo: "regular" } : null);
    description = descripcionDeJuego(p);
  }
  return { title, description, alternates: { canonical: `/${p.ruta}` }, openGraph: { title, description, type: "website", locale: "es_MX" } };
}

function Otras({ pagina }: { pagina: PaginaJuego }) {
  const lista = pagina.juego === "quiniela" ? LIGAS_PUBLICAS.map((l) => ({ ruta: l.ruta, nombre: l.nombre })) : otrasDelJuego(pagina.juego).map((p) => ({ ruta: p.ruta, nombre: p.liga.nombre }));
  return (
    <nav className="lg-otras" aria-label={T.otras}>
      <h2>{T.otras}</h2>
      <ul>
        {lista.map((l) => (
          <li key={l.ruta}>{l.ruta === pagina.ruta ? <span aria-current="page">{l.nombre}</span> : <Link href={`/${l.ruta}`}>{l.nombre}</Link>}</li>
        ))}
      </ul>
    </nav>
  );
}

const CORAZON = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.4C1 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.6h2c.7-1.4 2.2-2.6 4.3-2.6 3.7 0 5.7 3.8 4.3 7.1C19.5 16.4 12 21 12 21Z" /></svg>;

async function Quiniela({ pagina }: { pagina: PaginaJuego }) {
  const liga = pagina.liga, datos = await leerLiga(liga.clave);
  const jornada = nombreDeJornada(datos?.jornada ?? null), americano = datos?.deporte === "americano";
  return (
    <>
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
    </>
  );
}

async function UltimoEnPie({ pagina }: { pagina: PaginaJuego }) {
  const liga = pagina.liga, datos = await leerUep(liga.clave);
  const jornada = nombreDeJornada(datos?.jornada ? { ...datos.jornada, tipo: "regular" } : null);
  const ed = datos?.edicion ? TJ.uep.edicion(datos.edicion.numero, datos.edicion.de, datos.edicion.primera, datos.edicion.ultima) : null;
  const vidas = datos?.vidas ?? 5;
  return (
    <>
      <section className="lg-hero">
        <span className="pt-sello">{TJ.uep.sello(liga.nombre, jornada)}</span>
        <h1><span className="lg-oculto">{TJ.uep.h1Oculto(liga.nombre)}. </span>{TJ.uep.titulo.antes}<b>{TJ.uep.titulo.rosa}</b></h1>
        <div className="jg-vidas" role="img" aria-label={TJ.uep.vidas(vidas)}>{Array.from({ length: vidas }, (_, i) => <span key={i}>{CORAZON}</span>)}</div>
        {ed ? <span className="jg-chip">{ed}</span> : null}
      </section>
      {datos && datos.partidos.length > 0 ? <ElegirUno datos={datos} /> : <p className="lg-vacia pt-vidrio">{TJ.uep.vacia}</p>}
      <ComoSeJuega juego="ultimo-en-pie" clave={liga.clave} />
    </>
  );
}

async function Fantasy({ pagina }: { pagina: PaginaJuego }) {
  const liga = pagina.liga, datos = await leerFantasy(liga.clave);
  const once = datos ? onceDeLaJornada(datos.jugadores, datos.reglas.por_equipo) : null;
  const mapa = datos ? new Map(datos.jugadores.map((j) => [j.id, j])) : null;
  const noCabia = once && mapa && datos ? costoDe(once.ids, mapa) > datos.reglas.presupuesto : true;
  const titulo = noCabia ? TJ.fantasy.titulo.noCabia : TJ.fantasy.titulo.siCabia;
  const ref = datos?.referencia?.nombre ?? datos?.abierta?.nombre ?? "";
  const abierta = datos?.abierta ? nombreDeJornada({ ...datos.abierta }) : null;
  // La fecha va escrita en Ciudad de México: la página es estática y el servidor no sabe dónde está nadie.
  const cuando = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short" }).format(new Date(iso));
  const arranca = datos?.abierta?.cierra_en && datos.referencia && !datos.referencia.de_esta_edicion;
  return (
    <>
      <section className="lg-hero">
        <span className="pt-sello">{TJ.fantasy.sello(liga.nombre, ref)}</span>
        <h1><span className="lg-oculto">{TJ.fantasy.h1Oculto(liga.conArticulo)}. </span>{titulo.antes}<b>{titulo.rosa}</b></h1>
        {datos?.abierta?.cierra_en ? <span className="jg-chip">{arranca ? TJ.fantasy.arranca(cuando(datos.abierta.cierra_en)) : TJ.fantasy.cierra(`${abierta ?? ""} · ${cuando(datos.abierta.cierra_en)}`)}</span> : null}
      </section>
      {datos && once && mapa && puntosDe(once, mapa) >= 0 ? <OnceJornada datos={datos} inicial={once} abierta={abierta} /> : <p className="lg-vacia pt-vidrio">{TJ.fantasy.vacia}</p>}
      <ComoSeJuega juego="fantasy" clave={liga.clave} />
    </>
  );
}

export default async function PaginaJuego({ params }: Props) {
  const pagina = paginaDeRuta((await params).liga);
  if (!pagina) notFound();
  return (
    <div className={`pt ${FUENTES}`}>
      <div className="pt-dentro">
        <Cabecera />
        <main>
          <Pestanas clave={pagina.liga.clave} actual={pagina.juego} />
          {pagina.juego === "quiniela" ? <Quiniela pagina={pagina} /> : pagina.juego === "ultimo-en-pie" ? <UltimoEnPie pagina={pagina} /> : <Fantasy pagina={pagina} />}
          <Otras pagina={pagina} />
        </main>
        <Pie nota={pagina.juego === "quiniela" ? T.pie(pagina.liga.conArticulo) : TJ.pie(pagina.liga.conArticulo)} />
      </div>
    </div>
  );
}
