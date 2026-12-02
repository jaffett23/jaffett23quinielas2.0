/**
 * Salud (variante A con la franja de incidencias de la C): lo raro arriba, con su
 * arreglo a un clic; debajo, el cupo de API-Sports, Pronos, noticias y lo demás
 * que hace la tarea; y las seis ligas con su última corrida y «Correr ahora».
 */
import { medir, type Medida } from "@jaffett23/reglas";
import Link from "next/link";
import { cuando, elDia, haceMin, INCIDENCIA } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { correrIngesta } from "../../acciones";
import type { Incidencia, Salud as DatosSalud } from "../../tipos";
import { Resultado } from "../Resultado";

const cifra = new Intl.NumberFormat("es-MX", { useGrouping: "always" } as Intl.NumberFormatOptions);
const NIVEL = { bien: "Bien", atento: "Atento", alto: "Alto" };

function Cupo({ m, nombre }: { m: Medida | null; nombre: string }) {
  if (!m) return <div className="tarjeta"><span className="rot">Cupo de {nombre}</span><span className="tenue">Sin datos todavía.</span></div>;
  return (
    <div className="tarjeta" aria-label={`Cupo de ${nombre}: ${m.usadas} de ${m.limite}`}>
      <span className="rot">Cupo de {nombre}<span className={`chip ${m.nivel}`}>{NIVEL[m.nivel]}</span></span>
      <span className="cifra">{cifra.format(m.usadas)}<span className="tenue" style={{ fontSize: 13, fontWeight: 600 }}> de {cifra.format(m.limite)}</span></span>
      <div className="barra" role="presentation"><span className={`nivel-${m.nivel}`} style={{ width: `${Math.min(100, m.parte * 100)}%` }} /></div>
      <span className="tenue">A este ritmo, {cifra.format(m.ritmo)} al cerrar el día · máximo en 14 días: {cifra.format(m.maximo)}</span>
      <div className="historia" aria-hidden="true">{m.historia.map((d, i) => <span key={d.dia} className={i === m.historia.length - 1 ? "hoy" : undefined} style={{ height: `${Math.max(4, (d.usadas / Math.max(1, m.maximo)) * 100)}%` }} />)}</div>
      <span className="tenue">{m.plan ? `Plan ${m.plan}` : "Plan sin dato"}{m.vence ? ` · vence el ${elDia(m.vence)}` : ""}</span>
    </div>
  );
}

/** A dónde lleva el arreglo de cada incidencia. */
function arreglo(i: Incidencia): { href: string; texto: string } | null {
  if (i.tipo === "imagenes") return { href: "/panel/imagenes?vista=rechazadas", texto: "Ver las rechazadas" };
  if (i.tipo === "abuso") return { href: `/panel/chispas?cuenta=${i.clave.slice("abuso:".length)}`, texto: "Abrir su libro" };
  if (i.partido_id) return { href: `/panel/partidos?partido=${i.partido_id}${i.liga ? `&liga=${i.liga}` : ""}`, texto: "Abrir el partido" };
  if (i.liga) return { href: `#liga-${i.liga}`, texto: "Ver la liga" };
  return null;
}

export default async function Salud({ searchParams }: { searchParams: Promise<{ hecho?: string; error?: string }> }) {
  const q = await searchParams;
  const s = await llamar<DatosSalud>("admin_salud");
  const futbol = medir(s.consumo, "futbol"), nfl = medir(s.consumo, "americano");
  return (
    <>
      <h1>Salud</h1>
      <p className="sub">La tarea programada, el cupo de API-Sports y lo que pide atención. Revisado {cuando(s.ahora)}.</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <section className="franja" aria-label="Incidencias">
        {s.incidencias.length === 0 ? <p className="aviso bien" style={{ margin: 0 }}>Nada pide atención.</p> : s.incidencias.map((i) => {
          const a = arreglo(i);
          return (
            <div key={i.clave} className={`incidencia${i.correo ? " correo" : ""}`} role="status">
              <span><b>{i.titulo}</b>{i.detalle ? <span className="tenue"> · {i.detalle}</span> : null}<br /><span className="tenue">{INCIDENCIA[i.tipo] ?? i.tipo}{i.correo ? " · se avisa por correo" : ""}</span></span>
              {a ? <Link href={a.href}>{a.texto}</Link> : null}
            </div>
          );
        })}
      </section>
      <div className="tarjetas">
        <Cupo m={futbol} nombre="futbol" />
        <Cupo m={nfl} nombre="NFL" />
        <div className="tarjeta"><span className="rot">Pronos</span><span className="cifra">{s.pronos.llenados_24h}</span><span className="tenue">marcadores en 24 h · {s.pronos.con_voz_24h} con la razón escrita por el modelo</span><span className="tenue">{s.pronos.por_llenar_48h} por llenar en 48 h{s.pronos.sin_linea_48h ? ` · ${s.pronos.sin_linea_48h} aún sin línea` : ""}</span></div>
        <div className="tarjeta"><span className="rot">Noticias</span><span className="cifra">{s.noticias.en_24h}</span><span className="tenue">nuevas en 24 h · la última {haceMin(s.noticias.ultima)}</span></div>
        <div className="tarjeta"><span className="rot">Lo demás</span><span className="tenue">{s.otros.retos_pagados_24h} retos pagados y {s.otros.logros_24h} logros entregados en 24 h</span><span className="tenue">{s.otros.cuentas_por_borrar} cuentas esperando su borrado</span></div>
      </div>
      <h2>Ligas</h2>
      <div className="caja">
        <table className="lista">
          <thead><tr><th scope="col">Liga</th><th scope="col">Última corrida</th><th scope="col" className="ocultable">24 h</th><th scope="col" className="ocultable">Ahora</th><th scope="col"><span className="sr-only">Acción</span></th></tr></thead>
          <tbody>{s.ligas.map((l) => {
            const mal = !!l.ultima?.error;
            return (
              <tr key={l.clave} id={`liga-${l.clave}`}>
                <td><Link className="fila" href={`/panel/partidos?liga=${l.clave}`}>{l.nombre}</Link>{l.fijados ? <><br /><span className="chip alerta">{l.fijados} marcadores fijados</span></> : null}</td>
                <td>{l.ultima ? <><span className={`chip ${mal ? "alto" : "ok"}`}>{mal ? "Falló" : "Bien"}</span> {haceMin(l.ultima.en)} · {l.ultima.modo}{l.ultima.partidos != null ? ` · ${l.ultima.partidos} partidos, ${l.ultima.cambios} cambios` : ""}</> : "Nunca ha corrido"}
                  {mal ? <><br /><span className="tenue" style={{ color: "var(--rojo)" }}>{l.ultima!.error}</span><br /><span className="tenue">Última buena: {haceMin(l.ultima_buena)}</span></> : null}</td>
                <td className="ocultable tenue">{l.corridas_24h} corridas{l.fallas_24h ? `, ${l.fallas_24h} fallas` : ""}</td>
                <td className="ocultable tenue">{l.en_juego ? `${l.en_juego} en juego` : l.proximo ? `Sigue ${cuando(l.proximo)}` : "—"}</td>
                <td style={{ minWidth: 150 }}>
                  <Accion titulo="Correr ahora" accion={correrIngesta} volver="/panel/salud" campos={{ liga: l.clave }} confirmar={`Correr ${l.nombre}`} nota="Pide el calendario y los marcadores de esta liga y los aplica. Gasta del mismo cupo diario. Una vez cada 5 minutos." />
                </td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </>
  );
}
