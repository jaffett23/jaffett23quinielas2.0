/**
 * La bandeja única (variante A): todo lo que pide respuesta en una sola cola,
 * lo más viejo arriba, con el detalle del caso elegido a la derecha. Desde la 078
 * (artefacto 69, D2) vive en /panel/bandeja: se llega desde la campana.
 */
import Link from "next/link";
import { cuando, elDia, espera, MOTIVO } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { archivarGrupo, atender, levantarVeto, quitarAdministracion, quitarImagen } from "../../acciones";
import { type Caso, type FilaBandeja, UMBRAL_REVISAR } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { caso?: string; vista?: string; hecho?: string; error?: string };

function Detalle({ c, volver }: { c: Caso; volver: string }) {
  const r = c.retrato ?? {};
  return (
    <aside className="detalle" aria-label="Detalle del caso">
      <div className="caja relleno" style={{ display: "grid", gap: 12 }}>
        <div>
          <span className={`chip ${c.tipo}`}>{c.tipo === "reclamo" ? "Reclamo de expulsión" : "Reporte"}</span>
          <h2 style={{ marginTop: 8 }}>{c.de?.usuario ?? "Alguien"} {c.tipo === "reclamo" ? "reclama que lo sacaron de" : "reporta"} {c.grupo?.nombre ?? c.contra?.usuario ?? "—"}</h2>
          <p className="tenue">{cuando(c.creado_en)} · {espera(c.creado_en)}</p>
        </div>
        {c.motivo === "imagen" && r.imagen ? <img src={r.imagen} alt="La imagen reportada, como estaba al reportarla" style={{ width: "100%", maxWidth: 420, aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, background: "var(--velo)" }} /> : null}
        {c.detalle ? <blockquote className="cita">{c.detalle}</blockquote> : <p className="tenue">No escribió nada.</p>}
        {c.choca ? <p className="choca" role="note">El motivo fue «Inactivo», pero la base no lo tenía como inactivo cuando lo sacaron.</p> : null}
        <dl>
          <dt>Motivo dado</dt><dd>{MOTIVO[c.expulsion?.motivo ?? c.motivo] ?? c.motivo}</dd>
          {c.contra ? <><dt>{c.tipo === "reclamo" ? "Lo sacó" : "Contra"}</dt><dd>{c.contra.usuario}{c.contra.reclamos_30 >= UMBRAL_REVISAR ? <> <span className="chip revisar">A revisar · {c.contra.reclamos_30} reclamos en 30 días</span></> : null}</dd></> : null}
          {c.grupo ? <><dt>Grupo</dt><dd><Link href={`/panel/grupos?grupo=${c.grupo.id}`}>{c.grupo.nombre}</Link> · {c.grupo.publico ? "público" : "privado"} · {c.grupo.miembros} miembros{c.grupo.archivado ? " · archivado" : ""}</dd><dt>Lo administra</dt><dd>{c.grupo.administra ?? "—"}</dd></> : null}
          {c.expulsion ? <><dt>Lo sacaron</dt><dd>{cuando(c.expulsion.fecha)} · {c.expulsion.vetado ? "sigue vetado" : "veto levantado"}</dd></> : null}
          {r.puesto != null ? <><dt>Puesto al salir</dt><dd>{r.puesto}.º de {r.miembros ?? "—"}</dd></> : null}
          {r.inactivo != null ? <><dt>¿Inactivo?</dt><dd>{r.inactivo ? "Sí: dos jornadas sin llenar" : "No, según la base"}</dd></> : null}
          {r.unido_en ? <><dt>Entró al grupo</dt><dd>{elDia(r.unido_en)}</dd></> : null}
        </dl>
        {c.contra && c.contra.ultimas.length ? (
          <div>
            <p className="tenue" style={{ margin: "0 0 4px" }}>Últimas expulsiones de {c.contra.usuario} ({c.contra.expulsiones_30} en 30 días)</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>{c.contra.ultimas.map((u, i) => <li key={i}>{u.usuario} · {MOTIVO[u.motivo] ?? u.motivo} · {elDia(u.fecha)}{u.reclamo ? " · reclamó" : ""}</li>)}</ul>
          </div>
        ) : null}
      </div>
      {c.atendido_en ? (
        <div className="caja relleno"><p style={{ margin: 0 }}><b>Atendido</b> el {cuando(c.atendido_en)} por {c.atendido_por ?? "—"}.</p>{c.nota ? <p className="tenue" style={{ margin: "6px 0 0" }}>{c.nota}</p> : null}</div>
      ) : (
        <div className="acciones">
          <Accion titulo="Marcar atendido" accion={atender} volver={volver} campos={{ id: String(c.id) }} confirmar="Marcar atendido" motivoOpcional nota="El caso sale de la bandeja. Las demás acciones se hacen antes." />
          {c.motivo === "imagen" && c.grupo && !c.grupo.archivado ? <Accion titulo="Quitar la imagen" accion={quitarImagen} volver={volver} campos={{ grupo: c.grupo.id }} confirmar="Quitar la imagen" peligro nota="El grupo vuelve a su sigla. Los escudos y logotipos están permitidos: no son motivo por sí solos." /> : null}
          {c.expulsion?.vetado ? <Accion titulo="Levantar el veto" accion={levantarVeto} volver={volver} campos={{ expulsion: String(c.expulsion.id) }} confirmar="Levantar el veto" nota={`${c.de?.usuario ?? "La persona"} podrá volver a entrar al grupo. No la regresa: le deja volver.`} /> : null}
          {c.grupo && !c.grupo.archivado && c.tipo === "reclamo" ? <Accion titulo="Quitarle la administración" accion={quitarAdministracion} volver={volver} campos={{ grupo: c.grupo.id }} confirmar="Quitar la administración" peligro nota={`${c.grupo.administra ?? "Quien administra"} deja de administrar ${c.grupo.nombre}. Pasa al miembro más antiguo.`} /> : null}
          {c.grupo && !c.grupo.archivado ? <Accion titulo="Archivar el grupo" accion={archivarGrupo} volver={volver} campos={{ grupo: c.grupo.id }} confirmar="Archivar el grupo" peligro nota="Nadie podrá entrar ni verlo. La historia se conserva y se puede reabrir." /> : null}
        </div>
      )}
    </aside>
  );
}

