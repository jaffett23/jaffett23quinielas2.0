/** Cuentas: buscar por usuario o correo, ver lo básico y suspender o reactivar. Nunca marcadores ni contraseñas. */
import Link from "next/link";
import { cuando, elDia, hasta } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { reactivar, suspender } from "../../acciones";
import type { Cuenta, FilaCuenta } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { q?: string; cuenta?: string; hecho?: string; error?: string };

export default async function Cuentas({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const buscar = (q.q ?? "").trim();
  const filas = buscar.length >= 2 ? await llamar<FilaCuenta[]>("admin_cuentas", { p_buscar: buscar }) : [];
  const c = q.cuenta ? await llamar<Cuenta | null>("admin_cuenta", { p_usuario: q.cuenta }) : null;
  const base = `/panel/cuentas${buscar ? `?q=${encodeURIComponent(buscar)}` : ""}`;
  const une = buscar ? "&" : "?";
  const volver = c ? `${base}${une}cuenta=${c.id}` : base;
  return (
    <>
      <h1>Cuentas</h1>
      <p className="sub">Busca por usuario o por correo.</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <form className="busca" role="search"><input type="search" name="q" defaultValue={buscar} placeholder="Usuario o correo" aria-label="Buscar cuenta" minLength={2} /><button className="boton" type="submit">Buscar</button></form>
      <div className={c ? "dos" : undefined}>
        <div className="caja">
          {buscar.length < 2 ? <p className="vacio">Escribe al menos dos letras.</p> : filas.length === 0 ? <p className="vacio">Ninguna cuenta coincide.</p> : (
            <table className="lista">
              <thead><tr><th scope="col">Usuario</th><th scope="col">Correo</th><th scope="col" className="ocultable">País</th><th scope="col" className="ocultable">Alta</th></tr></thead>
              <tbody>{filas.map((f) => (
                <tr key={f.id} className={c?.id === f.id ? "elegida" : undefined}>
                  <td><Link className="fila" href={`${base}${une}cuenta=${f.id}`}>{f.usuario}</Link>{f.es_ia ? <> <span className="chip reclamo">IA</span></> : null}{f.suspendida_hasta ? <><br /><span className="chip rojo">Suspendida</span></> : null}{f.borrado ? <><br /><span className="chip alerta">Pidió borrarse</span></> : null}</td>
                  <td style={{ overflowWrap: "anywhere" }}>{f.correo ?? "—"}</td><td className="ocultable">{f.pais}</td><td className="ocultable tenue">{elDia(f.alta)}</td>
                </tr>))}
              </tbody>
            </table>
          )}
        </div>
        {c ? (
          <aside className="detalle" aria-label="Detalle de la cuenta">
            <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
              <h2>{c.usuario}</h2>
              {c.suspendida_hasta ? <p className="choca" role="note" style={{ margin: 0 }}>Suspendida {hasta(c.suspendida_hasta)}. {c.suspension_motivo}</p> : null}
              <dl>
                <dt>Correo</dt><dd>{c.correo ?? "—"}</dd>
                <dt>País</dt><dd>{c.pais}</dd>
                <dt>Alta</dt><dd>{elDia(c.alta)}</dd>
                <dt>Última entrada</dt><dd>{cuando(c.ultima_entrada)}</dd>
                <dt>Ligas</dt><dd>{c.ligas.join(", ") || "—"}</dd>
                <dt>Marcadores llenados</dt><dd>{c.predicciones}</dd>
                <dt>Reportes</dt><dd>{c.reportes_hechos} hechos · {c.reportes_recibidos} recibidos</dd>
                <dt>Expulsiones</dt><dd>{c.expulsiones_hechas} hechas · {c.expulsiones_sufridas} sufridas</dd>
                <dt>Bloqueos</dt><dd>{c.bloquea_a ?? 0} hechos · la bloquean {c.bloqueada_por ?? 0}</dd>
                {c.borrado_el ? <><dt>Se borra el</dt><dd>{elDia(c.borrado_el)}</dd></> : null}
              </dl>
              {c.grupos.length ? <div><p className="tenue" style={{ margin: "0 0 4px" }}>Grupos</p><ul style={{ margin: 0, paddingLeft: 18 }}>{c.grupos.map((g) => <li key={g.id}><Link href={`/panel/grupos?grupo=${g.id}`}>{g.nombre}</Link>{g.administra ? " · administra" : ""}</li>)}</ul></div> : null}
            </div>
            <div className="acciones">
              {c.es_admin || c.es_ia ? <p className="tenue">{c.es_ia ? "La cuenta de Pronos no se suspende." : "Una cuenta que administra no se suspende desde aquí."}</p>
                : c.suspendida_hasta ? <Accion titulo="Reactivar la cuenta" accion={reactivar} volver={volver} campos={{ usuario: c.id }} confirmar="Reactivar" />
                : (
                  <Accion titulo="Suspender la cuenta" accion={suspender} volver={volver} campos={{ usuario: c.id }} confirmar="Suspender" peligro nota="Podrá entrar y ver el aviso, pero no llenar marcadores, elegir en Último en pie, crear grupos ni entrar a uno.">
                    <label><span>Por cuánto</span><select name="dias" defaultValue="7"><option value="7">7 días</option><option value="30">30 días</option><option value="indefinido">Indefinido</option></select></label>
                  </Accion>
                )}
            </div>
          </aside>
        ) : null}
      </div>
    </>
  );
}
