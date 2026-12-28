/**
 * La prueba cerrada de Android (marketing, docs/etapa-6/74 · D2, 080). Quien juega en la app web
 * desde un Android deja su Gmail; aquí salen los que falta agregar a la lista «Braulio» de la pista
 * «alpha» en Play Console. Se copian, se pegan allá y se marcan: al marcarlos, a cada persona se
 * le enciende el paso 2 («Acepta la prueba»). La base vuelve a pedir rol y segundo factor.
 * Ya agregadas, desde aquí se les mandan las instrucciones por correo (092, artefacto 95 · B).
 */
import { cuando } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { enviarInstruccionesAndroid, marcarAndroid } from "../../acciones";
import type { PruebaAndroid } from "../../tipos";
import { Resultado } from "../Resultado";
import { BotonEnviar } from "./BotonEnviar";
import { CopiarCorreos } from "./CopiarCorreos";

type Busqueda = { hecho?: string; error?: string };
const ESTADO = { prueba: "Prueba cerrada: se piden Gmail", tienda: "Ya en Google Play", apagado: "Aviso apagado" } as const;

export default async function PaginaAndroid({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const d = await llamar<PruebaAndroid>("admin_prueba_android").catch(() => null);
  return (
    <>
      <h1>Android</h1>
      <p className="sub">Quien pidió entrar a la prueba desde la app web. Cópialos, pégalos en Play Console › Prueba cerrada › alpha › Verificadores › lista «Braulio» y márcalos aquí.</p>
      <Resultado hecho={q.hecho} error={q.error ?? (d ? undefined : "fallo")} />
      {d ? (
        <>
          <p><span className={d.estado === "prueba" ? "chip ok" : "chip"}>{ESTADO[d.estado]}</span> <span className="tenue">· {d.agregadas} agregadas</span></p>
          {d.pendientes.length === 0 ? <div className="caja relleno"><p className="vacio">Nadie espera.</p></div> : (
            <form action={marcarAndroid} style={{ display: "grid", gap: 12 }}>
              <input type="hidden" name="volver" value="/panel/android" />
              <div className="caja">
                <table className="lista">
                  <thead><tr><th scope="col">Marcar</th><th scope="col">Correo</th><th scope="col">Cuenta</th><th scope="col">Pidió</th></tr></thead>
                  <tbody>{d.pendientes.map((p) => (
                    <tr key={p.usuario_id}>
                      <td><input type="checkbox" name="usuario" value={p.usuario_id} defaultChecked aria-label={`Marcar ${p.correo}`} /></td>
                      <td>{p.correo}</td>
                      <td>{p.usuario}</td>
                      <td className="tenue">{cuando(p.pedido_en)}</td>
                    </tr>))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <CopiarCorreos correos={d.pendientes.map((p) => p.correo)} />
                <button type="submit" className="boton">Marcar agregados</button>
              </div>
            </form>
          )}
          {d.agregadas_lista?.length ? (
            <section style={{ marginTop: 28 }}>
              <h2>Agregadas</h2>
              <div className="caja">
                <table className="lista">
                  <thead><tr><th scope="col">Cuenta</th><th scope="col">Instrucciones</th></tr></thead>
                  <tbody>{d.agregadas_lista.map((p) => (
                    <tr key={p.usuario_id}>
                      <td style={{ overflowWrap: "anywhere" }}><b>{p.usuario}</b><br /><span className="tenue">{p.correo}</span></td>
                      <td>
                        <form action={enviarInstruccionesAndroid} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                          <input type="hidden" name="usuario" value={p.usuario_id} />
                          <input type="hidden" name="vez" value={p.instrucciones_en ?? "primera"} />
                          <BotonEnviar otraVez={p.instrucciones_en !== null} usuario={p.usuario} />
                          {p.instrucciones_en ? <span className="tenue">Enviadas el {cuando(p.instrucciones_en)}</span> : null}
                        </form>
                      </td>
                    </tr>))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </>
  );
}
