"use client";
/**
 * Fantasy · C «El once de la jornada» (artefacto 66, elegida el 14 dic 2026). Abre con el once
 * que más sumó en la jornada de referencia, su costo y sus puntos con capitán; se toca a uno para
 * cambiarlo por otro de su posición (sin pasar el tope por equipo) o hacerlo capitán, hasta que
 * quepa en el presupuesto. Es de PRÁCTICA: no llega a ninguna cuenta. Las reglas viven en
 * lib/once-jornada.ts, con pruebas.
 */
import { useMemo, useState } from "react";
import type { DatosFantasy } from "../../lib/juegos-publicos-datos";
import { JUEGOS_TEXTOS } from "../../lib/juegos-textos";
import { type Once, cambiar, costoDe, opcionesPara, puntosDe } from "../../lib/once-jornada";
import { Tiendas } from "../_sitio/Piezas";
import { Prenda } from "../_sitio/Prenda";

const T = JUEGOS_TEXTOS.fantasy;
const LINEAS = ["DEL", "MED", "DEF", "POR"] as const;
/** En la hoja, los primeros de la posición: con 30 hay de sobra para bajar el costo. */
const OPCIONES = 30;
const fmt = (n: number) => n.toLocaleString("es-MX", { minimumFractionDigits: n % 1 ? 1 : 0, maximumFractionDigits: 1 });
const corto = (nombre: string) => nombre.replace(/^[^\s.]{1,3}\.\s+/, "");

export function OnceJornada({ datos, inicial, abierta }: { datos: DatosFantasy; inicial: Once; abierta: string | null }) {
  const mapa = useMemo(() => new Map(datos.jugadores.map((j) => [j.id, j])), [datos.jugadores]);
  const tope = datos.reglas.presupuesto, porEquipo = datos.reglas.por_equipo;
  const [once, setOnce] = useState<Once>(inicial);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [mejor, setMejor] = useState<number | null>(null);

  const costo = costoDe(once.ids, mapa), puntos = puntosDe(once, mapa), cabe = costo <= tope;
  const poner = (o: Once) => {
    setOnce(o); setAbierto(null);
    const c = costoDe(o.ids, mapa), p = puntosDe(o, mapa);
    if (c <= tope) setMejor((m) => (m === null || p > m ? p : m));
  };
  const equipo = (id: number) => datos.equipos[mapa.get(id)!.eq];
  const sel = abierto !== null ? mapa.get(abierto) : null;
  const opciones = abierto !== null ? opcionesPara(once, abierto, datos.jugadores, porEquipo).slice(0, OPCIONES) : [];

  return (
    <>
      <div className="jg-puntos">
        <div><small>{T.suma(corto(mapa.get(once.capitan)!.nombre))}</small><b>{puntos}</b></div>
        <div className="jg-cuesta"><small>{T.cuesta}</small><b className={cabe ? "bien" : "mal"}>{fmt(costo)}</b></div>
      </div>
      <div className="jg-cancha">
        {LINEAS.map((pos) => (
          <div key={pos} className="jg-linea">
            {once.ids.filter((id) => mapa.get(id)!.pos === pos).map((id) => {
              const j = mapa.get(id)!, e = equipo(id);
              return (
                <button key={id} type="button" className={`jg-ju${abierto === id ? " abierto" : ""}`} aria-label={`${j.nombre} · ${fmt(j.precio)}`} onClick={() => setAbierto(abierto === id ? null : id)}>
                  {id === once.capitan ? <span className="jg-cap">C</span> : null}
                  {e ? <Prenda e={e} tamano={40} /> : null}
                  <span className="jg-nm">{corto(j.nombre)}</span>
                  <span className="jg-pr">{fmt(j.precio)}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="jg-nota">
        {datos.referencia && !datos.referencia.de_esta_edicion ? T.referenciaOtra(datos.referencia.nombre, datos.referencia.temporada) : datos.referencia ? T.referencia(datos.referencia.nombre) : null}
      </p>
      {sel ? (
        <div className="jg-hoja" role="dialog" aria-label={T.hoja.titulo[sel.pos]}>
          <div className="jg-hoja-cab">
            <b>{T.hoja.titulo[sel.pos]}</b>
            <span>
              {sel.id !== once.capitan ? <button type="button" onClick={() => poner({ ...once, capitan: sel.id })}>{T.hoja.capitan}</button> : <em>{T.hoja.esCapitan}</em>}
              <button type="button" onClick={() => setAbierto(null)}>{T.hoja.cerrar}</button>
            </span>
          </div>
          <ul className="jg-lista">
            {opciones.map((o) => {
              const e = datos.equipos[o.eq];
              return (
                <li key={o.id}>
                  <button type="button" className="jg-jr" onClick={() => poner(cambiar(once, sel.id, o.id, mapa))}>
                    {e ? <Prenda e={e} /> : <span />}
                    <span className="jg-jr-nm">{o.nombre}<small>{e?.nombre ?? ""}</small></span>
                    <span className="jg-jr-pts">{o.puntos === null ? T.hoja.sinPuntos : T.pts(o.puntos)}</span>
                    <span className="jg-jr-pre">{fmt(o.precio)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <div className="pt-vidrio jg-barra">
        <div aria-live="polite">
          <b>{cabe ? T.barra.cabe(puntos) + (mejor !== null && mejor > puntos ? T.barra.tuMejor(mejor) : "") : T.barra.tePasas(fmt(costo - tope))}</b>
          <span>{cabe ? (abierta ? T.barra.cabeBaja(abierta) : T.barra.cabeBajaSin) : T.barra.tePasasBaja}</span>
        </div>
        <Tiendas />
      </div>
      {once.ids.join() !== inicial.ids.join() || once.capitan !== inicial.capitan
        ? <p className="jg-volver"><button type="button" onClick={() => { setOnce(inicial); setAbierto(null); }}>{T.volver}</button></p> : null}
    </>
  );
}
