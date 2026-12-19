"use client";
/**
 * El simulador en el navegador (variante B «Llave al centro»). Las mismas reglas que la app
 * (@jaffett23/reglas, simulador-nfl.ts): cada partido lo decides tú o, si no, Fuerza 23; la
 * siembra lleva los desempates oficiales. El escenario se escribe en la dirección (`?e=`) a
 * cada cambio: copiar la barra del navegador ya es compartir. Nada llega a la base.
 */
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import {
  EMPATE, codificarEscenario, equiposConConferencia, escenarioVacio, horasPorConfirmar, leerEscenario, numeroSemana,
  porcentajeTexto, resolverSimulador, semanaActual, tocar, tocarCruce, marcaTexto,
  type Conferencia, type Cruce, type EquipoSimulador, type Escenario,
} from "@jaffett23/reglas";
import type { SimuladorWeb as Datos } from "../../../lib/simulador-datos";
import { SIMULADOR as T } from "../../../lib/simulador-textos";
import { Casco, pintura } from "./Casco";
import { CompartirHistoria } from "./CompartirHistoria";
import { LlaveVertical } from "./LlaveVertical";

type Equipos = Record<string, EquipoSimulador>;
const tinte = (e: EquipoSimulador | undefined) => { const p = pintura(e); return { "--c": p.fondo, "--k": p.tinta } as CSSProperties; };

function useHora() {
  const [listo, setListo] = useState(false);
  useEffect(() => setListo(true), []);
  const f = useMemo(() => (listo ? new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : null), [listo]);
  return (iso: string) => (f ? f.format(new Date(iso)).replace(/[.,]/g, "") : "");
}

