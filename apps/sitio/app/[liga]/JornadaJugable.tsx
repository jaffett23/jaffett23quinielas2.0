"use client";
/**
 * Los partidos de la jornada, con los abiertos llenables en la misma página. Es de PRÁCTICA:
 * lo escrito vive en este navegador (localStorage, por si se recarga) y no llega a ninguna
 * cuenta; la barra lo dice y manda a la tienda. Las horas se pintan en la zona de quien mira,
 * y por eso solo después de montar: el servidor no sabe dónde está nadie.
 */
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import type { Lado, PartidoPublico } from "../../lib/liga-publica-datos";
import { LIGA as T } from "../../lib/liga-textos";
import { type Estado, estadoDe, marcadorValido } from "../../lib/ligas-publicas";
import { Tiendas } from "../_sitio/Piezas";

type Marcadores = Record<string, number>;
const NEUTRO = "#8E8B99";
const camisa = (e: Lado) => ({ "--c1": e.c1 ?? NEUTRO, "--c2": e.c2 ?? "#FFFFFF" }) as CSSProperties;

function leer(clave: string): Marcadores {
  try {
    const crudo = JSON.parse(localStorage.getItem(`practica:${clave}`) ?? "{}") as unknown;
    if (!crudo || typeof crudo !== "object") return {};
    return Object.fromEntries(Object.entries(crudo as Record<string, unknown>).filter(([, v]) => typeof v === "number" && Number.isInteger(v) && v >= 0)) as Marcadores;
  } catch { return {}; }
}

function Cuando({ p, estado, zonaLista }: { p: PartidoPublico; estado: Estado; zonaLista: boolean }) {
  if (estado === "final") return <span className="lg-est">{T.estado.final}</span>;
  if (estado === "vivo") return <span className="lg-est vivo"><i />{T.estado.vivo}{p.minuto ? ` · ${p.minuto}` : ""}</span>;
  if (estado === "pospuesto") return <span className="lg-est">{T.estado.pospuesto}</span>;
  if (estado === "cerrado") return <span className="lg-est">{T.estado.empezo}</span>;
  // La hora, en la zona de quien mira. Antes de montar va el hueco, no una hora de otro sitio.
  const hora = zonaLista ? new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(p.inicia_en)) : " ";
  return <time className="lg-est" dateTime={p.inicia_en}>{hora}</time>;
}

export function JornadaJugable({ clave, partidos, tope, conPasos }: { clave: string; partidos: PartidoPublico[]; tope: number; conPasos: boolean }) {
  const [m, setM] = useState<Marcadores>({});
  const [ahora, setAhora] = useState<number | null>(null);

  useEffect(() => {
    setM(leer(clave)); setAhora(Date.now());
    const reloj = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(reloj);
  }, [clave]);

  const poner = (k: string, v: number | null) => setM((antes) => {
    const sig = { ...antes };
    if (v === null) delete sig[k]; else sig[k] = v;
    try { localStorage.setItem(`practica:${clave}`, JSON.stringify(sig)); } catch { /* sin almacén: vive en memoria */ }
    return sig;
  });

  // Antes de montar nadie está «abierto»: el servidor no sabe qué hora es para quien mira.
  const estados = useMemo(() => partidos.map((p) => (ahora === null ? (p.estatus === "programado" && !p.empezo ? "abierto" : estadoDe(p.estatus, p.inicia_en, Infinity)) : estadoDe(p.estatus, p.inicia_en, ahora))), [partidos, ahora]);
  const abiertos = partidos.filter((_, i) => estados[i] === "abierto");
  const llenos = abiertos.filter((p) => m[`${p.id}l`] !== undefined && m[`${p.id}v`] !== undefined).length;

  const lado = (p: PartidoPublico, e: Lado, cual: "l" | "v", abierto: boolean, real: number | null) => {
    const k = `${p.id}${cual}`, v = m[k];
    return (
      <div className="lg-lado">
        <span className="pt-camisa" style={camisa(e)} />
        <span className="lg-nombre">{e.nombre}</span>
        {abierto ? (
          <span className="lg-paso">
            {conPasos ? <button type="button" aria-label={T.menos(e.nombre)} disabled={v === undefined || v <= 0} onClick={() => poner(k, Math.max(0, (v ?? 0) - 1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg></button> : null}
            <input className="lg-caja" inputMode="numeric" pattern="[0-9]*" maxLength={tope >= 100 ? 3 : 2} aria-label={T.marcadorDe(e.nombre)} placeholder="·" value={v ?? ""}
              onChange={(ev) => { const t = ev.target.value; if (t === "") poner(k, null); else { const n = marcadorValido(t, tope); if (n !== null) poner(k, n); } }} />
            {conPasos ? <button type="button" aria-label={T.mas(e.nombre)} disabled={v !== undefined && v >= tope} onClick={() => poner(k, v === undefined ? 0 : Math.min(tope, v + 1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" /></svg></button> : null}
          </span>
        ) : <span className="lg-real">{real ?? "–"}</span>}
      </div>
    );
  };

  return (
    <>
      <ul className="lg-lista">
        {partidos.map((p, i) => {
          const estado = estados[i]!, abierto = estado === "abierto";
          return (
            <li key={p.id} className={abierto ? "lg-partido" : "lg-partido cerrado"}>
              <div className="lg-arriba">
                <Cuando p={p} estado={estado} zonaLista={ahora !== null} />
                <span className="lg-chapa">{abierto ? T.estado.abierto : T.estado.cerrado}</span>
              </div>
              {lado(p, p.local, "l", abierto, p.goles_local)}
              {lado(p, p.visitante, "v", abierto, p.goles_visitante)}
              {p.pronos ? <p className="lg-pronos"><span className="pt-robot" />{T.pronos(p.pronos.local, p.pronos.visitante)}</p> : null}
            </li>
          );
        })}
      </ul>
      <p className="lg-horas">{T.horas}</p>
      <div className="pt-vidrio lg-barra">
        <div aria-live="polite">
          <b>{abiertos.length > 0 ? T.barra.cuenta(llenos, abiertos.length) : T.barra.nada}</b>
          <span>{abiertos.length > 0 ? T.barra.baja : T.barra.bajaNada}</span>
        </div>
        <Tiendas />
      </div>
    </>
  );
}
