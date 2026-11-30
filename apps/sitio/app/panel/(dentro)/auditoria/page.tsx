/** Auditoría: quién hizo qué, cuándo y por qué. Solo lectura. */
import { ACCION, cuando } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import type { FilaAuditoria } from "../../tipos";

export default async function Auditoria() {
  const filas = await llamar<FilaAuditoria[]>("admin_auditoria", { p_limite: 200 });
  return (
    <>
      <h1>Auditoría</h1>
      <p className="sub">Las últimas 200 acciones de administración. No se edita ni se borra.</p>
      <div className="caja">
        {filas.length === 0 ? <p className="vacio">Aún no hay acciones.</p> : (
          <table className="lista">
            <thead><tr><th scope="col">Cuándo</th><th scope="col">Quién</th><th scope="col">Qué</th><th scope="col">Sobre</th><th scope="col">Motivo</th></tr></thead>
            <tbody>{filas.map((f) => (
              <tr key={f.id}><td className="tenue" style={{ whiteSpace: "nowrap" }}>{cuando(f.fecha)}</td><td>{f.por ?? "—"}</td><td><b>{ACCION[f.accion] ?? f.accion}</b></td><td>{[f.grupo, f.usuario].filter(Boolean).join(" · ") || "—"}</td><td>{f.motivo ?? "—"}</td></tr>))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
