/**
 * Noticias: lo que entra por RSS, por liga. Una nota se oculta sola o por una
 * palabra bloqueada (que se suma al filtro de apuestas del código y vale para lo
 * ya guardado). Las fuentes se encienden, se apagan o cambian de dirección aquí;
 * una dirección nueva se lee antes de guardarla.
 */
import Link from "next/link";
import { cuando, haceMin } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { bloquearPalabra, fuenteActiva, guardarFuente, ocultarNoticia } from "../../acciones";
import type { Noticia, Noticias as DatosNoticias } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { liga?: string; vista?: string; nota?: string; hecho?: string; error?: string };

function Nota({ n, volver }: { n: Noticia; volver: string }) {
  const oculta = !!n.oculta_en;
  return (
    <aside className="detalle area-det" aria-label="Noticia elegida">
      <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
        {n.imagen_url ? <img src={n.imagen_url} alt="" referrerPolicy="no-referrer" loading="lazy" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, background: "var(--velo)" }} /> : null}
        <h2>{n.titular}</h2>
        <dl>
          <dt>Liga</dt><dd>{n.liga_nombre}</dd>
          <dt>Fuente</dt><dd>{n.fuente} · {cuando(n.publicada_en)}</dd>
          {n.credito ? <><dt>Foto</dt><dd>{n.credito}</dd></> : null}
          {oculta ? <><dt>Oculta</dt><dd>{cuando(n.oculta_en)} · {n.oculta_por ?? "—"}</dd></> : null}
          {n.bloqueada_por ? <><dt>Bloqueada</dt><dd>por la palabra «{n.bloqueada_por}»</dd></> : null}
        </dl>
        <a href={n.url} target="_blank" rel="noopener noreferrer" className="tenue">Abrir la nota en {n.fuente}</a>
      </div>
      <div className="acciones">
        {oculta
          ? <Accion titulo="Volver a mostrarla" accion={ocultarNoticia} volver={volver} campos={{ noticia: String(n.id), ocultar: "no" }} confirmar="Mostrar" nota={n.bloqueada_por ? `Sigue sin verse mientras «${n.bloqueada_por}» esté bloqueada.` : "Vuelve a la pestaña de En vivo de quien juega esa liga."} />
          : n.bloqueada_por ? null
          : <Accion titulo="Ocultar la nota" accion={ocultarNoticia} volver={volver} campos={{ noticia: String(n.id) }} confirmar="Ocultar" peligro nota="Deja de verse en la app y no vuelve a entrar aunque la fuente la siga mandando." />}
      </div>
    </aside>
  );
}

function Lateral({ d, volver }: { d: DatosNoticias; volver: string }) {
  return (
    <div className="area-lat" style={{ display: "grid", gap: 12 }}>
      <section className="caja relleno" aria-labelledby="t-palabras" style={{ display: "grid", gap: 10 }}>
        <h2 id="t-palabras">Palabras bloqueadas</h2>
        <p className="tenue" style={{ margin: 0 }}>Una nota que lleve una de estas en el titular o en su dirección no entra, y si ya estaba deja de verse. Se suman al filtro de apuestas del código.</p>
        {d.bloqueos.length === 0 ? <p className="tenue" style={{ margin: 0 }}>Ninguna todavía.</p> : (
          <ul className="lista-simple">{d.bloqueos.map((b) => (
            <li key={b.palabra}>
              <span><b>«{b.palabra}»</b> <span className="tenue">· {b.notas} nota{b.notas === 1 ? "" : "s"} guardada{b.notas === 1 ? "" : "s"} · {b.por ?? "—"}</span></span>
              <Accion titulo="Desbloquear" accion={bloquearPalabra} volver={volver} campos={{ palabra: b.palabra, agregar: "no" }} confirmar="Desbloquear" nota="Las notas que la llevan vuelven a verse, salvo las ocultas a mano." />
            </li>))}
          </ul>
        )}
        <Accion titulo="Bloquear una palabra" accion={bloquearPalabra} volver={volver} campos={{}} confirmar="Bloquear" peligro nota="Mayúsculas y minúsculas dan igual. Usa la raíz: «cuota» saca también «cuotas».">
          <label><span>Palabra (3 a 40 letras)</span><input type="text" name="palabra" minLength={3} maxLength={40} required autoComplete="off" /></label>
        </Accion>
      </section>
      <section className="caja relleno" aria-labelledby="t-fuentes" style={{ display: "grid", gap: 10 }}>
        <h2 id="t-fuentes">Fuentes</h2>
        <ul className="lista-simple">{d.fuentes.map((f) => (
          <li key={f.id}>
            <span><b>{f.fuente}</b> · {f.liga_nombre} {f.activa ? <span className="chip ok">Encendida</span> : <span className="chip rojo">Apagada</span>}</span>
            <span className="url">{f.url}</span>
            <span className="tenue">{f.en_7d} notas en 7 días · la última {haceMin(f.ultima)}</span>
            {f.activa
              ? <Accion titulo="Apagar" accion={fuenteActiva} volver={volver} campos={{ fuente: String(f.id), activa: "no" }} confirmar="Apagar la fuente" peligro nota="No se piden más notas. Lo ya guardado se queda." />
              : <Accion titulo="Encender" accion={fuenteActiva} volver={volver} campos={{ fuente: String(f.id), activa: "si" }} confirmar="Encender la fuente" nota="Entra en la siguiente pasada de la ingesta." />}
            <Accion titulo="Cambiar la dirección" accion={guardarFuente} volver={volver} campos={{ fuente: String(f.id), liga: f.liga }} confirmar="Probar y guardar" nota="Antes de guardar se lee: sin al menos una nota legible, no se guarda.">
              <label><span>Nombre</span><input type="text" name="nombre" minLength={2} maxLength={40} required defaultValue={f.fuente} /></label>
              <label><span>Dirección del RSS</span><input type="text" inputMode="url" name="url" pattern="https://.+" required defaultValue={f.url} /></label>
            </Accion>
          </li>))}
        </ul>
        <Accion titulo="Agregar una fuente" accion={guardarFuente} volver={volver} campos={{}} confirmar="Probar y guardar" nota="Un RSS en español, por https. Antes de guardar se lee con el mismo lector de la ingesta y se le aplica el filtro de apuestas.">
          <label><span>Liga</span><select name="liga" required defaultValue="">{[<option key="" value="" disabled>Elige</option>, ...d.ligas.map((l) => <option key={l.clave} value={l.clave}>{l.nombre}{l.fuentes ? "" : " · sin fuente"}</option>)]}</select></label>
          <label><span>Nombre del medio</span><input type="text" name="nombre" minLength={2} maxLength={40} required /></label>
          <label><span>Dirección del RSS</span><input type="text" inputMode="url" name="url" pattern="https://.+" required /></label>
        </Accion>
      </section>
    </div>
  );
}

