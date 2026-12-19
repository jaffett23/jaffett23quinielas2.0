"use client";
/**
 * La llave en un teléfono · artefacto 76, variante C «Árbol vertical» (elegida el 18 de diciembre
 * de 2026, 17:58 CDMX). La AFC cae hacia el Super Bowl, al centro, y la NFC sube hacia él. Cada
 * línea lleva el color del equipo que avanza y sale del cruce que ganó (`origenesLlave`), así que
 * la re-siembra se lee sola. Debajo de 760 px sustituye a las siete columnas.
 */
import { type CSSProperties, Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { origenesLlave, type Conferencia, type Cruce, type EquipoSimulador, type LadoCruce, type LlaveNfl, type SiembraNfl } from "@jaffett23/reglas";
import { SIMULADOR as T } from "../../../lib/simulador-textos";
import { Casco, pintura } from "./Casco";

type Equipos = Record<string, EquipoSimulador>;
type Props = { llave: LlaveNfl; siembra: SiembraNfl; equipos: Equipos; elegidos: Record<string, LadoCruce>; alTocar: (clave: string, lado: LadoCruce) => void };
const tinte = (e: EquipoSimulador | undefined) => { const p = pintura(e); return { "--c": p.fondo, "--k": p.tinta } as CSSProperties; };

export function LlaveVertical({ llave, siembra, equipos, elegidos, alTocar }: Props) {
  const cruces = useMemo<Record<string, Cruce>>(() => Object.fromEntries(llave.cruces.map((c) => [c.clave, c])), [llave]);
  const origenes = useMemo(() => origenesLlave(llave), [llave]);
  const lienzo = useRef<HTMLDivElement>(null);
  const [trazos, setTrazos] = useState<{ d: string; color: string }[]>([]);

  // Las líneas se miden en el navegador: del borde del cruce de origen al renglón del equipo.
  useLayoutEffect(() => {
    const raiz = lienzo.current;
    if (!raiz) return;
    const medir = () => {
      const r0 = raiz.getBoundingClientRect();
      const salida: { d: string; color: string }[] = [];
      for (const [clave, o] of Object.entries(origenes)) {
        for (const [id, de] of Object.entries(o)) {
          const a = raiz.querySelector(`[data-k="${de}"]`)?.getBoundingClientRect();
          const b = raiz.querySelector(`[data-k="${clave}"] [data-t="${id}"]`)?.getBoundingClientRect();
          if (!a || !b || !a.width) continue;
          const baja = b.top > a.top;
          const x1 = a.left + a.width / 2 - r0.left, y1 = (baja ? a.bottom : a.top) - r0.top;
          const x2 = b.left + b.width / 2 - r0.left, y2 = (baja ? b.top : b.bottom) - r0.top;
          const ym = (y1 + y2) / 2;
          salida.push({ d: `M${x1.toFixed(1)} ${y1.toFixed(1)}V${ym.toFixed(1)}H${x2.toFixed(1)}V${y2.toFixed(1)}`, color: pintura(equipos[id]).fondo });
        }
      }
      setTrazos(salida);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(raiz);
    return () => ro.disconnect();
  }, [origenes, equipos]);

  const lugar = (conf: Conferencia, id: string) => siembra[conf].sembrados.indexOf(id) + 1;
  const caja = (c: Cruce | undefined, conf: Conferencia | null, corto: boolean) => {
    if (!c) return null;
    const lado = (id: string, l: LadoCruce) => {
      const gana = c.ganador === id;
      return (
        <button type="button" data-t={id} className={`lv-eq${gana ? " gana" : ""}`} style={gana ? tinte(equipos[id]) : undefined} aria-pressed={gana}
          aria-label={T.gana(equipos[id]?.nombre ?? id)} onClick={() => alTocar(c.clave, l)}>
          {conf ? <i>{lugar(conf, id)}</i> : null}
          <Casco e={equipos[id]} tamano={corto ? 18 : 20} />
          <span>{corto ? equipos[id]?.abrev : equipos[id]?.corto ?? id}</span>
        </button>
      );
    };
    return <div key={c.clave} data-k={c.clave} className={`lv-cruce${elegidos[c.clave] ? " tuyo" : ""}`}>{lado(c.local, "local")}{lado(c.visita, "visita")}</div>;
  };
  const descanso = (conf: Conferencia) => {
    const uno = siembra[conf].sembrados[0];
    return uno ? <div data-k={`${conf}-bye`} className="lv-bye"><Casco e={equipos[uno]} tamano={18} /><span>{equipos[uno]?.abrev}</span><em>{T.descansa}</em></div> : null;
  };
  const rotulo = (conf: Conferencia, ronda: string) => <p className="lv-rot"><b>{conf} · {ronda}</b></p>;
  const comodines = (conf: Conferencia) => (
    <Fragment key={`${conf}-c`}>{rotulo(conf, T.rondas.comodines)}<div className="lv-fila c">{descanso(conf)}{[1, 2, 3].map((i) => caja(cruces[`${conf}-c${i}`], conf, true))}</div></Fragment>
  );
  const divisional = (conf: Conferencia) => (
    <Fragment key={`${conf}-d`}>{rotulo(conf, T.rondas.divisional)}<div className="lv-fila d">{caja(cruces[`${conf}-d1`], conf, false)}{caja(cruces[`${conf}-d2`], conf, false)}</div></Fragment>
  );
  const campeonato = (conf: Conferencia) => (
    <Fragment key={`${conf}-f`}>{rotulo(conf, T.rondas.conferencia)}<div className="lv-fila f">{caja(cruces[`${conf}-f`], conf, false)}</div></Fragment>
  );
  const campeon = equipos[llave.campeon];

  return (
    <div className="lv" ref={lienzo}>
      <svg className="lv-lineas" aria-hidden="true">
        {trazos.map((t, i) => <path key={i} d={t.d} stroke={t.color} />)}
      </svg>
      {comodines("AFC")}{divisional("AFC")}{campeonato("AFC")}
      <div className="lv-sb">
        <p>{T.rondas.super_bowl}</p>
        {caja(cruces.sb, null, false)}
        {campeon ? (
          <div className="sm-campeon lv-campeon" style={tinte(campeon)}>
            <Casco e={campeon} tamano={44} />
            <b>{campeon.nombre}</b>
            <small>{T.campeon}</small>
          </div>
        ) : null}
      </div>
      {campeonato("NFC")}{divisional("NFC")}{comodines("NFC")}
    </div>
  );
}