export default async function Bandeja({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const atendidos = q.vista === "atendidos";
  const filas = await llamar<FilaBandeja[]>("admin_bandeja", { p_atendidos: atendidos });
  const caso = q.caso ? await llamar<Caso | null>("admin_caso", { p_id: Number(q.caso) }) : null;
  const base = atendidos ? "/panel/bandeja?vista=atendidos" : "/panel/bandeja";
  const enlace = (id: number) => `${base}${atendidos ? "&" : "?"}caso=${id}`;
  return (
    <>
      <h1>Bandeja</h1>
      <p className="sub">Reclamos de expulsión y reportes, lo más viejo arriba.</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <div className="pestanas" role="navigation" aria-label="Estado de los casos">
        <Link href="/panel/bandeja" aria-current={!atendidos ? "page" : undefined}>Pendientes</Link>
        <Link href="/panel/bandeja?vista=atendidos" aria-current={atendidos ? "page" : undefined}>Atendidos</Link>
      </div>
      <div className={caso ? "dos" : undefined}>
        <div className="caja">
          {filas.length === 0 ? <p className="vacio">{atendidos ? "Aún no se ha atendido ningún caso." : "Nada pendiente."}</p> : (
            <table className="lista">
              <thead><tr><th scope="col">Caso</th><th scope="col">Quién</th><th scope="col" className="ocultable">Grupo</th><th scope="col">{atendidos ? "Atendido" : "Espera"}</th></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.id} className={caso?.id === f.id ? "elegida" : undefined}>
                    <td><Link className="fila" href={enlace(f.id)}>{MOTIVO[f.motivo] ?? f.motivo}</Link><br /><span className={`chip ${f.tipo}`}>{f.tipo === "reclamo" ? "Reclamo" : "Reporte"}</span></td>
                    <td>{f.de ?? "—"} <span className="tenue">contra</span> {f.contra ?? (f.grupo ? `el grupo ${f.grupo}` : "—")}{f.reclamos_30 >= UMBRAL_REVISAR ? <><br /><span className="chip revisar">A revisar · {f.reclamos_30} reclamos</span></> : null}{f.prioridad ? <><br /><span className="chip rojo">Prioridad · {f.reportantes_7d} personas en 7 días</span></> : null}</td>
                    <td className="ocultable">{f.grupo ?? "—"}</td>
                    <td className="tenue">{atendidos ? cuando(f.atendido_en) : espera(f.creado_en)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {caso ? <Detalle c={caso} volver={base} /> : null}
      </div>
    </>
  );
}
