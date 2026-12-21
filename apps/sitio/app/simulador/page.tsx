/**
 * El índice de los simuladores (pedido de Braulio, 14 de diciembre de 2026): una tarjeta por
 * liga. La NFL está viva y enseña quiénes siguen en la pelea según la simulación guardada (072);
 * las demás salen apagadas y sin enlace hasta que se construyan (docs/etapa-6/65-simuladores-
 * ligas-paso-1.md). Sin cuenta. Los textos, en lib/simulador-textos.ts.
 */
import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { semanaActual } from "@jaffett23/reglas";
import { leerSimulador, leerSimuladorFutbol } from "../../lib/simulador-datos";
import { SIMULADORES as T } from "../../lib/simulador-textos";
import { Cabecera, FUENTES, Pie } from "../_sitio/Piezas";
import { Casco } from "./nfl/Casco";
import { Prenda } from "../_sitio/Prenda";
import "../portada.css";
import "./simulador.css";

export const metadata: Metadata = {
  title: T.meta.titulo,
  description: T.meta.descripcion,
  alternates: { canonical: "/simulador" },
  openGraph: { title: T.meta.titulo, description: T.meta.descripcion, type: "website", locale: "es_MX", images: [{ url: "/simulador/nfl/imagen", width: 1200, height: 630 }] },
};

/** Los que de verdad están en juego: ni seguros ni fuera. Los seis más cerca de la raya. */
const PELEA = 6;

export default async function Simuladores() {
  const [datos, ucl, mx] = await Promise.all([leerSimulador(), leerSimuladorFutbol("champions"), leerSimuladorFutbol("liga-mx")]);
  const futbol = { champions: ucl, "liga-mx": mx } as Record<string, typeof ucl>;
  const sim = datos?.simulacion;
  const pendientes = sim?.pendientes.length ?? 0;
  const semana = sim ? semanaActual(sim.pendientes) : null;
  const pelea = sim && datos
    ? datos.equipos
        .map((e) => ({ e, p: sim.equipos[e.id]?.playoffs ?? 0 }))
        .filter((x) => x.p > 0.02 && x.p < 0.98)
        .sort((a, b) => Math.abs(a.p - 0.5) - Math.abs(b.p - 0.5))
        .slice(0, PELEA)
        .sort((a, b) => b.p - a.p)
    : [];

  return (
    <div className={`pt ${FUENTES}`}>
      <div className="pt-dentro">
        <Cabecera />
        <main>
          <section className="sx-hero">
            <span className="pt-sello">{T.sello}</span>
            <h1>{T.titulo.antes}<b>{T.titulo.rosa}</b></h1>
            <p className="pt-sub">{T.sub}</p>
          </section>

          <ul className="sx-rejilla">
            {T.ligas.map((l) => {
              const f = futbol[l.clave];
              if (f && f.simulacion.pendientes.length > 0) {
                // Champions y Liga MX: los seis con más probabilidad de ser campeón.
                const favoritos = f.equipos.map((e) => ({ e, p: f.simulacion.equipos[e.id]?.campeon ?? 0 })).sort((a, b) => b.p - a.p).slice(0, PELEA);
                const jornadaF = f.simulacion.pendientes[0]?.jornada ?? null;
                return (
                  <li key={l.clave} className="sx-liga viva">
                    <Link href={l.ruta!} className="sx-enlace">
                      <div className="sx-cab">
                        <h2>{l.nombre}</h2>
                        <span className="pt-sello">{jornadaF ? T.jornada(jornadaF) : f.temporada}</span>
                      </div>
                      <p>{l.que} · {T.porJugar(f.simulacion.pendientes.length)}</p>
                      <div className="sx-pelea">
                        <small>{T.favoritos}</small>
                        <ol>
                          {favoritos.map(({ e, p }) => (
                            <li key={e.id} style={{ "--p": `${Math.round(p * 100)}%` } as CSSProperties}>
                              <Prenda e={e} tamano={26} />
                              <span>{e.corto}</span>
                              <i aria-hidden="true" className="sin-raya" />
                              <b>{Math.round(p * 100)} %</b>
                            </li>
                          ))}
                        </ol>
                      </div>
                      <span className="sx-abrir">{T.abrir}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                    </Link>
                  </li>
                );
              }
              const viva = l.ruta && l.clave === "nfl" && datos && pendientes > 0;
              if (!viva) {
                return (
                  <li key={l.clave} className="sx-liga apagada" aria-disabled="true">
                    <div className="sx-cab"><h2>{l.nombre}</h2><span className="sx-pronto">{T.enPreparacion}</span></div>
                    <p>{l.que}</p>
                  </li>
                );
              }
              return (
                <li key={l.clave} className="sx-liga viva">
                  <Link href={l.ruta!} className="sx-enlace">
                    <div className="sx-cab">
                      <h2>{l.nombre}</h2>
                      <span className="pt-sello">{semana ? T.semana(semana) : datos!.temporada}</span>
                    </div>
                    <p>{l.que} · {T.porJugar(pendientes)}</p>
                    {pelea.length ? (
                      <div className="sx-pelea">
                        <small>{T.enLaPelea}</small>
                        <ol>
                          {pelea.map(({ e, p }) => (
                            <li key={e.id} style={{ "--p": `${Math.round(p * 100)}%` } as CSSProperties}>
                              <Casco e={e} tamano={26} />
                              <span>{e.corto}</span>
                              <i aria-hidden="true" />
                              <b>{Math.round(p * 100)} %</b>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ) : null}
                    <span className="sx-abrir">{T.abrir}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </main>
        <Pie nota={T.nota} />
      </div>
    </div>
  );
}
