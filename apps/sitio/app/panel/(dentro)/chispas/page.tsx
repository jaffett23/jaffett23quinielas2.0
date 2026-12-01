/**
 * Chispas: si la moneda está sana (lo emitido contra lo gastado), quién se sale de
 * lo normal y el libro de una cuenta, con el ajuste a mano. El libro no se edita:
 * un ajuste es un asiento nuevo, ±1,000 como mucho y nunca por debajo de cero.
 */
import Link from "next/link";
import { cifra, conSigno, cuando, elDia, MOVIMIENTO, PIEZA, RETO } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { ajustarChispas } from "../../acciones";
import type { Chispas as DatosChispas, Libro, Senal } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { cuenta?: string; hecho?: string; error?: string };
const corto = new Intl.DateTimeFormat("es-MX", { day: "numeric", timeZone: "UTC" });

/** Qué dice un asiento: el reto con su jornada, la pieza comprada o quién ajustó y por qué. */
function porque(motivo: string, detalle: string | null): string {
  if (!detalle) return MOVIMIENTO[motivo] ?? motivo;
  if (motivo === "reto") { const [tipo = "", ...resto] = detalle.split(" · "); return `${RETO[tipo] ?? tipo}${resto.length ? ` · ${resto.join(" · ")}` : ""}`; }
  if (motivo.startsWith("compra_articulo")) return `Compró ${PIEZA[detalle] ?? detalle}`;
  if (motivo === "ajuste_admin") return `Ajuste de ${detalle}`;
  return MOVIMIENTO[motivo] ?? motivo;
}

