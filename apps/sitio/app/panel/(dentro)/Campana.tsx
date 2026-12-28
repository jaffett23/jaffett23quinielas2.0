"use client";
/**
 * La campana (artefacto 69 · 1 B «El globo», D1, elegido el 18 dic 2026): lo que pide que
 * hagas algo, en todas las páginas. Magenta, reportes y reclamos de la Bandeja y quien espera
 * entrar a la prueba de Android (28 dic 2026); ámbar, lo
 * abierto en Salud (y Pronos al 80 % de su presupuesto). El globo se cierra con Escape o
 * al tocar fuera, y devuelve el foco a la campana.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { CAMPANA as C } from "../../../lib/panel-textos";
import type { Campana as Datos, PruebaAndroid } from "../tipos";

export function Campana({ d, android }: { d: Datos | null; android: PruebaAndroid["pendientes"] }) {
  const [abierta, setAbierta] = useState(false);
  const caja = useRef<HTMLDivElement>(null), boton = useRef<HTMLButtonElement>(null);
  const id = useId(), ruta = usePathname();
  const casos = d?.casos_total ?? 0, urgentes = casos + android.length, salud = (d?.incidencias_total ?? 0) + (d?.pronos ? 1 : 0);

  useEffect(() => { setAbierta(false); }, [ruta]);
  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierta(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { setAbierta(false); boton.current?.focus(); } };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fuera); document.removeEventListener("keydown", tecla); };
  }, [abierta]);

  if (!d) return null;
  const ahora = Date.now();
  return (
    <div className="campana-caja" ref={caja}>
      <button ref={boton} type="button" className={`campana${abierta ? " abierta" : ""}`} aria-expanded={abierta} aria-controls={id} aria-label={C.boton(casos, salud, android.length)} onClick={() => setAbierta((a) => !a)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        {urgentes > 0 ? <span className="punto" aria-hidden="true">{urgentes}</span> : null}
        {salud > 0 ? <span className="punto ambar" aria-hidden="true">{salud}</span> : null}
      </button>
      {abierta ? (
        <div className="globo" id={id} role="dialog" aria-label={C.boton(casos, salud, android.length)}>
          {urgentes + salud === 0 ? <div className="nada"><span className="ok" aria-hidden="true">✓</span><b>{C.nada}</b></div> : (
            <>
              {d.casos.map((c) => {
                const t = C.caso(c.motivo, c.de, c.contra, c.grupo);
                const vencido = Date.parse(c.vence_en) - ahora < 12 * 3_600_000;
                return (
                  <Link key={`c${c.id}`} className="caso" href={`/panel/bandeja?caso=${c.id}`}>
                    <i aria-hidden="true" />
                    <span><b>{t.titulo}</b><small>{t.detalle}</small></span>
                    <span className={`vence${vencido ? "" : " ok"}`}>{C.vence(c.vence_en, ahora)}</span>
                  </Link>
                );
              })}
              {casos > 0 ? <div className="pie-globo"><span className="tenue">{C.mas(d.casos.length, casos)}</span><Link href="/panel/bandeja">{C.bandeja} →</Link></div> : null}
              {android.slice(0, 5).map((p) => (
                <Link key={p.usuario_id} className="caso" href="/panel/android"><i aria-hidden="true" /><span><b>{C.android(p.usuario)}</b><small>{p.correo}</small></span><span className="vence ok">{C.desde(p.pedido_en, ahora)}</span></Link>
              ))}
              {android.length > 0 ? <div className="pie-globo"><span className="tenue">{C.mas(Math.min(5, android.length), android.length)}</span><Link href="/panel/android">{C.abrirAndroid} →</Link></div> : null}
              {d.pronos ? (
                <Link className="caso" href="/panel/salud#pronos"><i className="am" aria-hidden="true" /><span><b>{C.pronos(d.pronos.gastado, d.pronos.tope)}</b><small>{C.pronosPie}</small></span><span className="vence">{Math.round(d.pronos.pct)} %</span></Link>
              ) : null}
              {d.incidencias.map((i) => (
                <Link key={i.clave} className="caso" href="/panel/salud"><i className="am" aria-hidden="true" /><span><b>{i.titulo}</b>{i.detalle ? <small>{i.detalle}</small> : null}</span><span className="vence ok">{C.desde(i.desde, ahora)}</span></Link>
              ))}
              {d.incidencias_total > 0 ? <div className="pie-globo"><span className="tenue">{C.mas(d.incidencias.length, d.incidencias_total)}</span><Link href="/panel/salud">{C.salud} →</Link></div> : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
