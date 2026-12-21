"use client";
/**
 * El simulador de la Liga MX en el navegador (paso 5, 21 de diciembre de 2026). Lo elegido en el
 * artefacto 68: fila A «Mitades con centro» y Liguilla A «Se reordena» (cuartos 1–8, 2–7, 3–6,
 * 4–5; semis con re-siembra; la frase dice cómo quedaron). Las reglas, en @jaffett23/reglas
 * (resolverLigaMx), las mismas de la app. El escenario se escribe en `?e=` a cada cambio.
 */
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import {
  CLAVES_LIGUILLA, codificarFutbol, escenarioFutbolVacio, leerFutbol, resolverLigaMx, tocarFutbol, tocarSerie,
  type EscenarioFutbol, type LadoSerie, type ResultadoFutbol, type SerieResuelta,
} from "@jaffett23/reglas";
import type { EquipoFutbolWeb, SimuladorFutbolWeb } from "../../../lib/simulador-datos";
import { SIMULADOR as N, SIMULADOR_MX as T, SIMULADOR_UCL as U } from "../../../lib/simulador-textos";
import { Prenda } from "../../_sitio/Prenda";
import { pintura } from "../nfl/Casco";
import { CompartirHistoria } from "../nfl/CompartirHistoria";

type Equipos = Record<string, EquipoFutbolWeb>;
const tinte = (e: EquipoFutbolWeb | undefined) => { const p = pintura(e); return { "--c": p.fondo, "--k": p.tinta } as CSSProperties; };
const pct = (x: number) => `${Math.round(x * 100)} %`;

