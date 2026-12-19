"use client";
/**
 * El simulador de la Champions en el navegador (paso 5, 18 de diciembre de 2026). Lo elegido:
 * fila A «Mitades con centro» y llave A «Parejas con ⇄» (artefacto 68), y la llave en árbol
 * vertical (artefacto 76 C). Las reglas, en @jaffett23/reglas (simulador-futbol.ts), las mismas
 * de la app. El escenario se escribe en `?e=` a cada cambio; nada llega a la base.
 */
import { type CSSProperties, Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  codificarFutbol, escenarioFutbolVacio, leerFutbol, resolverChampions, tocarFutbol, tocarSerie, tocarSorteo, zonaChampions,
  type EscenarioFutbol, type LadoSerie, type ResultadoFutbol, type SerieResuelta,
} from "@jaffett23/reglas";
import type { EquipoFutbolWeb, SimuladorFutbolWeb } from "../../../lib/simulador-datos";
import { SIMULADOR_UCL as T } from "../../../lib/simulador-textos";
import { Prenda } from "../../_sitio/Prenda";
import { pintura } from "../nfl/Casco";
import { CompartirHistoria } from "../nfl/CompartirHistoria";
import { SIMULADOR as N } from "../../../lib/simulador-textos";

type Equipos = Record<string, EquipoFutbolWeb>;
const tinte = (e: EquipoFutbolWeb | undefined) => { const p = pintura(e); return { "--c": p.fondo, "--k": p.tinta } as CSSProperties; };
const pct = (x: number) => `${Math.round(x * 100)} %`;

