/**
 * Tienda: las piezas con su precio, cuántos la tienen y cuántos la llevan puesta.
 * Un precio nuevo vale para las compras nuevas; apagar una pieza la saca de la
 * tienda sin quitársela a nadie. Regalar se puede, también las de logro; quitar es
 * para lo que se dio por error, y lo comprado no se quita.
 *
 * Desde la 078 (artefacto 69 · 5 A, 18 dic 2026) es también un taller: cada pieza se ve
 * puesta y se edita (nombre, rareza, orden), y se crean piezas nuevas, apagadas, como
 * recolor de una del código o desde un archivo SVG.
 */
import Link from "next/link";
import { blobatarSvg, plantillaSvg, SEMILLA_REFERENCIA, type Extras } from "@jaffett23/reglas";
import { ACCION, cifra, cuando, elDia, RANURA, RAREZA, TALLER as T } from "../../../../lib/panel-textos";
import { coloresDePieza, extrasDe, nombrePieza } from "../../../../lib/panel-piezas";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { cambiarArticulo, crearPieza, editarPieza, quitarPieza, regalarPieza } from "../../acciones";
import type { Articulo, FilaArticulo, PiezaBase } from "../../tipos";
import { Resultado } from "../Resultado";
import { type Base, type PiezaTaller, Taller } from "./Taller";

type Busqueda = { ranura?: string; pieza?: string; nueva?: string; hecho?: string; error?: string };
const FILTROS: [string, string][] = [["", "Todas"], ...Object.entries(RANURA), ["vida", "Vida extra"]];
const nombre = (a: { clave: string; nombre_es?: string | null }) => nombrePieza(a.clave, a.nombre_es);
/** La pieza puesta en el Blobatar de referencia. */
const muestra = (clave: string, extras: Extras, chico = true) => blobatarSvg(SEMILLA_REFERENCIA, [clave], { extras, chico, id: `m-${clave}` });

function Estado({ a }: { a: Pick<FilaArticulo, "tipo" | "obtencion" | "activo"> }) {
  if (a.tipo === "vida") return <span className="chip alerta">Coin · apagada</span>;
  if (a.obtencion !== "tienda") return <span className="chip reclamo">Por logro</span>;
  return a.activo ? <span className="chip ok">A la venta</span> : <span className="chip rojo">Apagada</span>;
}

function aTaller(a: Articulo): PiezaTaller {
  return {
    id: a.id, clave: a.clave, ranura: (a.ranura ?? "cabeza") as PiezaTaller["ranura"], rareza: a.rareza, obtencion: a.obtencion, orden: a.orden ?? null,
    tienen: a.tienen ?? 0, nombre_es: a.nombre_es ?? null, nombre_en: a.nombre_en ?? null, nombreCodigo: nombrePieza(a.clave),
    base: a.base ?? null, colores: a.colores ?? null, dibujo: a.dibujo ?? null, coloresBase: a.base ? coloresDePieza(a.base) : [],
  };
}