function Grafica({ dias }: { dias: DatosChispas["dias"] }) {
  const max = Math.max(1, ...dias.flatMap((d) => [d.emitidas, d.gastadas]));
  const emitidas = dias.reduce((s, d) => s + d.emitidas, 0), gastadas = dias.reduce((s, d) => s + d.gastadas, 0);
  return (
    <figure className="caja relleno grafica" style={{ margin: 0 }}>
      <figcaption>
        <span className="rot">14 días</span>
        <span className="leyenda"><i className="emitida" /> Emitidas {cifra.format(emitidas)}</span>
        <span className="leyenda"><i className="gastada" /> Gastadas {cifra.format(gastadas)}</span>
      </figcaption>
      <div className="barras" role="img" aria-label={`En 14 días se emitieron ${emitidas} Chispas y se gastaron ${gastadas}.`}>
        {dias.map((d) => (
          <div key={d.dia} className="dia" title={`${elDia(d.dia + "T12:00:00Z")}: +${d.emitidas} / −${d.gastadas}`}>
            <div className="par">
              <span className="emitida" style={{ height: `${(d.emitidas / max) * 100}%` }} />
              <span className="gastada" style={{ height: `${(d.gastadas / max) * 100}%` }} />
            </div>
            <span className="eje">{corto.format(new Date(d.dia + "T12:00:00Z"))}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

function Senales({ senales }: { senales: Senal[] }) {
  if (!senales.length) return <p className="aviso bien" style={{ margin: 0 }}>Nadie ganó más de 3 veces la mediana en 7 días.</p>;
  return (
    <>{senales.map((s) => (
      <div key={s.usuario_id} className="incidencia" role="status">
        <span><b>{s.usuario} ganó {cifra.format(s.ganado)} Chispas en 7 días</b><br /><span className="tenue">{s.veces} veces la mediana ({s.mediana}). Solo es una señal: revisa su libro antes de hacer nada.</span></span>
        <Link href={`/panel/chispas?cuenta=${s.usuario_id}`}>Abrir su libro</Link>
      </div>
    ))}</>
  );
}

function Detalle({ l, volver }: { l: Libro; volver: string }) {
  return (
    <aside className="detalle" aria-label={`Libro de ${l.usuario}`}>
      <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
        <h2>{l.usuario}</h2>
        <p className="marcador-grande" style={{ margin: 0 }}>{cifra.format(l.chispas)} <span className="tenue" style={{ fontSize: 14, fontWeight: 600 }}>Chispas</span></p>
        <dl>
          <dt>Ganó en 7 días</dt><dd>{cifra.format(l.ganado_7)}{l.senal ? <> <span className="chip alerta">{l.senal.veces}× la mediana</span></> : null}</dd>
          <dt>Coin</dt><dd>{cifra.format(l.coin)} <span className="tenue">· no se vende en fase 1</span></dd>
          {l.es_ia ? <><dt>Cuenta</dt><dd>Pronos: no se ajusta</dd></> : null}
        </dl>
      </div>
      {l.es_ia ? null : (
        <div className="acciones">
          <Accion titulo="Ajustar el saldo" accion={ajustarChispas} volver={volver} campos={{ cuenta: l.id }} confirmar="Asentar el ajuste" peligro
            nota="Es un asiento nuevo en su libro: nada se edita ni se borra. Hasta 1,000 por asiento; un descuento no puede dejarlo por debajo de cero. Nadie recibe aviso.">
            <div className="renglon">
              <label><span>Movimiento</span><select name="sentido" defaultValue="abonar"><option value="abonar">Abonar</option><option value="descontar">Descontar</option></select></label>
              <label><span>Chispas (1 a 1,000)</span><input type="text" inputMode="numeric" name="monto" pattern="[0-9]{1,4}" maxLength={4} required /></label>
            </div>
          </Accion>
        </div>
      )}
      <div className="caja">
        {l.movimientos.length === 0 ? <p className="vacio">Su libro está vacío.</p> : (
          <table className="lista">
            <thead><tr><th scope="col">Movimiento</th><th scope="col" style={{ textAlign: "right" }}>Chispas</th></tr></thead>
            <tbody>{l.movimientos.map((m) => (
              <tr key={m.id}>
                <td>{porque(m.motivo, m.detalle)}<br /><span className="tenue">{cuando(m.fecha)}{m.origen === "comprada" ? " · Coin" : ""}</span></td>
                <td className={m.monto > 0 ? "monto mas" : "monto menos"}>{conSigno(m.monto)}</td>
              </tr>))}
            </tbody>
          </table>
        )}
      </div>
    </aside>
  );
}

export default async function PaginaChispas({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const [c, l] = await Promise.all([
    llamar<DatosChispas>("admin_chispas"),
    q.cuenta ? llamar<Libro>("admin_libro", { p_cuenta: q.cuenta }).catch(() => null) : Promise.resolve(null),
  ]);
  const volver = l ? `/panel/chispas?cuenta=${l.id}` : "/panel/chispas";
  const t = c.totales;
  return (
    <>
      <h1>Chispas</h1>
      <p className="sub">Lo que se emite con los retos contra lo que se gasta en la tienda. Revisado {cuando(c.ahora)}.</p>
      <Resultado hecho={q.hecho} error={q.error ?? (q.cuenta && !l ? "cuenta_no_encontrada" : undefined)} />
      <section className="franja" aria-label="Señales de abuso"><Senales senales={c.senales} /></section>
      <div className="tarjetas">
        <div className="tarjeta"><span className="rot">Emitidas en 7 días</span><span className="cifra">{cifra.format(t.emitidas_7)}</span><span className="tenue">{cifra.format(t.emitidas_30)} en 30 días</span></div>
        <div className="tarjeta"><span className="rot">Gastadas en 7 días</span><span className="cifra">{cifra.format(t.gastadas_7)}</span><span className="tenue">{cifra.format(t.gastadas_30)} en 30 días</span></div>
        <div className="tarjeta"><span className="rot">En circulación</span><span className="cifra">{cifra.format(c.circulacion.chispas)}</span><span className="tenue">en {cifra.format(c.circulacion.cuentas)} cuentas con saldo</span></div>
        <div className="tarjeta"><span className="rot">Ajustes a mano</span><span className="cifra">{cifra.format(t.ajustes_30)}</span><span className="tenue">abonado y descontado en 30 días</span></div>
      </div>
      <div className="tres">
        <Grafica dias={c.dias} />
        <div className="caja">
          <table className="lista">
            <caption className="rot-tabla">Por motivo · 30 días</caption>
            <tbody>{c.por_motivo.length ? c.por_motivo.map((m) => <tr key={m.motivo}><td>{MOVIMIENTO[m.motivo] ?? m.motivo}<br /><span className="tenue">{m.asientos} {m.asientos === 1 ? "asiento" : "asientos"}</span></td><td className={m.chispas > 0 ? "monto mas" : "monto menos"}>{conSigno(m.chispas)}</td></tr>)
              : <tr><td className="tenue">Sin movimientos en 30 días.</td></tr>}</tbody>
          </table>
        </div>
        <div className="caja">
          <table className="lista">
            <caption className="rot-tabla">Saldos más altos</caption>
            <tbody>{c.saldos.length ? c.saldos.map((s) => <tr key={s.id}><td><Link className="fila" href={`/panel/chispas?cuenta=${s.id}`}>{s.usuario}</Link></td><td className="monto">{cifra.format(s.chispas)}</td></tr>)
              : <tr><td className="tenue">Nadie tiene Chispas todavía.</td></tr>}</tbody>
          </table>
        </div>
      </div>
      <form className="busca" role="search"><input type="search" name="cuenta" defaultValue={l?.usuario ?? ""} placeholder="Usuario" aria-label="Abrir el libro de una cuenta" /><button className="boton" type="submit">Abrir su libro</button></form>
      <div className={l ? "dos" : undefined}>
        <div className="caja">
          {c.recientes.length === 0 ? <p className="vacio">El libro está vacío: nadie ha cobrado ni gastado.</p> : (
            <table className="lista">
              <thead><tr><th scope="col">Cuenta</th><th scope="col">Movimiento</th><th scope="col" style={{ textAlign: "right" }}>Chispas</th></tr></thead>
              <tbody>{c.recientes.map((m) => (
                <tr key={m.id} className={l?.id === m.cuenta ? "elegida" : undefined}>
                  <td><Link className="fila" href={`/panel/chispas?cuenta=${m.cuenta}`}>{m.usuario}</Link><br /><span className="tenue">{cuando(m.fecha)}</span></td>
                  <td>{MOVIMIENTO[m.motivo] ?? m.motivo}</td>
                  <td className={m.monto > 0 ? "monto mas" : "monto menos"}>{conSigno(m.monto)}</td>
                </tr>))}
              </tbody>
            </table>
          )}
        </div>
        {l ? <Detalle l={l} volver={volver} /> : null}
      </div>
    </>
  );
}
