/** Cuánta gente juega los minijuegos y cuánto tiempo (090), con las mismas tarjetas del tablero. */
import Link from "next/link";
import { modos, tarjetasMinijuegos } from "../../../../lib/panel-minijuegos";
import { MINIJUEGOS as T } from "../../../../lib/panel-textos";
import type { Minijuegos as Datos } from "../../tipos";
import { Dibujo } from "./Vista";

export function Minijuegos({ d, abierta }: { d: Datos; abierta: boolean }) {
  const filas = modos(d);
  return (
    <section className="embudo" aria-labelledby="minijuegos-titulo">
      <h2 id="minijuegos-titulo">{T.titulo}</h2>
      <div className="diez">
        {tarjetasMinijuegos(d).map((k) => (
          <section key={k.clave} className={`tarjeta${k.clave === "personas" ? ` clic${abierta ? " abierta" : ""}` : ""}`} aria-label={k.rotulo}>
            <h3 className="rot">{k.clave === "personas" ? <Link className="estira" href="/panel/tablero?cajon=minijuegos" scroll={false}>{k.rotulo}</Link> : k.rotulo}</h3>
            <div className="fila-cifra">
              <span className="cifra">{k.cifra}</span>
              {k.cambio ? <span className={`chip ${k.cambio.clase}`}>{k.cambio.texto}</span> : null}
            </div>
            {k.grafico ? <Dibujo g={k.grafico} /> : null}
            <span className="tenue">{k.pie}</span>
          </section>
        ))}
      </div>
      <div className="caja">
        {filas.length === 0 ? <p className="tenue">{T.nadie}</p> : (
          <table className="lista embudo-tabla">
            <thead><tr>{T.columnas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{filas.map((f) => <tr key={f.clave}>{f.celdas.map((c, i) => (i === 0 ? <th key={i} scope="row">{c}</th> : <td key={i}>{c}</td>))}</tr>)}</tbody>
          </table>
        )}
        <p className="tenue">{T.pie(d.desde)}</p>
      </div>
    </section>
  );
}
