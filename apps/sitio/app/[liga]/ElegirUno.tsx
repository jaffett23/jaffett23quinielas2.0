"use client";
/**
 * Último en pie · A «Elige uno» (artefacto 66, elegida el 14 dic 2026). Los partidos de la
 * jornada con sus dos lados; se toca uno y queda elegido. Es de PRÁCTICA: vive en este navegador
 * (localStorage) y no llega a ninguna cuenta; la barra lo dice y manda a la tienda. La
 * probabilidad sale solo si existe (del proveedor en futbol, de Fuerza 23 en la NFL) y va
 * rotulada. Las horas, en la zona de quien mira, solo después de montar.
 */
import { useEffect, useMemo, useState } from "react";
import type { DatosUep, LadoUep, PartidoUep } from "../../lib/juegos-publicos-datos";
import { JUEGOS_TEXTOS } from "../../lib/juegos-textos";
import { Tiendas } from "../_sitio/Piezas";
import { Prenda } from "../_sitio/Prenda";

const T = JUEGOS_TEXTOS.uep;
type Estado = "abierto" | "vivo" | "final" | "pospuesto" | "cerrado";

function estadoDe(p: PartidoUep, ahora: number | null): Estado {
  if (p.estatus === "final") return "final";
  if (p.estatus === "en_curso") return "vivo";
  if (p.estatus === "pospuesto") return "pospuesto";
  if (ahora === null) return p.empezo ? "cerrado" : "abierto";
  return Date.parse(p.inicia_en) > ahora ? "abierto" : "cerrado";
}

export function ElegirUno({ datos }: { datos: DatosUep }) {
  const llave = `practica-uep:${datos.clave}:${datos.jornada?.numero ?? 0}`;
  const [elegido, setElegido] = useState<number | null>(null);
  const [ahora, setAhora] = useState<number | null>(null);

  useEffect(() => {
    try { const v = Number(localStorage.getItem(llave)); if (Number.isInteger(v) && v > 0) setElegido(v); } catch { /* sin almacén */ }
    setAhora(Date.now());
    const reloj = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(reloj);
  }, [llave]);

  const elegir = (id: number) => setElegido((antes) => {
    const sig = antes === id ? null : id;
    try { if (sig === null) localStorage.removeItem(llave); else localStorage.setItem(llave, String(sig)); } catch { /* en memoria */ }
    return sig;
  });

  const estados = useMemo(() => datos.partidos.map((p) => estadoDe(p, ahora)), [datos.partidos, ahora]);
  const abiertos = estados.filter((e) => e === "abierto").length;
  const equipos = new Map(datos.partidos.flatMap((p) => [[p.local.id, p.local], [p.visitante.id, p.visitante]] as [number, LadoUep][]));
  const elegidoAbierto = elegido !== null && datos.partidos.some((p, i) => estados[i] === "abierto" && (p.local.id === elegido || p.visitante.id === elegido));
  const fuente = datos.partidos.find((p) => p.prob)?.prob?.fuente ?? null;
  const hora = (iso: string) => new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

  const lado = (p: PartidoUep, e: LadoUep, pct: number | null, abierto: boolean, goles: number | null) => {
    const el = elegido === e.id;
    return (
      <button type="button" className={`jg-lado${el ? " elegido" : ""}${elegido !== null && !el && elegidoAbierto ? " apagado" : ""}`}
        disabled={!abierto} aria-pressed={el} aria-label={T.elegir(e.nombre)} onClick={() => elegir(e.id)}>
        <span className="jg-nom"><Prenda e={e} deporte={datos.deporte} /><span>{e.nombre}</span></span>
        {abierto
          ? (pct !== null ? <span className="jg-pct">{pct}%<small>{T.gana}</small></span> : null)
          : <span className="jg-pct">{goles ?? "–"}</span>}
        {abierto && pct !== null ? <span className="jg-pbar"><i style={{ width: `${pct}%` }} /></span> : null}
      </button>
    );
  };

  return (
    <>
      <ul className="jg-partidos">
        {datos.partidos.map((p, i) => {
          const est = estados[i]!, abierto = est === "abierto";
          return (
            <li key={p.id} className={`jg-par${abierto ? "" : " cerrado"}`}>
              <div className="jg-hora">
                {est === "abierto" ? <time dateTime={p.inicia_en}>{ahora === null ? " " : hora(p.inicia_en)}</time>
                  : est === "vivo" ? <span className="jg-vivo"><i />{T.estado.vivo}{p.minuto ? ` · ${p.minuto}` : ""}</span>
                  : <span>{est === "final" ? T.estado.final : est === "pospuesto" ? T.estado.pospuesto : T.estado.empezo}</span>}
                {abierto && p.prob?.empate != null ? <span>{T.empate(p.prob.empate)}</span> : null}
              </div>
              <div className="jg-lados">
                {lado(p, p.local, p.prob?.local ?? null, abierto, p.goles_local)}
                {lado(p, p.visitante, p.prob?.visitante ?? null, abierto, p.goles_visitante)}
              </div>
              {p.pronos ? <p className="jg-pronos"><span className="pt-robot" />{T.pronos(equipos.get(p.pronos)?.nombre ?? "")}</p> : null}
            </li>
          );
        })}
      </ul>
      <p className="jg-nota">{fuente ? `${T.fuente[fuente]} ` : ""}{JUEGOS_TEXTOS.horas}</p>
      <div className="pt-vidrio jg-barra">
        <div aria-live="polite">
          <b>{abiertos === 0 ? T.barra.nada : elegidoAbierto ? T.barra.elegiste(equipos.get(elegido!)?.nombre ?? "") : T.barra.elige}</b>
          <span>{abiertos === 0 ? T.barra.nadaBaja : elegidoAbierto ? T.barra.elegisteBaja : T.barra.eligeBaja}</span>
        </div>
        <Tiendas />
      </div>
    </>
  );
}