export default async function PaginaNoticias({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const vista = q.vista === "ocultas" ? "ocultas" : "visibles";
  const d = await llamar<DatosNoticias>("admin_noticias", { p_liga: q.liga || null, p_vista: vista });
  const params = (extra: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ liga: q.liga, vista: vista === "ocultas" ? "ocultas" : undefined, ...extra })) if (v) u.set(k, v);
    const s = u.toString();
    return `/panel/noticias${s ? `?${s}` : ""}`;
  };
  const n = q.nota ? d.noticias.find((x) => String(x.id) === q.nota) ?? null : null;
  const volver = params({ nota: n ? String(n.id) : undefined });
  const sinFuente = d.ligas.filter((l) => !l.fuentes).map((l) => l.nombre);
  return (
    <>
      <h1>Noticias</h1>
      <p className="sub">Lo que ve cada quien en En vivo, de las ligas que juega.{sinFuente.length ? ` Sin fuente encendida: ${sinFuente.join(", ")}.` : ""}</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <nav className="pestanas" aria-label="Liga">
        <Link href={params({ liga: "" })} aria-current={!q.liga ? "page" : undefined}>Todas</Link>
        {d.ligas.map((l) => <Link key={l.clave} href={params({ liga: l.clave })} aria-current={q.liga === l.clave ? "page" : undefined}>{l.nombre}{l.en_24h ? <span className="tenue">&nbsp;{l.en_24h}</span> : null}</Link>)}
      </nav>
      <nav className="pestanas" aria-label="Vista">
        <Link href={params({ vista: "" })} aria-current={vista === "visibles" ? "page" : undefined}>Se ven</Link>
        <Link href={params({ vista: "ocultas" })} aria-current={vista === "ocultas" ? "page" : undefined}>Ocultas y bloqueadas</Link>
      </nav>
      <div className="dos areas">
        <div className="caja area-lista">
          {d.noticias.length === 0 ? <p className="vacio">{vista === "ocultas" ? "Ninguna nota oculta ni bloqueada." : "Ninguna nota guardada en esa liga."}</p> : (
            <table className="lista">
              <thead><tr><th scope="col">Nota</th><th scope="col" className="ocultable">Publicada</th></tr></thead>
              <tbody>{d.noticias.map((x) => (
                <tr key={x.id} className={n?.id === x.id ? "elegida" : undefined}>
                  <td><div className="nota-fila">
                    {x.imagen_url ? <img src={x.imagen_url} alt="" referrerPolicy="no-referrer" loading="lazy" /> : <span className="sin-imagen" aria-hidden="true" />}
                    <span><Link className="fila" href={params({ nota: String(x.id) })}>{x.titular}</Link><br />
                      <span className="tenue">{x.liga_nombre} · {x.fuente}</span>
                      {x.oculta_en ? <> <span className="chip rojo">Oculta</span></> : null}{x.bloqueada_por ? <> <span className="chip alerta">«{x.bloqueada_por}»</span></> : null}</span>
                  </div></td>
                  <td className="ocultable tenue">{cuando(x.publicada_en)}</td>
                </tr>))}
              </tbody>
            </table>
          )}
        </div>
        {n ? <Nota n={n} volver={volver} /> : null}
        <Lateral d={d} volver={volver} />
      </div>
    </>
  );
}
