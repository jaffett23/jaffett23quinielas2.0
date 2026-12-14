/**
 * «Cómo se juega» · A Cuatro fichas (artefacto 66, elegida el 14 dic 2026): el «Así se cuenta» de
 * la quiniela, para Último en pie y para Fantasy. Los textos, en lib/juegos-textos.ts.
 */
import Link from "next/link";
import { JUEGOS_TEXTOS as T } from "../../lib/juegos-textos";

const CORAZON = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.4C1 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.6h2c.7-1.4 2.2-2.6 4.3-2.6 3.7 0 5.7 3.8 4.3 7.1C19.5 16.4 12 21 12 21Z" fill="currentColor" /></svg>;

/** Cuántas ediciones tiene la liga: dos en las de 38 jornadas, una en la NFL y una por torneo en la Liga MX. */
const ediciones = (clave: string) => (clave === "nfl" ? T.uep.como.ediciones.una : clave === "liga-mx" ? T.uep.como.ediciones.torneo : T.uep.como.ediciones.dos);

export function ComoSeJuega({ juego, clave }: { juego: "ultimo-en-pie" | "fantasy"; clave: string }) {
  const c = juego === "ultimo-en-pie" ? T.uep.como : T.fantasy.como;
  return (
    <section className="pt-seccion">
      <h2>{c.titulo}</h2>
      <ul className="pt-rejilla jg-fichas">
        {c.fichas.map((f) => (
          <li key={f.titulo} className="pt-vidrio jg-ficha">
            <span className={`jg-ic ${f.clase}`}>{f.marca === "corazon" ? CORAZON : f.marca === "ed" ? (clave === "nfl" || clave === "liga-mx" ? "1" : "2") : f.marca}</span>
            <h3>{f.titulo}</h3>
            <p>{f.marca === "ed" ? ediciones(clave) : f.texto}</p>
          </li>
        ))}
      </ul>
      <p className="pt-nota"><Link className="lg-enlace" href="/reglas">{T.reglas}</Link></p>
    </section>
  );
}
