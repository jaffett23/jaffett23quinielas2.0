/** Grupos: buscar por nombre o código, ver miembros y movimientos, y renombrar, pasar a privado o archivar. */
import Link from "next/link";
import { cuando, elDia, MOTIVO } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { archivarGrupo, grupoAPrivado, levantarVeto, quitarAdministracion, quitarImagen, renombrarGrupo } from "../../acciones";
import type { FilaGrupo, Grupo } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { q?: string; filtro?: string; grupo?: string; hecho?: string; error?: string };

export default async function Grupos({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const nuevos = q.filtro === "publicos_nuevos";
  const filas = await llamar<FilaGrupo[]>("admin_grupos", { p_buscar: q.q ?? null, p_filtro: nuevos ? "publicos_nuevos" : null });
  const g = q.grupo ? await llamar<Grupo | null>("admin_grupo", { p_grupo: q.grupo }) : null;
  const u = new URLSearchParams();
  if (q.q) u.set("q", q.q);
  if (nuevos) u.set("filtro", "publicos_nuevos");
  const base = `/panel/grupos${u.size ? `?${u}` : ""}`;
  const une = u.size ? "&" : "?";
  const volver = g ? `${base}${une}grupo=${g.id}` : base;
  return (
    <>
      <h1>Grupos</h1>
      <p className="sub">{nuevos ? "Los públicos creados en 7 días: su nombre salió directo al catálogo. Renombra o pasa a privado lo que no deba estar ahí." : "Los más nuevos arriba. Busca por nombre o por código."}</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <nav className="pestanas" aria-label="Filtro">
        <Link href="/panel/grupos" aria-current={nuevos ? undefined : "page"}>Todos</Link>
        <Link href="/panel/grupos?filtro=publicos_nuevos" aria-current={nuevos ? "page" : undefined}>Públicos nuevos · 7 días</Link>
      </nav>
      <form className="busca" role="search">{nuevos ? <input type="hidden" name="filtro" value="publicos_nuevos" /> : null}<input type="search" name="q" defaultValue={q.q ?? ""} placeholder="Nombre o código" aria-label="Buscar grupo" /><button className="boton" type="submit">Buscar</button></form>
      <div className={g ? "dos" : undefined}>
        <div className="caja">
          {filas.length === 0 ? <p className="vacio">{nuevos ? "Nadie creó un grupo público en 7 días." : "Ningún grupo con ese nombre o código."}</p> : (
            <table className="lista">
              <thead><tr><th scope="col">Grupo</th><th scope="col" className="ocultable">Liga</th><th scope="col">Administra</th><th scope="col">Miembros</th><th scope="col" className="ocultable">Creado</th></tr></thead>
              <tbody>{filas.map((f) => (
                <tr key={f.id} className={g?.id === f.id ? "elegida" : undefined}>
                  <td><Link className="fila" href={`${base}${une}grupo=${f.id}`}>{f.nombre}</Link><br /><span className="chip">{f.publico ? "Público" : "Privado"}</span>{f.archivado ? <> <span className="chip rojo">Archivado</span></> : null}{f.expulsiones > 0 ? <> <span className="chip alerta">{f.expulsiones} expulsiones</span></> : null}</td>
                  <td className="ocultable">{f.liga}</td><td>{f.administra ?? "—"}</td><td>{f.miembros}</td><td className="ocultable tenue">{elDia(f.creado_en)}</td>
                </tr>))}
              </tbody>
            </table>
          )}
        </div>
        {g ? (
          <aside className="detalle" aria-label="Detalle del grupo">
            <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
              {g.imagen ? <img src={g.imagen} alt={`Imagen de ${g.nombre}`} style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, background: "var(--velo)" }} /> : null}
              <h2>{g.nombre}</h2>
              <dl>
                <dt>Liga</dt><dd>{g.liga} · {g.modalidad === "quiniela" ? "Quiniela" : "Último en pie"}</dd>
                <dt>Entrada</dt><dd>{g.publico ? "Público" : "Privado"} · código {g.codigo}</dd>
                <dt>Administra</dt><dd>{g.administra ?? "—"}</dd>
                <dt>Creado</dt><dd>{elDia(g.creado_en)}</dd>
                <dt>Imagen</dt><dd>{g.imagen ? "Foto aprobada por el filtro" : g.portada ? `Portada de la casa: ${g.portada}` : "Su sigla"}{g.imagenes.length ? ` · ${g.imagenes.length} subida${g.imagenes.length === 1 ? "" : "s"} (${g.imagenes.filter((i) => i.estado === "rechazada").length} rechazadas)` : ""}</dd>
                {g.archivado_en ? <><dt>Archivado</dt><dd>{cuando(g.archivado_en)}</dd></> : null}
              </dl>
              <div><p className="tenue" style={{ margin: "0 0 4px" }}>{g.miembros.length} miembros</p>
                <ul style={{ margin: 0, paddingLeft: 18 }}>{g.miembros.map((m) => <li key={m.usuario}>{m.usuario}{m.administra ? " · administra" : ""} <span className="tenue">desde el {elDia(m.unido_en)}</span></li>)}</ul></div>
              {g.movimientos.length ? <div><p className="tenue" style={{ margin: "0 0 4px" }}>Movimientos</p>
                <ul style={{ margin: 0, paddingLeft: 18 }}>{g.movimientos.map((m) => <li key={m.id}>{m.por ?? "—"} sacó a {m.usuario} · {MOTIVO[m.motivo] ?? m.motivo} · {elDia(m.fecha)}{m.reclamo ? " · reclamó" : ""}{m.vetado ? " · vetado" : ""}</li>)}</ul></div> : null}
            </div>
            <div className="acciones">
              {g.movimientos.filter((m) => m.vetado).map((m) => <Accion key={m.id} titulo={`Levantar el veto de ${m.usuario}`} accion={levantarVeto} volver={volver} campos={{ expulsion: String(m.id) }} confirmar="Levantar el veto" />)}
              {g.archivado_en ? <Accion titulo="Reabrir el grupo" accion={archivarGrupo} volver={volver} campos={{ grupo: g.id, archivar: "no" }} confirmar="Reabrir el grupo" /> : (
                <>
                  {g.imagen ? <Accion titulo="Quitar la imagen" accion={quitarImagen} volver={volver} campos={{ grupo: g.id }} confirmar="Quitar la imagen" peligro nota="Vuelve a su sigla. Para vetar a quien la subió, hazlo desde Imágenes." /> : null}
                  <Accion titulo="Renombrar" accion={renombrarGrupo} volver={volver} campos={{ grupo: g.id }} confirmar="Renombrar"><label><span>Nombre nuevo (3 a 40 letras)</span><input type="text" name="nombre" minLength={3} maxLength={40} required defaultValue={g.nombre} /></label></Accion>
                  {g.publico ? <Accion titulo="Pasar a privado" accion={grupoAPrivado} volver={volver} campos={{ grupo: g.id }} confirmar="Pasar a privado" nota="Sale del catálogo: solo se entra con el código." /> : null}
                  <Accion titulo="Quitarle la administración" accion={quitarAdministracion} volver={volver} campos={{ grupo: g.id }} confirmar="Quitar la administración" peligro nota={`${g.administra ?? "Quien administra"} deja de administrarlo. Pasa al miembro más antiguo.`} />
                  <Accion titulo="Archivar el grupo" accion={archivarGrupo} volver={volver} campos={{ grupo: g.id }} confirmar="Archivar el grupo" peligro nota="Nadie podrá entrar ni verlo. La historia se conserva y se puede reabrir." />
                </>
              )}
            </div>
          </aside>
        ) : null}
      </div>
    </>
  );
}