export function SimuladorWeb({ datos, inicial }: { datos: Datos; inicial: string | null }) {
  const sim = datos.simulacion;
  const equipos = useMemo<Equipos>(() => Object.fromEntries(datos.equipos.map((x) => [x.id, x])), [datos.equipos]);
  const nfl = useMemo(() => equiposConConferencia(datos.equipos), [datos.equipos]);
  const [esc, setEsc] = useState<Escenario>(() => leerEscenario(inicial, sim.pendientes));
  const r = useMemo(() => resolverSimulador(nfl, sim, esc), [nfl, sim, esc]);
  const semanas = useMemo(() => [...new Set(sim.pendientes.map((p) => numeroSemana(p.nombre)))].filter(Boolean).sort((a, b) => a - b), [sim.pendientes]);
  const [semana, setSemana] = useState<number | null>(() => semanaActual(sim.pendientes));
  const [panel, setPanel] = useState(false);
  const [mio, setMio] = useState<string>("");
  const [copiado, setCopiado] = useState<string | null>(null);
  const hora = useHora();
  const tocado = useRef(false);
  const porConfirmar = useMemo(() => horasPorConfirmar(sim.pendientes.map((p) => ({ partido_id: p.partido, inicia_en: p.inicia_en, estatus: "programado" })), Date.parse(datos.actualizado_en)), [sim.pendientes, datos.actualizado_en]);
  const codigo = useMemo(() => codificarEscenario(sim.pendientes, r), [sim.pendientes, r]);

  // La dirección siempre es el escenario: después del primer cambio, sin llenar el historial.
  useEffect(() => {
    if (!tocado.current) return;
    const u = new URL(window.location.href);
    u.searchParams.set("e", codigo);
    window.history.replaceState(null, "", u.toString());
  }, [codigo]);
  const cambiar = (f: (x: Escenario) => Escenario) => { tocado.current = true; setCopiado(null); setEsc(f); };

  const enlace = (v: "llave" | "equipo") => {
    const u = new URL("/simulador/nfl", window.location.origin);
    u.searchParams.set("e", codigo);
    if (v === "equipo" && mio) { u.searchParams.set("v", "equipo"); u.searchParams.set("t", mio); }
    return u.toString();
  };
  const compartir = async (v: "llave" | "equipo") => {
    const url = enlace(v);
    if (navigator.share) { try { await navigator.share({ title: T.meta.tituloEscenario, url }); return; } catch { /* cancelado: se copia */ } }
    try { await navigator.clipboard.writeText(url); setCopiado(url); } catch { setCopiado(url); }
  };

  const cruces = useMemo(() => Object.fromEntries(r.llave.cruces.map((c) => [c.clave, c])), [r.llave]);
  const lugar = (c: Conferencia, id: string) => r.siembra[c].sembrados.indexOf(id) + 1;

  const caja = (c: Cruce | undefined, conf: Conferencia | null, llave?: string) => {
    if (!c) return null;
    const lado = (id: string, l: "local" | "visita") => {
      const gana = c.ganador === id;
      return (
        <button type="button" className={`sm-eq${gana ? " gana" : ""}`} style={gana ? tinte(equipos[id]) : undefined} aria-pressed={gana}
          aria-label={T.gana(equipos[id]?.nombre ?? id)} onClick={() => cambiar((x) => tocarCruce(x, c.clave, l))}>
          {conf ? <i>{lugar(conf, id)}</i> : null}
          <Casco e={equipos[id]} tamano={22} />
          <span>{equipos[id]?.corto ?? id}</span>
        </button>
      );
    };
    return <div key={llave} className={`sm-cruce${esc.llave[c.clave] ? " tuyo" : ""}`}>{lado(c.local, "local")}{lado(c.visita, "visita")}</div>;
  };

  const columna = (conf: Conferencia, ronda: "c" | "d" | "f") => {
    const claves = ronda === "c" ? [1, 2, 3].map((i) => `${conf}-c${i}`) : ronda === "d" ? [`${conf}-d1`, `${conf}-d2`] : [`${conf}-f`];
    const uno = r.siembra[conf].sembrados[0];
    return (
      <div className={`sm-col sm-${ronda}`}>
        <h3>{conf} · {ronda === "c" ? T.rondas.comodines : ronda === "d" ? T.rondas.divisional : T.rondas.conferencia}</h3>
        {ronda === "c" && uno ? <div className="sm-bye"><i>1</i><Casco e={equipos[uno]} tamano={22} /><span>{equipos[uno]?.corto}</span><em>{T.descansa}</em></div> : null}
        {claves.map((k) => caja(cruces[k], conf, k))}
      </div>
    );
  };
  const sb = cruces.sb;
  const campeon = equipos[r.llave.campeon];

  const indices = semana == null ? [] : sim.pendientes.flatMap((p, i) => (numeroSemana(p.nombre) === semana ? [i] : []));
  const largo = useRef<number | null>(null), fueLargo = useRef(false);

  return (
    <div className="sm">
      <div className="sm-barra">
        <button type="button" className="sm-btn sec" onClick={() => cambiar(() => escenarioVacio())} disabled={!Object.keys(esc.partidos).length && !Object.keys(esc.llave).length}>{T.limpiar}</button>
        <button type="button" className="sm-btn prim" onClick={() => setPanel((v) => !v)} aria-expanded={panel}>{T.compartir}</button>
      </div>
      {panel ? (
        <div className="sm-panel pt-vidrio">
          <button type="button" className="sm-btn osc" onClick={() => void compartir("llave")}>{T.laLlave}</button>
          <CompartirHistoria codigo={codigo} clase="sm-btn sm-historia" />
          <div className="sm-mio">
            <select value={mio} onChange={(ev) => setMio(ev.target.value)} aria-label={T.elige}>
              <option value="">{T.elige}</option>
              {[...datos.equipos].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select>
            <button type="button" className="sm-btn osc" disabled={!mio} onClick={() => void compartir("equipo")}>{T.miEquipo}</button>
          </div>
          {copiado ? <p className="sm-copiado"><b>{T.copiado}</b> <span>{copiado}</span> <a href={`/simulador/nfl/imagen?${new URL(copiado).searchParams.toString()}`} target="_blank" rel="noopener">{T.verImagen}</a></p> : null}
        </div>
      ) : null}

      <div className="sm-llave" ref={(el) => { if (el && !el.dataset.centrado) { el.dataset.centrado = "1"; el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; } }}>
        {columna("AFC", "c")}{columna("AFC", "d")}{columna("AFC", "f")}
        <div className="sm-col sm-sb">
          <h3>{T.rondas.super_bowl}</h3>
          {sb ? caja(sb, null) : null}
          {campeon ? (
            <div className="sm-campeon" style={tinte(campeon)}>
              <Casco e={campeon} tamano={72} />
              <b>{campeon.nombre}</b>
              <small>{T.campeon}</small>
            </div>
          ) : null}
        </div>
        {columna("NFC", "f")}{columna("NFC", "d")}{columna("NFC", "c")}
      </div>

      <LlaveVertical llave={r.llave} siembra={r.siembra} equipos={equipos} elegidos={esc.llave} alTocar={(clave, lado) => cambiar((x) => tocarCruce(x, clave, lado))} />

      {semanas.length ? (
        <section className="sm-semana">
          <div className="sm-chips" role="tablist">
            {semanas.map((s) => {
              const n = sim.pendientes.filter((p) => numeroSemana(p.nombre) === s && esc.partidos[p.partido] != null).length;
              return (
                <button type="button" role="tab" key={s} aria-selected={s === semana} onClick={() => setSemana(s)}>
                  {T.semana(s)}{n ? <small>{T.tuyos(n)}</small> : null}
                </button>
              );
            })}
          </div>
          <div className="sm-lista">
            {indices.map((i) => {
              const p = sim.pendientes[i]!;
              const d = r.decisiones[p.partido]!;
              const prob = Math.round((p.prob >= 0.5 ? p.prob : 1 - p.prob) * 100);
              const lado = (id: string, local: boolean) => {
                const gana = d.ganador === id;
                return (
                  <button type="button" className={`${gana ? "gana" : ""}${gana && d.fuente === "tu" ? " tuyo" : ""}`} style={gana ? tinte(equipos[id]) : undefined}
                    aria-pressed={gana} aria-label={T.gana(equipos[id]?.nombre ?? id)}
                    onPointerDown={() => { fueLargo.current = false; largo.current = window.setTimeout(() => { fueLargo.current = true; cambiar((x) => tocar(x, p.partido, EMPATE)); }, 450); }}
                    onPointerUp={() => { if (largo.current) clearTimeout(largo.current); }}
                    onPointerLeave={() => { if (largo.current) clearTimeout(largo.current); }}
                    onContextMenu={(ev) => ev.preventDefault()}
                    onClick={() => { if (fueLargo.current) { fueLargo.current = false; return; } cambiar((x) => tocar(x, p.partido, id)); }}>
                    <Casco e={equipos[id]} tamano={30} volteado={!local} />
                    <span><b>{equipos[id]?.corto ?? id}</b><small>{local ? T.local : T.visita} · {marcaTexto(r.siembra.registros[id])}</small></span>
                  </button>
                );
              };
              return (
                <div key={p.partido} className="sm-partido">
                  <div className={`sm-fila${d.ganador == null ? " empate" : ""}`}>
                    {lado(p.visita, false)}{lado(p.local, true)}
                    <span className="sm-hora">{d.ganador == null ? T.empate : porConfirmar.has(p.partido) ? T.porConfirmar : hora(p.inicia_en)}</span>
                  </div>
                  <div className="sm-fuente"><span>{d.fuente === "tu" ? T.tu : T.fuerza(prob)}</span><span>{equipos[p.visita]?.abrev} @ {equipos[p.local]?.abrev}</span></div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="sm-siembras">
        {(["AFC", "NFC"] as const).map((c) => (
          <div key={c} className="pt-vidrio sm-conf">
            <h3>{c}</h3>
            {[...r.siembra[c].sembrados, ...r.siembra[c].fuera].slice(0, 10).map((id, k) => (
              <div key={id} className={`sm-sem${k === 7 ? " corte" : ""}`}>
                <i>{k < 7 ? k + 1 : ""}</i><Casco e={equipos[id]} tamano={20} /><span>{equipos[id]?.corto}</span>
                <small>{marcaTexto(r.siembra.registros[id])}</small><b>{porcentajeTexto(sim.equipos[id]?.playoffs)}</b>
              </div>
            ))}
          </div>
        ))}
        <p className="sm-nota">{T.clasifica(sim.vueltas.toLocaleString("es-MX"))}</p>
      </section>
    </div>
  );
}
