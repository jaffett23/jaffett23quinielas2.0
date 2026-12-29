/** Las diez tarjetas, sin la lectura: la página la hace y le pasa lo que contestó la base. */
import Link from "next/link";
import { CAJON, TABLERO as T } from "../../../../lib/panel-textos";
import { type Grafico, tarjetas } from "../../../../lib/panel-tablero";
import type { Tablero } from "../../tipos";

export function Dibujo({ g }: { g: Grafico }) {
  if (g.tipo === "barritas") {
    const ultima = g.barras.length - 1;
    return <div className="historia barritas" aria-hidden="true">{g.barras.map((b, i) => <span key={i} className={i === ultima ? "hoy" : undefined} style={{ height: `${Math.max(4, b.alto)}%` }} data-t={b.titulo} />)}</div>;
  }
  if (g.tipo === "medidor") return <div className="barra" aria-hidden="true"><span className={`tono-${g.tono}`} style={{ width: `${Math.min(100, g.parte)}%` }} /></div>;
  return <div className="partes" aria-hidden="true">{g.partes.filter((p) => p.n > 0).map((p, i) => <span key={i} className={`tono-${p.tono}`} style={{ flexGrow: p.n }} />)}</div>;
}

/** Cada tarjeta lleva a su lista: un cajón aquí mismo, o la página de Grupos. */
const destino = (clave: string) => (clave === "grupos" ? "/panel/grupos" : CAJON[clave] ? `/panel/tablero?cajon=${clave}` : null);

export function Vista({ t, abierta }: { t: Tablero; abierta?: string }) {
  return (
    <>
      <h1>{T.titulo}</h1>
      <p className="sub">{T.sub(t.hoy, t.ahora)}</p>
      <div className="diez">
        {tarjetas(t).map((k) => (
          <section key={k.clave} className={`tarjeta${destino(k.clave) ? " clic" : ""}${abierta === k.clave ? " abierta" : ""}`} aria-label={k.rotulo}>
            <h2 className="rot">{destino(k.clave) ? <Link className="estira" href={destino(k.clave)!} scroll={false}>{k.rotulo}</Link> : k.rotulo}</h2>
            <div className="fila-cifra">
              <span className="cifra">{k.cifra}</span>
              {k.cambio ? <span className={`chip ${k.cambio.clase}`}>{k.cambio.texto}</span> : k.chip ? <span className="chip sube">{k.chip}</span> : null}
            </div>
            {k.grafico ? <Dibujo g={k.grafico} /> : null}
            <span className="tenue">{k.pie}</span>
            {k.pie2 ? <span className="tenue">{k.pie2}</span> : null}
          </section>
        ))}
      </div>
      <p className="tenue pie-tablero">{T.pie} {T.visitas(t.activas.con_visitas_desde)}</p>
    </>
  );
}