export function SimuladorChampions({ datos, inicial }: { datos: SimuladorFutbolWeb; inicial: string | null }) {
  const sim = datos.simulacion;
  const equipos = useMemo<Equipos>(() => Object.fromEntries(datos.equipos.map((x) => [x.id, x])), [datos.equipos]);
  const ids = useMemo(() => datos.equipos.map((x) => x.id), [datos.equipos]);
  const [esc, setEsc] = useState<EscenarioFutbol>(() => leerFutbol(inicial, sim.pendientes));
  const r = useMemo(() => resolverChampions(ids, sim, esc), [ids, sim, esc]);
  const jornadas = useMemo(() => [...new Set(sim.pendientes.map((p) => p.jornada))].sort((a, b) => a - b), [sim.pendientes]);
  const [jornada, setJornada] = useState<number | null>(jornadas[0] ?? null);
  const [copiado, setCopiado] = useState(false);
  const tocado = useRef(false);
  const codigo = useMemo(() => codificarFutbol(sim.pendientes, esc), [sim.pendientes, esc]);

  useEffect(() => {
    if (!tocado.current) return;
    const u = new URL(window.location.href);
    if (codigo) u.searchParams.set("e", codigo); else u.searchParams.delete("e");
    window.history.replaceState(null, "", u.toString());
  }, [codigo]);
  const cambiar = (f: (x: EscenarioFutbol) => EscenarioFutbol) => { tocado.current = true; setCopiado(false); setEsc(f); };

  const compartir = async () => {
    const u = new URL("/simulador/champions", window.location.origin);
    if (codigo) u.searchParams.set("e", codigo);
    const url = u.toString();
    if (navigator.share) { try { await navigator.share({ title: T.meta.tituloEscenario, url }); return; } catch { /* cancelado: se copia */ } }
    try { await navigator.clipboard.writeText(url); } catch { /* sin portapapeles */ }
    setCopiado(true);
  };

  const elegidos = Object.keys(esc.partidos).length + Object.keys(esc.llave).length + esc.sorteo.filter(Boolean).length;
  const lugar = (id: string) => r.orden.indexOf(id) + 1;
  const indices = sim.pendientes.flatMap((p, i) => (p.jornada === jornada ? [i] : []));

  return (
    <div className="sm uc">
      <div className="sm-barra">
        <button type="button" className="sm-btn sec" onClick={() => cambiar(() => escenarioFutbolVacio())} disabled={!elegidos}>{T.limpiar}</button>
        <button type="button" className="sm-btn prim" onClick={() => void compartir()}>{copiado ? T.copiado : T.compartir}</button>
        <CompartirHistoria codigo={codigo || null} liga="champions" archivo={T.historia.archivo} titulo={T.historia.meta} clase="sm-btn sm-historia" texto={N.historia.boton} />
      </div>

      {/* La fase de liga: la fila «Mitades con centro» */}
      {jornadas.length ? (
        <section className="uc-bloque">
          <div className="sm-chips" role="tablist">
            {jornadas.map((j) => {
              const n = sim.pendientes.filter((p) => p.jornada === j && esc.partidos[p.partido]).length;
              return (
                <button type="button" role="tab" key={j} aria-selected={j === jornada} onClick={() => setJornada(j)}>
                  {T.jornada(j)}{n ? <small>{T.tuyos(n)}</small> : null}
                </button>
              );
            })}
          </div>
          <div className="uc-filas">
            {indices.map((i) => {
              const p = sim.pendientes[i]!;
              const d = r.decisiones[p.partido]!;
              const tuyo = esc.partidos[p.partido];
              const lado = (id: string, res: ResultadoFutbol, prob: number) => {
                const gana = d.resultado === res;
                return (
                  <button type="button" className={`uc-ld${gana ? " gana" : ""}${gana && tuyo ? " tuyo" : ""}`} style={gana ? tinte(equipos[id]) : undefined}
                    aria-pressed={gana} aria-label={T.gana(equipos[id]?.nombre ?? id)} onClick={() => cambiar((x) => tocarFutbol(x, p.partido, res))}>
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
                    aria-label={T.empatan(equipos[p.local]?.corto ?? "", equipos[p.visita]?.corto ?? "")} onClick={() => cambiar((x) => tocarFutbol(x, p.partido, "E"))}>
                    <b>{T.empate}</b><small>{pct(p.prob.empate)}</small>
                  </button>
                  {lado(p.visita, "V", p.prob.visita)}
                  <span className="uc-fuente">{d.fuente === "tu" ? T.tu : T.fuente[p.fuente]}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* La tabla de 36 con sus dos rayas */}
      <section className="uc-bloque pt-vidrio uc-tabla">
        <h2>{T.tabla.titulo}</h2>
        <div className="uc-cab" aria-hidden="true"><span>{T.tabla.lugar}</span><span>{T.tabla.equipo}</span><span>{T.tabla.pts}</span><span>{T.tabla.dif}</span></div>
        <ol>
          {r.tabla.map((f, i) => {
            const n = i + 1, zona = zonaChampions(n);
            return (
              <li key={f.id} className={`uc-${zona}${n === 8 || n === 24 ? " raya" : ""}`}>
                <i>{n}</i>
                <Prenda e={equipos[f.id] ?? { c1: null, c2: null }} tamano={20} />
                <span>{equipos[f.id]?.corto ?? f.id}{f.porConfirmar ? <em>{T.tabla.porConfirmar}</em> : null}</span>
                <b>{f.pts}</b>
                <small>{f.dif > 0 ? `+${f.dif}` : f.dif}</small>
              </li>
            );
          })}
        </ol>
      </section>

      {/* El playoff: Parejas con ⇄ */}
      <section className="uc-bloque pt-vidrio uc-playoff">
        <h2>{T.playoff.titulo}</h2>
        {[0, 1, 2, 3].map((b) => {
          const series = [r.series.find((s) => s.clave === `playoff-${2 * b}`)!, r.series.find((s) => s.clave === `playoff-${2 * b + 1}`)!];
          const cab = `${9 + 2 * b}/${10 + 2 * b}`, aba = `${23 - 2 * b}/${24 - 2 * b}`, oct = `${7 - 2 * b} ${b === 0 ? "u" : "o"} ${8 - 2 * b}`;
          return (
            <div key={b} className="uc-par">
              <div className="uc-par-cab">
                <small>{T.playoff.bloque(cab, aba, oct)}</small>
                {r.sorteoFijo ? <span className="uc-fijo">{T.playoff.fijo}</span> : (
                  <button type="button" className={`uc-sorteo${esc.sorteo[b] ? " cambiado" : ""}`} aria-pressed={!!esc.sorteo[b]} onClick={() => cambiar((x) => tocarSorteo(x, b))}>⇄ {T.playoff.sorteo}</button>
                )}
              </div>
              {series.map((s) => (
                <div key={s.clave} className={`uc-serie${s.elegida ? " tuyo" : ""}`}>
                  {(["alto", "bajo"] as LadoSerie[]).map((l) => {
                    const id = s[l], gana = s.ganador === id;
                    return (
                      <button key={l} type="button" className={`uc-sl ${l}${gana ? " gana" : ""}`} style={gana ? tinte(equipos[id]) : undefined}
                        aria-pressed={gana} aria-label={T.gana(equipos[id]?.nombre ?? id)} onClick={() => cambiar((x) => tocarSerie(x, s.clave, l))}>
                        <i>{lugar(id)}</i><Prenda e={equipos[id] ?? { c1: null, c2: null }} tamano={20} /><span>{equipos[id]?.corto ?? id}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          );
        })}
      </section>

      {/* La llave: árbol vertical (mitad de arriba cae a la final, la de abajo sube) */}
      <LlaveChampions series={r.series} campeon={r.campeon} equipos={equipos} lugar={lugar} alTocar={(clave, l) => cambiar((x) => tocarSerie(x, clave, l))} />

      <p className="sm-nota">{T.clasifica(sim.vueltas.toLocaleString("es-MX"))}</p>
    </div>
  );
}

function LlaveChampions({ series, campeon, equipos, lugar, alTocar }: { series: SerieResuelta[]; campeon: string; equipos: Equipos; lugar: (id: string) => number; alTocar: (clave: string, l: LadoSerie) => void }) {
  const lienzo = useRef<HTMLDivElement>(null);
  const [trazos, setTrazos] = useState<{ d: string; color: string }[]>([]);
  const porClave = useMemo(() => Object.fromEntries(series.map((s) => [s.clave, s])), [series]);

  useLayoutEffect(() => {
    const raiz = lienzo.current;
    if (!raiz) return;
    const medir = () => {
      const r0 = raiz.getBoundingClientRect();
      const salida: { d: string; color: string }[] = [];
      for (const s of series) {
        for (const [id, de] of Object.entries(s.de)) {
          if (!de) continue;
          const a = raiz.querySelector(`[data-k="${de}"]`)?.getBoundingClientRect();
          const b = raiz.querySelector(`[data-k="${s.clave}"] [data-t="${id}"]`)?.getBoundingClientRect();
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
  }, [series, equipos]);

  const caja = (clave: string, corto: boolean) => {
    const s = porClave[clave];
    if (!s) return null;
    return (
      <div key={clave} data-k={clave} className={`lv-cruce${s.elegida ? " tuyo" : ""}`}>
        {(["alto", "bajo"] as LadoSerie[]).map((l) => {
          const id = s[l], gana = s.ganador === id;
          return (
            <button key={l} type="button" data-t={id} className={`lv-eq${gana ? " gana" : ""}`} style={gana ? tinte(equipos[id]) : undefined}
              aria-pressed={gana} aria-label={T.gana(equipos[id]?.nombre ?? id)} onClick={() => alTocar(clave, l)}>
              <i>{lugar(id)}</i>
              <Prenda e={equipos[id] ?? { c1: null, c2: null }} tamano={corto ? 18 : 20} />
              <span>{corto ? equipos[id]?.abrev : equipos[id]?.corto ?? id}</span>
            </button>
          );
        })}
      </div>
    );
  };
  const rotulo = (t: string) => <p className="lv-rot"><b>{t}</b></p>;
  const fila = (clase: string, claves: string[], corto: boolean) => <div className={`lv-fila ${clase}`}>{claves.map((k) => caja(k, corto))}</div>;
  const c = equipos[campeon];
  return (
    <section className="uc-bloque">
      <div className="lv uc-lv" ref={lienzo}>
        <svg className="lv-lineas" aria-hidden="true">{trazos.map((t, i) => <path key={i} d={t.d} stroke={t.color} />)}</svg>
        <Fragment>
          {rotulo(T.rondas.octavos)}{fila("c", ["octavos-0", "octavos-1", "octavos-2", "octavos-3"], true)}
          {rotulo(T.rondas.cuartos)}{fila("d", ["cuartos-0", "cuartos-1"], false)}
          {rotulo(T.rondas.semis)}{fila("f", ["semis-0"], false)}
        </Fragment>
        <div className="lv-sb">
          <p>{T.rondas.final}</p>
          {caja("final", false)}
          {c ? (
            <div className="sm-campeon lv-campeon" style={tinte(c)}>
              <Prenda e={c} tamano={44} />
              <b>{c.nombre}</b>
              <small>{T.campeon}</small>
            </div>
          ) : null}
        </div>
        {rotulo(T.rondas.semis)}{fila("f", ["semis-1"], false)}
        {rotulo(T.rondas.cuartos)}{fila("d", ["cuartos-2", "cuartos-3"], false)}
        {rotulo(T.rondas.octavos)}{fila("c", ["octavos-4", "octavos-5", "octavos-6", "octavos-7"], true)}
      </div>
    </section>
  );
}