function Detalle({ a, volver, extras, bases }: { a: Articulo; volver: string; extras: Extras; bases: Base[] }) {
  const vida = a.tipo === "vida", tienda = a.obtencion === "tienda";
  return (
    <aside className="detalle" aria-label={`Detalle de ${nombre(a)}`}>
      <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
        {!vida ? <span className="blob grande" dangerouslySetInnerHTML={{ __html: muestra(a.clave, extras, false) }} /> : null}
        <h2>{nombre(a)}</h2>
        <p style={{ margin: 0 }}><Estado a={a} /> <span className="chip">{RAREZA[a.rareza] ?? a.rareza}</span>{a.ranura ? <> <span className="chip">{RANURA[a.ranura] ?? a.ranura}</span></> : null}</p>
        <dl>
          <dt>Precio</dt><dd>{a.precio != null ? `${cifra.format(a.precio)} ${vida ? "Coin" : "Chispas"}` : "Se gana: no se compra"}</dd>
          <dt>Clave</dt><dd className="tenue">{a.clave}</dd>
          {a.nombre_en ? <><dt>En inglés</dt><dd>{a.nombre_en}</dd></> : null}
          {a.base ? <><dt>{T.hechaDe}</dt><dd>{nombrePieza(a.base)}</dd></> : null}
          {a.creada_en ? <><dt>{T.delPanel}</dt><dd>{elDia(a.creada_en)}{a.creada_por ? ` · ${a.creada_por}` : ""}</dd></> : null}
        </dl>
        {vida ? <p className="nota" style={{ margin: 0 }}>Solo se venderá con Coin, y Coin no se vende en fase 1. El precio queda guardado para cuando exista; encenderla no se puede.</p> : null}
      </div>
      <div className="acciones">
        {!vida ? (
          <details className="accion">
            <summary>{T.editar}</summary>
            <Taller modo="editar" accion={editarPieza} volver={volver} bases={bases} extras={extras} plantilla={plantillaSvg()} pieza={aTaller(a)} />
          </details>
        ) : null}
        {tienda ? (
          <Accion titulo="Cambiar el precio" accion={cambiarArticulo} volver={volver} campos={{ articulo: String(a.id) }} confirmar="Cambiar el precio"
            nota="Vale para las compras nuevas. Quien ya la compró no recibe reembolso ni cobro.">
            <label><span>Precio nuevo (1 a 5,000)</span><input type="text" inputMode="numeric" name="precio" pattern="[0-9]{1,4}" maxLength={4} required defaultValue={a.precio ?? ""} /></label>
          </Accion>
        ) : null}
        {tienda && !vida ? (a.activo
          ? <Accion titulo="Apagar la pieza" accion={cambiarArticulo} volver={volver} campos={{ articulo: String(a.id), activo: "no" }} confirmar="Apagar" peligro nota="Sale de la tienda. Quien ya la tiene la conserva y la puede seguir usando." />
          : <Accion titulo="Encender la pieza" accion={cambiarArticulo} volver={volver} campos={{ articulo: String(a.id), activo: "si" }} confirmar="Encender" nota="Vuelve a la tienda con su precio." />) : null}
        {!vida ? (
          <>
            <Accion titulo="Regalarla a una cuenta" accion={regalarPieza} volver={volver} campos={{ articulo: String(a.id) }} confirmar="Regalar"
              nota={tienda ? "No le cuesta Chispas. Queda anotado quién la regaló." : "Para reponer un logro que no llegó por una avería. Queda anotado quién la regaló."}>
              <label><span>Usuario</span><input type="text" name="cuenta" required maxLength={20} autoComplete="off" /></label>
            </Accion>
            <Accion titulo="Quitársela a una cuenta" accion={quitarPieza} volver={volver} campos={{ articulo: String(a.id) }} confirmar="Quitar" peligro
              nota={`Para lo que se dio por error: si la compró, no se quita. Si la lleva puesta, se la quita también.${tienda ? "" : " Ojo: si de verdad cumplió el logro, la siguiente pasada se la vuelve a dar."}`}>
              <label><span>Usuario</span><input type="text" name="cuenta" required maxLength={20} autoComplete="off" /></label>
            </Accion>
          </>
        ) : null}
      </div>
      <div className="caja relleno">
        <h2>Quién la tiene</h2>
        {a.quienes.length === 0 ? <p className="tenue" style={{ margin: 0 }}>Nadie todavía.</p> : (
          <ul className="lista-simple">{a.quienes.map((q) => (
            <li key={q.usuario}><span><b>{q.usuario}</b>{q.puesta ? <> <span className="chip ok">Puesta</span></> : null}{q.regalada_por ? <> <span className="chip alerta">Regalo de {q.regalada_por}</span></> : null}{q.comprada ? <> <span className="chip">Comprada</span></> : null}</span>
              <span className="tenue">desde el {elDia(q.desde)}</span></li>))}
          </ul>
        )}
        {a.quienes.length === 40 ? <p className="tenue" style={{ margin: "8px 0 0" }}>Las 40 más recientes.</p> : null}
      </div>
      {a.historial.length ? (
        <div className="caja relleno">
          <h2>Cambios a mano</h2>
          <ul className="lista-simple">{a.historial.map((h, i) => (
            <li key={i}><span>{ACCION[h.accion] ?? h.accion}{h.usuario ? ` · ${h.usuario}` : ""}{h.accion === "articulo_cambiado" && h.precio_antes !== h.precio ? ` · ${h.precio_antes} → ${h.precio}` : ""}</span>
              <span className="tenue">{cuando(h.fecha)} · {h.por ?? "—"}{h.motivo ? ` · ${h.motivo}` : ""}</span></li>))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}

export default async function PaginaTienda({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const [todas, a, piezas] = await Promise.all([
    llamar<FilaArticulo[]>("admin_catalogo"),
    q.pieza ? llamar<Articulo | null>("admin_articulo", { p_articulo: Number(q.pieza) }) : Promise.resolve(null),
    llamar<PiezaBase[]>("piezas_extra").catch(() => []),
  ]);
  const extras = extrasDe(piezas);
  const nueva = q.nueva === "archivo" ? "archivo" : q.nueva === "recolor" ? "recolor" : null;
  // Se recolorea una pieza del código que tenga colores propios (no la vida ni otra del panel).
  const bases: Base[] = todas.filter((f) => f.tipo !== "vida" && !f.nueva && f.ranura).map((f) => ({ clave: f.clave, nombre: nombre(f), ranura: f.ranura as Base["ranura"], colores: coloresDePieza(f.clave) })).filter((b) => b.colores.length > 0);
  const ranura = q.ranura ?? "";
  const filas = todas.filter((f) => (ranura === "" ? true : ranura === "vida" ? f.tipo === "vida" : f.ranura === ranura));
  const base = `/panel/tienda${ranura ? `?ranura=${ranura}` : ""}`;
  const une = ranura ? "&" : "?";
  const volver = a ? `${base}${une}pieza=${a.id}` : base;
  const venta = todas.filter((f) => f.obtencion === "tienda" && f.activo && f.tipo !== "vida").length;
  const puestas = todas.reduce((s, f) => s + f.puestos, 0), compras = todas.reduce((s, f) => s + f.compras_30, 0);
  return (
    <>
      <h1>Tienda</h1>
      <p className="sub">{venta} piezas a la venta · {todas.filter((f) => f.obtencion !== "tienda").length} por logro · {cifra.format(compras)} {compras === 1 ? "compra" : "compras"} en 30 días · {cifra.format(puestas)} {puestas === 1 ? "pieza puesta" : "piezas puestas"} ahora.</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <div className="barra-tienda">
        <nav className="pestanas" aria-label="Ranura">
          {FILTROS.map(([k, v]) => <Link key={k} href={`/panel/tienda${k ? `?ranura=${k}` : ""}`} aria-current={ranura === k ? "page" : undefined}>{v}</Link>)}
        </nav>
        <Link className="boton" href="/panel/tienda?nueva=recolor" aria-current={nueva ? "page" : undefined}>+ {T.nueva}</Link>
      </div>
      <div className={a || nueva ? "dos" : undefined}>
        <div className="caja">
          {filas.length === 0 ? <p className="vacio">Ninguna pieza en esa ranura.</p> : (
            <table className="lista">
              <thead><tr><th scope="col">Pieza</th><th scope="col">Precio</th><th scope="col">La tienen</th><th scope="col" className="ocultable">Compras 30 d</th></tr></thead>
              <tbody>{filas.map((f) => (
                <tr key={f.id} className={a?.id === f.id ? "elegida" : undefined}>
                  <td><div className="con-muestra">{f.tipo !== "vida" ? <span className="mini" dangerouslySetInnerHTML={{ __html: muestra(f.clave, extras) }} /> : <span className="mini" />}<span><Link className="fila" href={`${base}${une}pieza=${f.id}`}>{nombre(f)}</Link>{f.nueva ? <> <span className="chip reclamo">{T.delPanel}</span></> : null}<br /><span className="tenue">{f.ranura ? `${RANURA[f.ranura]} · ` : ""}{RAREZA[f.rareza] ?? f.rareza}</span> <Estado a={f} /></span></div></td>
                  <td className="monto">{f.precio != null ? cifra.format(f.precio) : "—"}{f.tipo === "vida" ? <><br /><span className="tenue">Coin</span></> : null}</td>
                  <td>{cifra.format(f.tienen)}<br /><span className="tenue">{f.puestos} puesta{f.puestos === 1 ? "" : "s"}{f.regaladas ? ` · ${f.regaladas} regalo${f.regaladas === 1 ? "" : "s"}` : ""}</span></td>
                  <td className="ocultable">{f.compras_30}</td>
                </tr>))}
              </tbody>
            </table>
          )}
        </div>
        {nueva ? (
          <aside className="detalle" aria-label={T.nueva}>
            <div className="caja relleno" style={{ display: "grid", gap: 12 }}>
              <h2>{T.nueva}</h2>
              <nav className="pestanas" aria-label={T.nueva}>
                <Link href="/panel/tienda?nueva=recolor" aria-current={nueva === "recolor" ? "page" : undefined}>{T.recolor}</Link>
                <Link href="/panel/tienda?nueva=archivo" aria-current={nueva === "archivo" ? "page" : undefined}>{T.archivo}</Link>
              </nav>
              <Taller key={nueva} modo={nueva} accion={crearPieza} volver={`/panel/tienda?nueva=${nueva}`} bases={bases} extras={extras} plantilla={plantillaSvg()} />
            </div>
          </aside>
        ) : a ? <Detalle a={a} volver={volver} extras={extras} bases={bases} /> : null}
      </div>
    </>
  );
}
