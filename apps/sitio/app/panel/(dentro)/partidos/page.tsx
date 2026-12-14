/**
 * Partidos: elegir liga y jornada, abrir un partido y, a la derecha, corregir su
 * marcador, su hora o moverlo de jornada. Lo corregido queda FIJADO: la ingesta no lo pisa
 * hasta soltarlo. Lo movido también. Cada cambio vuelve a calificar su jornada.
 */
import Link from "next/link";
import { cuando, ESTATUS, paraCampo } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { ACCION } from "../../../../lib/panel-textos";
import { Accion } from "../../Accion";
import { anunciarTemporada, coronar, corregirHora, corregirMarcador, moverPartido, soltarHora, soltarJornada, soltarMarcador } from "../../acciones";
import type { Partido, Partidos as DatosPartidos } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { liga?: string; jornada?: string; partido?: string; hecho?: string; error?: string };
const LIGAS: [string, string][] = [["nfl", "NFL"], ["liga-mx", "Liga MX"], ["laliga", "LaLiga"], ["premier", "Premier"], ["serie-a", "Serie A"], ["champions", "Champions"]];

function Detalle({ p, volver }: { p: Partido; volver: string }) {
  const marcador = p.goles_local != null ? `${p.goles_local} – ${p.goles_visitante}` : "—";
  return (
    <aside className="detalle" aria-label="Detalle del partido">
      <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
        <h2>{p.local} – {p.visitante}</h2>
        <p className="marcador-grande" style={{ margin: 0 }}>{marcador}</p>
        <p style={{ margin: 0 }}><span className="chip">{ESTATUS[p.estatus] ?? p.estatus}</span>{p.marcador_fijado ? <> <span className="chip alerta">Marcador fijado</span></> : null}{p.jornada_fijada ? <> <span className="chip alerta">Jornada fijada</span></> : null}{p.hora_fijada ? <> <span className="chip alerta">Hora fijada{p.hora_fuente === "espn" ? " · segunda fuente" : p.hora_fuente === "panel" ? " · a mano" : ""}</span></> : null}</p>
        <dl>
          <dt>Liga</dt><dd>{p.liga_nombre} · {p.jornada.nombre}</dd>
          <dt>Empieza</dt><dd>{cuando(p.inicia_en)}</dd>
          {p.hora_fijada && p.hora_proveedor ? <><dt>El proveedor dice</dt><dd className="tenue">{cuando(p.hora_proveedor)}</dd></> : null}
          <dt>Actualizado</dt><dd>{cuando(p.actualizado_en)}</dd>
          <dt>Calificado</dt><dd>{p.calificado_en ? cuando(p.calificado_en) : "Aún no"}</dd>
          <dt>Lo afecta</dt><dd>{p.predicciones} marcadores · {p.elecciones_uep} elecciones de Último en pie</dd>
          <dt>Proveedor</dt><dd className="tenue">{p.externo ?? "—"}</dd>
        </dl>
        {p.historial.length ? <div><p className="tenue" style={{ margin: "0 0 4px" }}>Cambios a mano</p><ul style={{ margin: 0, paddingLeft: 18 }}>{p.historial.map((h, i) => <li key={i}>{ACCION[h.accion] ?? h.accion} · {cuando(h.fecha)} · {h.por ?? "—"}{h.motivo ? <><br /><span className="tenue">{h.motivo}</span></> : null}</li>)}</ul></div> : null}
      </div>
      <div className="acciones">
        <Accion titulo="Corregir el marcador" accion={corregirMarcador} volver={volver} campos={{ partido: String(p.id) }} confirmar="Corregir y fijar" peligro
          nota={`Vuelve a calificar ${p.jornada.nombre}: puntos, tablas, Último en pie y retos. Queda fijado: la ingesta no lo pisa hasta que lo sueltes. Es silencioso: nadie recibe aviso.`}>
          <div className="renglon">
            <label><span>{p.local}</span><input type="text" inputMode="numeric" name="local" pattern="[0-9]*" maxLength={3} defaultValue={p.goles_local ?? ""} /></label>
            <label><span>{p.visitante}</span><input type="text" inputMode="numeric" name="visitante" pattern="[0-9]*" maxLength={3} defaultValue={p.goles_visitante ?? ""} /></label>
          </div>
          <label><span>Estatus</span><select name="estatus" defaultValue={p.estatus}>{Object.entries(ESTATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          {p.jornada.tipo === "eliminatoria" ? <label><span>Penales (solo con empate)</span><select name="penales" defaultValue={p.penales ?? ""}><option value="">Sin penales</option><option value="local">Pasa {p.local}</option><option value="visitante">Pasa {p.visitante}</option></select></label> : null}
        </Accion>
        {p.marcador_fijado ? <Accion titulo="Soltar el marcador" accion={soltarMarcador} volver={volver} campos={{ partido: String(p.id) }} confirmar="Soltar" nota="La siguiente pasada de la ingesta escribe lo que diga el proveedor." /> : null}
        {p.estatus === "programado" ? (
          <Accion titulo="Corregir la hora" accion={corregirHora} volver={volver} campos={{ partido: String(p.id) }} confirmar="Corregir y fijar" peligro
            nota={`Mueve también el cierre de las predicciones y los recordatorios. Queda fijada: la ingesta no la pisa hasta que la sueltes. Lo ven ${p.predicciones} marcadores ya guardados; nadie recibe aviso.`}>
            <label><span>Fecha y hora (Ciudad de México)</span><input type="datetime-local" name="hora" defaultValue={paraCampo(p.inicia_en)} required /></label>
          </Accion>
        ) : null}
        {p.hora_fijada ? <Accion titulo="Soltar la hora" accion={soltarHora} volver={volver} campos={{ partido: String(p.id) }} confirmar="Soltar" nota={`Vuelve a la hora del proveedor${p.hora_proveedor ? ` (${cuando(p.hora_proveedor)})` : ""} y la ingesta la sigue desde ahí.`} /> : null}
        <Accion titulo="Mover a otra jornada" accion={moverPartido} volver={volver} campos={{ partido: String(p.id) }} confirmar="Mover y fijar" peligro nota="Para un aplazado o un partido mal agrupado. Queda fijado en esa jornada y se vuelven a calificar las dos.">
          <label><span>Jornada destino</span><select name="jornada" defaultValue="" required><option value="" disabled>Elige</option>{p.jornadas.filter((j) => j.id !== p.jornada.id).map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}</select></label>
        </Accion>
        {p.jornada_fijada ? <Accion titulo="Soltar la jornada" accion={soltarJornada} volver={volver} campos={{ partido: String(p.id) }} confirmar="Soltar" nota="La ingesta vuelve a decidir su jornada en la siguiente pasada completa." /> : null}
      </div>
    </aside>
  );
}

export default async function PaginaPartidos({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const p = q.partido ? await llamar<Partido | null>("admin_partido", { p_partido: Number(q.partido) }) : null;
  const liga = q.liga ?? p?.liga ?? "laliga";
  const datos = await llamar<DatosPartidos | null>("admin_partidos", { p_liga: liga, p_jornada: q.jornada ? Number(q.jornada) : p && !q.liga ? p.jornada.id : null });
  const base = `/panel/partidos?liga=${liga}${datos ? `&jornada=${datos.jornada}` : ""}`;
  const volver = p ? `${base}&partido=${p.id}` : base;
  return (
    <>
      <h1>Partidos</h1>
      <p className="sub">Corregir un marcador, una hora o mover un partido de jornada.</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <form className="busca" style={{ flexWrap: "wrap" }}>
        <label style={{ flex: "1 1 160px" }}><span>Liga</span><select name="liga" defaultValue={liga}>{LIGAS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {datos ? <label style={{ flex: "1 1 200px" }}><span>Jornada</span><select name="jornada" defaultValue={String(datos.jornada)}>{datos.jornadas.map((j) => <option key={j.id} value={j.id}>{j.nombre} · {j.partidos} partidos</option>)}</select></label> : null}
        <button className="boton" type="submit" style={{ alignSelf: "end" }}>Ver</button>
      </form>
      <div className="acciones" style={{ marginBottom: 12 }}>
        <Accion titulo="Anunciar una temporada" accion={anunciarTemporada} volver={base} campos={{}} confirmar="Anunciar"
          nota="Para crear grupos de Último en pie antes de que exista el calendario. Usa el nombre exacto con que lo publica el proveedor (por ejemplo «Clausura 2027»): así la ingesta adopta esta temporada con sus jornadas y los grupos que la esperan arrancan solos. La fecha es aproximada: alimenta la cuenta regresiva.">
          <label><span>Liga</span><select name="liga" defaultValue="liga-mx">{LIGAS.filter(([k]) => k !== "champions").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label><span>Nombre</span><input type="text" name="nombre" minLength={4} maxLength={30} required /></label>
          <label><span>Arranca más o menos el</span><input type="date" name="inicia" required /></label>
        </Accion>
        <Accion titulo="Coronar una temporada" accion={coronar} volver={base} campos={{}} confirmar="Coronar" peligro
          nota="Corona la temporada más reciente de esa liga que ya jugó su última ronda (Final, Super Bowl o jornada 38). No espera las 12 horas de la coronación automática. No se deshace: el podio queda escrito para siempre, se entregan anillo y trofeo, y sale la ceremonia en la app y el aviso a quien jugó.">
          <label><span>Liga</span><select name="liga" defaultValue={liga}>{LIGAS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </Accion>
      </div>
      <div className={p ? "dos" : undefined}>
        <div className="caja">
          {!datos || datos.partidos.length === 0 ? <p className="vacio">Esa jornada no tiene partidos.</p> : (
            <table className="lista">
              <thead><tr><th scope="col">Partido</th><th scope="col">Marcador</th><th scope="col" className="ocultable">Empieza</th></tr></thead>
              <tbody>{datos.partidos.map((f) => (
                <tr key={f.id} className={p?.id === f.id ? "elegida" : undefined}>
                  <td><Link className="fila" href={`${base}&partido=${f.id}`}>{f.local} – {f.visitante}</Link>{f.marcador_fijado ? <> <span className="chip alerta">Fijado</span></> : null}{f.jornada_fijada ? <> <span className="chip alerta">Movido</span></> : null}</td>
                  <td>{f.goles_local != null ? `${f.goles_local} – ${f.goles_visitante}` : "—"}<br /><span className="tenue">{ESTATUS[f.estatus] ?? f.estatus}{f.minuto ? ` · ${f.minuto}` : ""}</span></td>
                  <td className="ocultable tenue">{cuando(f.inicia_en)}</td>
                </tr>))}
              </tbody>
            </table>
          )}
        </div>
        {p ? <Detalle p={p} volver={volver} /> : null}
      </div>
    </>
  );
}
