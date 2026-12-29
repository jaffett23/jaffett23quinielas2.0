/**
 * El cajón de una tarjeta (artefacto 69 · 3 A, D4): las personas detrás de la cifra, lo
 * más reciente arriba, y la lista completa en Cuentas. Es una página del servidor: se
 * cierra con su enlace, con Escape o tocando el velo.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import type { Extras } from "@jaffett23/reglas";
import { CAJON, CUENTAS as C } from "../../../../lib/panel-textos";
import { blobDe, urlCuentas } from "../../../../lib/panel-piezas";
import type { ListaCuentas } from "../../tipos";
import { CerrarConEscape } from "./CerrarConEscape";

type Props = { clave: string; def: (typeof CAJON)[string]; otro: boolean; titulo: string; lista: ListaCuentas; extras: Extras };

/** El marco: el velo, el título con su cuenta y la ✕. */
export function Marco({ titulo, total, children }: { titulo: string; total: number | null; children: ReactNode }) {
  return (
    <>
      <CerrarConEscape a="/panel/tablero" />
      <Link className="velo-cajon" href="/panel/tablero" aria-label={C.cerrar} tabIndex={-1} scroll={false} />
      <aside className="cajon" aria-labelledby="cajon-titulo">
        <header>
          <div>
            <h2 id="cajon-titulo">{titulo}</h2>
            {total == null ? null : <span className="tenue">{C.personas(total)}</span>}
          </div>
          <Link className="x" href="/panel/tablero" aria-label={C.cerrar} scroll={false}>✕</Link>
        </header>
        {children}
      </aside>
    </>
  );
}

export function Cajon({ clave, def, otro, titulo, lista, extras }: Props) {
  return (
    <Marco titulo={titulo} total={lista.total}>
      {def.otro ? (
        <nav className="pestanas" aria-label={titulo}>
          <Link href={`/panel/tablero?cajon=${clave}`} aria-current={!otro ? "page" : undefined} scroll={false}>{def.titulo}</Link>
          <Link href={`/panel/tablero?cajon=${clave}&otro=1`} aria-current={otro ? "page" : undefined} scroll={false}>{def.otro.titulo}</Link>
        </nav>
      ) : null}
      {lista.filas.length === 0 ? <p className="vacio">{C.nadie}</p> : (
        <ul className="gente">
          {lista.filas.map((f) => (
            <li key={f.id}>
              <Link href={urlCuentas({ filtro: lista.filtro, cuenta: f.id })}>
                <span className="mini" dangerouslySetInnerHTML={{ __html: blobDe(f, extras) }} />
                <span><b>{f.usuario}</b>{f.es_ia ? <> <span className="chip reclamo">{C.ia}</span></> : null}{f.etiqueta ? <> <span className={`chip et-${f.etiqueta}`}>{C.etiqueta[f.etiqueta]}</span></> : null}<small>{f.pais} · {C.predicciones(f.predicciones_30)}</small></span>
                <span className="tenue">{C.ultima(f.ultima)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="pie-globo"><span className="tenue">{lista.filas.length < lista.total ? C.pagina(1, Math.ceil(lista.total / lista.por_pagina)) : ""}</span><Link href={urlCuentas({ filtro: lista.filtro })}>{C.enCuentas} →</Link></div>
    </Marco>
  );
}
