/**
 * Salud (variante A con la franja de incidencias de la C): lo raro arriba, con su
 * arreglo a un clic; debajo, el cupo de API-Sports, Pronos, noticias y lo demás
 * que hace la tarea; y las seis ligas con su última corrida y «Correr ahora».
 */
import { medir, type Medida } from "@jaffett23/reglas";
import Link from "next/link";
import { cuando, dolares, elDia, haceMin, INCIDENCIA, PRONOS_CONSUMO as P, tokens } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { correrIngesta } from "../../acciones";
import type { ConsumoPronos, Incidencia, Salud as DatosSalud } from "../../tipos";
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

/** Lo que gasta la voz de Pronos (078 · 6 A, D10): tope al mes; al llegar, se calla hasta el día 1. */
function Consumo({ c }: { c: ConsumoPronos }) {
  const nivel = !c.puede || c.pct >= 100 ? "alto" : c.pct >= 80 ? "atento" : "bien";
  const max = Math.max(0.0001, ...c.serie.map((d) => d.costo));
  const usos = Object.entries(c.por_uso);
  return (
    <section id="pronos" className="tarjeta consumo" aria-label={P.titulo}>
      <span className="rot">{P.titulo}{!c.puede ? <span className="chip alto">{P.callada}</span> : null}</span>
      <div className="fila-cifra"><span className="cifra">{dolares(c.gastado)}<span className="tenue" style={{ fontSize: 13, fontWeight: 600 }}> de {dolares(c.tope)}</span></span><span className={`chip ${nivel}`}>{Math.round(c.pct)} %</span></div>
      <div className="barra" role="presentation"><span className={`nivel-${nivel}`} style={{ width: `${Math.min(100, c.pct)}%` }} /></div>
      {c.mes.llamadas === 0 ? <span className="tenue">{P.sinDatos}</span> : (
        <>
          <div className="historia barritas" aria-hidden="true">{c.serie.map((d, i) => <span key={d.dia} className={i === c.serie.length - 1 ? "hoy" : undefined} style={{ height: `${d.costo ? Math.max(6, (d.costo / max) * 100) : 0}%` }} data-t={P.dia(d.dia, d.costo)} />)}</div>
          <span className="tenue">{P.llamadas(c.mes.llamadas)} · {P.entrada} {tokens(c.mes.entrada)} · {P.salida} {tokens(c.mes.salida)} · {P.cache} {tokens(c.mes.cache_lectura + c.mes.cache_escritura)}</span>
          {usos.length ? <span className="tenue">{usos.map(([u, x]) => `${P.usos[u] ?? u}: ${dolares(x.costo)} en ${P.llamadas(x.llamadas)}`).join(" · ")}</span> : null}
          <details className="ultimas"><summary>{P.ultimas}</summary>
            <ul className="lista-simple">{c.ultimas.map((u, i) => <li key={i}><span><b>{P.usos[u.uso] ?? u.uso}</b>{u.detalle ? ` · ${u.detalle}` : ""} · {dolares(u.costo)}</span><span className="tenue">{cuando(u.fecha)} · {tokens(u.entrada)} → {tokens(u.salida)}{u.cache ? ` · ${P.cache} ${tokens(u.cache)}` : ""}</span></li>)}</ul>
          </details>
        </>
      )}
      {c.precios ? <span className="tenue">{Object.entries(c.precios).map(([m, p]) => `${m}: ${P.precio(p)}`).join(" · ")}</span> : null}
    </section>
  );
}

export default async function Salud({ searchParams }: { searchParams: Promise<{ hecho?: string; error?: string }> }) {
  const q = await searchParams;
  const [s, consumo] = await Promise.all([llamar<DatosSalud>("admin_salud"), llamar<ConsumoPronos>("admin_pronos_consumo").catch(() => null)]);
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
        {consumo ? <Consumo c={consumo} /> : null}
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
