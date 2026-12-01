/**
 * Retos: los cuatro de Pronos con su monto y lo que pagaron. Un reto guarda su
 * monto al crearse, así que cambiarlo vale para los nuevos; apagarlo deja de
 * crearlos y los abiertos se resuelven como estaban.
 */
import Link from "next/link";
import { cifra, cuando, RETO } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { cambiarReto } from "../../acciones";
import type { Reto } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { reto?: string; hecho?: string; error?: string };
const AMBITO = { jornada: "Por jornada, en cada liga", semana: "Por semana, entre todas las ligas" };

function Detalle({ r, volver }: { r: Reto; volver: string }) {
  return (
    <aside className="detalle" aria-label={`Detalle de ${RETO[r.tipo] ?? r.tipo}`}>
      <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
        <h2>{RETO[r.tipo] ?? r.tipo}</h2>
        <p className="marcador-grande" style={{ margin: 0 }}>{cifra.format(r.monedas)} <span className="tenue" style={{ fontSize: 14, fontWeight: 600 }}>Chispas</span></p>
        <p style={{ margin: 0 }}>{r.activo ? <span className="chip ok">Encendido</span> : <span className="chip rojo">Apagado</span>}</p>
        <dl>
          <dt>Se juega</dt><dd>{AMBITO[r.ambito]}</dd>
          <dt>7 días</dt><dd>{r.cobrados_7} cobrados · {cifra.format(r.chispas_7)} Chispas</dd>
          <dt>30 días</dt><dd>{r.cobrados_30} cobrados · {r.perdidos_30} perdidos · {cifra.format(r.chispas_30)} Chispas</dd>
          {r.abiertos_otro_monto ? <><dt>Abiertos</dt><dd>{r.abiertos_otro_monto} con otro monto: se pagan con el suyo</dd></> : null}
        </dl>
      </div>
      <div className="acciones">
        <Accion titulo="Cambiar el monto" accion={cambiarReto} volver={volver} campos={{ tipo: r.tipo }} confirmar="Cambiar el monto"
          nota="Vale para los retos que se creen desde ahora. Los que ya están abiertos pagan lo que decían al crearse.">
          <label><span>Chispas (0 a 1,000)</span><input type="text" inputMode="numeric" name="monedas" pattern="[0-9]{1,4}" maxLength={4} required defaultValue={r.monedas} /></label>
        </Accion>
        {r.activo
          ? <Accion titulo="Apagar el reto" accion={cambiarReto} volver={volver} campos={{ tipo: r.tipo, activo: "no" }} confirmar="Apagar" peligro nota="No se crean nuevos. Los abiertos se resuelven y pagan como estaban." />
          : <Accion titulo="Encender el reto" accion={cambiarReto} volver={volver} campos={{ tipo: r.tipo, activo: "si" }} confirmar="Encender" nota="Se vuelve a crear en las jornadas que empiecen." />}
      </div>
      {r.historial.length ? (
        <div className="caja relleno">
          <h2>Cambios a mano</h2>
          <ul className="lista-simple">{r.historial.map((h, i) => (
            <li key={i}><span>{h.antes !== h.monedas ? `${h.antes} → ${h.monedas} Chispas` : h.activo ? "Encendido" : "Apagado"}</span>
              <span className="tenue">{cuando(h.fecha)} · {h.por ?? "—"}{h.motivo ? ` · ${h.motivo}` : ""}</span></li>))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}

export default async function PaginaRetos({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const retos = await llamar<Reto[]>("admin_retos");
  const r = retos.find((x) => x.tipo === q.reto) ?? null;
  const volver = r ? `/panel/retos?reto=${r.tipo}` : "/panel/retos";
  const pagado = retos.reduce((s, x) => s + x.chispas_30, 0);
  return (
    <>
      <h1>Retos</h1>
      <p className="sub">Lo que paga Pronos. {cifra.format(pagado)} Chispas pagadas en 30 días.</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <div className={r ? "dos" : undefined}>
        <div className="caja">
          <table className="lista">
            <thead><tr><th scope="col">Reto</th><th scope="col">Monto</th><th scope="col">Cobrados</th><th scope="col" className="ocultable">Pagado 30 d</th></tr></thead>
            <tbody>{retos.map((x) => (
              <tr key={x.tipo} className={r?.tipo === x.tipo ? "elegida" : undefined}>
                <td><Link className="fila" href={`/panel/retos?reto=${x.tipo}`}>{RETO[x.tipo] ?? x.tipo}</Link><br /><span className="tenue">{x.ambito === "semana" ? "Semanal" : "Por jornada"}</span>{x.activo ? null : <> <span className="chip rojo">Apagado</span></>}</td>
                <td className="monto">{cifra.format(x.monedas)}</td>
                <td>{x.cobrados_7} <span className="tenue">en 7 d</span><br /><span className="tenue">{x.cobrados_30} en 30 d</span></td>
                <td className="ocultable monto">{cifra.format(x.chispas_30)}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
        {r ? <Detalle r={r} volver={volver} /> : null}
      </div>
    </>
  );
}
