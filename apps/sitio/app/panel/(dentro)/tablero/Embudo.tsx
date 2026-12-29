/** «Quien llega» (085): la cifra «juega y vuelve», las semanas de llegada y los pasos sin nombres. */
import { juegaYVuelve, pasos, renglones } from "../../../../lib/panel-embudo";
import { EMBUDO as T } from "../../../../lib/panel-textos";
import type { Embudo as Datos } from "../../tipos";

export function Embudo({ d }: { d: Datos }) {
  const jyv = juegaYVuelve(d);
  const filas = renglones(d);
  return (
    <section className="embudo" aria-labelledby="embudo-titulo">
      <h2 id="embudo-titulo">{T.titulo}</h2>
      <div className="caja embudo-lema">
        {jyv ? <><span className="cifra">{jyv.deDiez}<small>/10</small></span><p><strong>{T.lema(jyv.deDiez)}</strong><span className="tenue">{T.base(jyv.base)}</span></p></> : <p><strong>{T.sinLema}</strong></p>}
      </div>
      <div className="caja">
        {filas.length === 0 ? <p className="tenue">{T.nadie}</p> : (
          <table className="lista embudo-tabla">
            <thead><tr>{T.columnas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.semana}>
                  <th scope="row">{T.semana(f.semana)}{f.completa ? null : <span className="tenue"> · {T.enCurso}</span>}</th>
                  {f.celdas.map((c, i) => <td key={T.columnas[i + 1]}>{c.texto}{c.parte != null ? <span className="tenue"> {c.parte} %</span> : null}{c.nota ? <span className="tenue"> · {c.nota}</span> : null}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="tenue">{T.pie} {d.visitas_desde ? T.sinVisitas(d.visitas_desde) : null}</p>
      </div>
      <div className="caja">
        <h3>{T.pasos}</h3>
        {d.pasos_desde ? (
          <ol className="embudo-pasos">
            {pasos(d).map((p) => <li key={p.clave}><span>{p.rotulo}</span><span className="barra" aria-hidden="true"><span className="tono-magenta" style={{ width: `${p.ancho}%` }} /></span><b>{p.n}</b></li>)}
          </ol>
        ) : null}
        <p className="tenue">{T.piePasos(d.pasos_desde)}</p>
      </div>
    </section>
  );
}