export function SimuladorLigaMx({ datos, inicial }: { datos: SimuladorFutbolWeb; inicial: string | null }) {
  const sim = datos.simulacion;
  const equipos = useMemo<Equipos>(() => Object.fromEntries(datos.equipos.map((x) => [x.id, x])), [datos.equipos]);
  const ids = useMemo(() => datos.equipos.map((x) => x.id), [datos.equipos]);
  const [esc, setEsc] = useState<EscenarioFutbol>(() => leerFutbol(inicial, sim.pendientes, CLAVES_LIGUILLA));
  const r = useMemo(() => resolverLigaMx(ids, sim, esc), [ids, sim, esc]);
  const jornadas = useMemo(() => [...new Set(sim.pendientes.map((p) => p.jornada))].sort((a, b) => a - b), [sim.pendientes]);
  const [jornada, setJornada] = useState<number | null>(jornadas[0] ?? null);
  const [copiado, setCopiado] = useState(false);
  const tocado = useRef(false);
  const codigo = useMemo(() => codificarFutbol(sim.pendientes, esc, CLAVES_LIGUILLA), [sim.pendientes, esc]);

  useEffect(() => {
    if (!tocado.current) return;
    const u = new URL(window.location.href);
    if (codigo) u.searchParams.set("e", codigo); else u.searchParams.delete("e");
    window.history.replaceState(null, "", u.toString());
  }, [codigo]);
  const cambiar = (f: (x: EscenarioFutbol) => EscenarioFutbol) => { tocado.current = true; setCopiado(false); setEsc(f); };

  const compartir = async () => {
    const u = new URL("/simulador/liga-mx", window.location.origin);
    if (codigo) u.searchParams.set("e", codigo);
    const url = u.toString();
    if (navigator.share) { try { await navigator.share({ title: T.meta.tituloEscenario, url }); return; } catch { /* cancelado: se copia */ } }
    try { await navigator.clipboard.writeText(url); } catch { /* sin portapapeles */ }
    setCopiado(true);
  };

  const elegidos = Object.keys(esc.partidos).length + Object.keys(esc.llave).length;
  const lugar = (id: string) => r.orden.indexOf(id) + 1;
  const porClave = Object.fromEntries(r.series.map((s) => [s.clave, s]));
  const serie = (s: SerieResuelta | undefined) => s ? (
    <div key={s.clave} className={`uc-serie${s.elegida ? " tuyo" : ""}`}>
      {(["alto", "bajo"] as LadoSerie[]).map((l) => {
        const id = s[l], gana = s.ganador === id;
        return (
          <button key={l} type="button" className={`uc-sl ${l}${gana ? " gana" : ""}`} style={gana ? tinte(equipos[id]) : undefined}
            aria-pressed={gana} aria-label={U.gana(equipos[id]?.nombre ?? id)} onClick={() => cambiar((x) => tocarSerie(x, s.clave, l))}>
            <i>{lugar(id)}</i><Prenda e={equipos[id] ?? { c1: null, c2: null }} tamano={20} /><span>{equipos[id]?.corto ?? id}</span>
          </button>
        );
      })}
    </div>
  ) : null;
  const c = equipos[r.campeon];

  return (
    <div className="sm uc">
      <div className="sm-barra">
        <button type="button" className="sm-btn sec" onClick={() => cambiar(() => escenarioFutbolVacio())} disabled={!elegidos}>{U.limpiar}</button>
        <button type="button" className="sm-btn prim" onClick={() => void compartir()}>{copiado ? U.copiado : U.compartir}</button>
        <CompartirHistoria codigo={codigo || null} liga="liga-mx" archivo={T.historia.archivo} titulo={T.historia.meta} clase="sm-btn sm-historia" texto={N.historia.boton} />
      </div>

      {jornadas.length ? (
        <section className="uc-bloque">
          <div className="sm-chips" role="tablist">
            {jornadas.map((j) => {
              const n = sim.pendientes.filter((p) => p.jornada === j && esc.partidos[p.partido]).length;
              return (
                <button type="button" role="tab" key={j} aria-selected={j === jornada} onClick={() => setJornada(j)}>
                  {T.jornada(j)}{n ? <small>{U.tuyos(n)}</small> : null}
                </button>
              );
            })}
          </div>
          <div className="uc-filas">
            {sim.pendientes.map((p) => {
              if (p.jornada !== jornada) return null;
              const d = r.decisiones[p.partido]!;
              const tuyo = esc.partidos[p.partido];
              const lado = (id: string, res: ResultadoFutbol, prob: number) => {
                const gana = d.resultado === res;
                return (
                  <button type="button" className={`uc-ld${gana ? " gana" : ""}${gana && tuyo ? " tuyo" : ""}`} style={gana ? tinte(equipos[id]) : undefined}
                    aria-pressed={gana} aria-label={U.gana(equipos[id]?.nombre ?? id)} onClick={() => cambiar((x) => tocarFutbol(x, p.partido, res))}>
                    <Prenda e={equipos[id] ?? { c1: null, c2: null }} tamano={26} />
                    <span><b>{equipos[id]?.corto ?? id}</b><small>{pct(prob)}</small></span>
                  </button>
                );
              };
              const empate = d.resultado === "E";
              return (
                <div key={p.partido} className="uc-fila">
                  {lado(p.local, "L", p.prob.local)}
                  <button type="button" className={`uc-e${empate ? " gana" : ""}${empate && tuyo ? " tuyo" : ""}`} aria-pressed={empate}
                    aria-label={U.empatan(equipos[p.local]?.corto ?? "", equipos[p.visita]?.corto ?? "")} onClick={() => cambiar((x) => tocarFutbol(x, p.partido, "E"))}>
                    <b>{U.empate}</b><small>{pct(p.prob.empate)}</small>
                  </button>
                  {lado(p.visita, "V", p.prob.visita)}
                  <span className="uc-fuente">{d.fuente === "tu" ? U.tu : U.fuente[p.fuente]}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* La tabla general con la raya del 8.º */}
      <section className="uc-bloque pt-vidrio uc-tabla">
        <h2>{T.tabla.titulo}</h2>
        <div className="uc-cab" aria-hidden="true"><span>{U.tabla.lugar}</span><span>{U.tabla.equipo}</span><span>{U.tabla.pts}</span><span>{U.tabla.dif}</span></div>
        <ol>
          {r.tabla.map((f, i) => {
            const n = i + 1;
            return (
              <li key={f.id} className={`${n > 8 ? "uc-fuera" : ""}${n === 8 ? " raya" : ""}`}>
                <i>{n}</i>
                <Prenda e={equipos[f.id] ?? { c1: null, c2: null }} tamano={20} />
                <span>{equipos[f.id]?.corto ?? f.id}{f.porConfirmar ? <em>{U.tabla.porConfirmar}</em> : null}</span>
                <b>{f.pts}</b>
                <small>{f.dif > 0 ? `+${f.dif}` : f.dif}</small>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Liguilla A · Se reordena */}
      <section className="uc-bloque pt-vidrio uc-playoff mx-liguilla">
        <h2>{T.liguilla.titulo}</h2>
        <div className="mx-ronda">
          <p className="mx-rot"><b>{T.liguilla.cuartos}</b><small>{T.liguilla.global}</small></p>
          <div className="mx-series">{[0, 1, 2, 3].map((i) => serie(porClave[`cuartos-${i}`]))}</div>
        </div>
        <p className="mx-reorden">{T.liguilla.reorden(r.reorden[0]!, r.reorden[1]!)}</p>
        <div className="mx-ronda">
          <p className="mx-rot"><b>{T.liguilla.semis}</b></p>
          <div className="mx-series">{serie(porClave["semis-0"])}{serie(porClave["semis-1"])}</div>
        </div>
        <div className="mx-ronda">
          <p className="mx-rot"><b>{T.liguilla.final}</b><small>{T.liguilla.penales}</small></p>
          <div className="mx-series uno">{serie(porClave.final)}</div>
        </div>
        {c ? (
          <div className="sm-campeon" style={tinte(c)}>
            <Prenda e={c} tamano={44} />
            <b>{c.nombre}</b>
            <small>{U.campeon}</small>
          </div>
        ) : null}
      </section>

      <p className="sm-nota">{T.clasifica(sim.vueltas.toLocaleString("es-MX"))}</p>
    </div>
  );
}
