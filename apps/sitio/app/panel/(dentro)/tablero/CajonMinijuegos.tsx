/** Quiénes jugaron (095): el cajón de «Jugaron», con las partidas, los modos y el tiempo de cada quien. */
import Link from "next/link";
import type { Extras } from "@jaffett23/reglas";
import { modosDe } from "../../../../lib/panel-minijuegos";
import { blobDe, urlCuentas } from "../../../../lib/panel-piezas";
import { MINIJUEGOS as T, tiempo } from "../../../../lib/panel-textos";
import type { GenteMinijuegos } from "../../tipos";
import { Marco } from "./Cajon";

export function CajonMinijuegos({ g, extras }: { g: GenteMinijuegos | null; extras: Extras }) {
  return (
    <Marco titulo={T.gente} total={g ? g.total : null}>
      {!g || g.filas.length === 0 ? <p className="vacio">{g ? T.nadie : T.falta}</p> : (
        <ul className="gente">
          {g.filas.map((f) => (
            <li key={f.id}>
              <Link href={urlCuentas({ cuenta: f.id })}>
                <span className="mini" dangerouslySetInnerHTML={{ __html: blobDe(f, extras) }} />
                <span><b>{f.usuario}</b><small>{f.pais} · {modosDe(f)}</small></span>
                <span className="cuanto"><b>{T.nPartidas(f.partidas)}</b><small>{tiempo(f.segundos)}</small></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {g && g.filas.length < g.total ? <div className="pie-globo"><span className="tenue">{T.primeras(g.filas.length, g.total)}</span></div> : null}
    </Marco>
  );
}
