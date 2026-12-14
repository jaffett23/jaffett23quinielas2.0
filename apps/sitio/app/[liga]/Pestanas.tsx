/**
 * Las pestañas por juego de una liga (artefacto 66, pieza 4 · A, elegida el 14 dic 2026): Quiniela,
 * Último en pie y Fantasy, solo los que tiene la liga. Cada pestaña es su dirección, así que son
 * enlaces y no botones: Google sigue las tres.
 */
import Link from "next/link";
import { type Juego, pestanasDe } from "../../lib/juegos-publicos";
import { JUEGOS_TEXTOS as T } from "../../lib/juegos-textos";

export function Pestanas({ clave, actual }: { clave: string; actual: Juego }) {
  const ps = pestanasDe(clave);
  return (
    <nav className="jg-pestanas" aria-label={T.pestanas.aria} style={{ gridTemplateColumns: `repeat(${ps.length}, minmax(0, 1fr))` }}>
      {ps.map((p) => (p.juego === actual
        ? <span key={p.ruta} aria-current="page">{T.pestanas[p.juego]}</span>
        : <Link key={p.ruta} href={`/${p.ruta}`}>{T.pestanas[p.juego]}</Link>))}
    </nav>
  );
}
