/**
 * Cuentas (artefacto 69 · 2 B «Tarjetas», elegido el 18 dic 2026): se recorren, no solo se
 * buscan. Cada persona es una tarjeta con su Blobatar; los filtros son los mismos cortes del
 * tablero y cuentan igual (`admin_lista_cuentas`, 078). La ficha y sus acciones no cambian:
 * suspender o reactivar, y su etiqueta: tester, amigos o familia (artefacto 99 · A, 098 y 099).
 * Cada tarjeta dice de dónde llegó, con un menú por red (artefacto 100 · A, 100). Nunca marcadores ni contraseñas.
 */
import Link from "next/link";
import { enlaceLlegada, esRed, nombreLlegada, opcionesLlegada } from "../../../../lib/panel-llegadas";
import { CUENTAS as C, FILTRO_CUENTAS, LLEGADA as L, ORDEN_CUENTAS, cuando, elDia, hasta } from "../../../../lib/panel-textos";
import { blobDe, extrasDe, paginas, urlCuentas } from "../../../../lib/panel-piezas";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { etiquetar, reactivar, suspender } from "../../acciones";
import type { Cuenta, ListaCuentas, PiezaBase } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { q?: string; filtro?: string; orden?: string; pagina?: string; cuenta?: string; hecho?: string; error?: string };

export default async function Cuentas({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const buscar = (q.q ?? "").trim().slice(0, 60);
  const filtro = FILTRO_CUENTAS.some(([k]) => k === q.filtro) || /^r:[a-z0-9][a-z0-9_-]{0,31}$/.test(q.filtro ?? "") ? q.filtro! : "todas";
  const orden = ORDEN_CUENTAS.some(([k]) => k === q.orden) ? q.orden! : "ultima";
  const pagina = Math.max(1, Math.min(500, Number(q.pagina) || 1));
  const [lista, piezas, c] = await Promise.all([
    llamar<ListaCuentas>("admin_lista_cuentas", { p_filtro: filtro, p_orden: orden, p_pagina: pagina, p_buscar: buscar || null }),
    llamar<PiezaBase[]>("piezas_extra").catch(() => []),
    q.cuenta ? llamar<Cuenta | null>("admin_cuenta", { p_usuario: q.cuenta }) : Promise.resolve(null),
  ]);
  const extras = extrasDe(piezas);
  const aqui = { filtro, orden, pagina, q: buscar };
  const volver = urlCuentas({ ...aqui, cuenta: c?.id });
  const fila = c ? lista.filas.find((f) => f.id === c.id) : undefined;
  const cuantas = (k: string) => (k.startsWith("r:") ? lista.llegadas?.[k.slice(2)]?.n : lista.conteos[k]) ?? 0;
  const conEtiqueta = cuantas("r:tester") + cuantas("r:amigo") + cuantas("r:familia");
  const redes = opcionesLlegada(lista.llegadas);
  const total = paginas(lista.total, lista.por_pagina);
  return (
    <>
      <h1>{C.titulo}</h1>
      <p className="sub">{C.personas(filtro === "todas" && !buscar ? lista.conteos.todas ?? lista.total : lista.total)}{filtro === "todas" && !buscar && conEtiqueta ? ` · ${C.sinEtiqueta((lista.conteos.todas ?? 0) - conEtiqueta)}` : null}</p>
      <Resultado hecho={q.hecho} error={q.error} />
      <form className="busca" role="search" action="/panel/cuentas">
        {filtro !== "todas" ? <input type="hidden" name="filtro" value={filtro} /> : null}
        {orden !== "ultima" ? <input type="hidden" name="orden" value={orden} /> : null}
        <input type="search" name="q" defaultValue={buscar} placeholder={C.buscar} aria-label={C.buscar} maxLength={60} />
        <button className="boton" type="submit">{C.buscarBoton}</button>
      </form>
      <div className="filtros-cuentas">
        <nav className="filtros" aria-label="Filtros">
          {FILTRO_CUENTAS.filter(([k]) => !k.startsWith("r:") || cuantas(k) > 0 || filtro === k).map(([k, v]) => (
            <Link key={k} className={k.startsWith("r:") ? `et et-${k.slice(2)}` : undefined} href={urlCuentas({ filtro: k, orden, q: buscar })} aria-current={filtro === k ? "page" : undefined}>{v} <b>{cuantas(k)}</b></Link>
          ))}
        </nav>
        <form className="orden" action="/panel/cuentas">
          {redes.length ? (
            <label><span className="sr-only">{L.porCual}</span>
              <select key={filtro} name="filtro" defaultValue={filtro} aria-label={L.porCual}>
                <option value={filtro.startsWith("r:") ? "todas" : filtro}>{L.porCual}</option>
                {redes.map((r) => <option key={r.clave} value={`r:${r.clave}`}>{L.opcion(r.nombre, r.n)}</option>)}
              </select>
            </label>
          ) : filtro !== "todas" ? <input type="hidden" name="filtro" value={filtro} /> : null}
          {buscar ? <input type="hidden" name="q" value={buscar} /> : null}
          <label><span className="sr-only">{C.ordenar}</span>
            <select name="orden" defaultValue={orden} aria-label={C.ordenar}>{ORDEN_CUENTAS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <button className="boton claro" type="submit">{redes.length ? C.aplicar : C.ordenar}</button>
        </form>
      </div>
      <div className={c ? "dos" : undefined}>
        <div>
          {lista.filas.length === 0 ? <div className="caja"><p className="vacio">{C.nadie}</p></div> : (
            <ul className="rejilla">
              {lista.filas.map((f) => (
                <li key={f.id}>
                  <Link className={`tarj${f.etiqueta ? ` et et-${f.etiqueta}` : ""}${c?.id === f.id ? " elegida" : ""}`} href={urlCuentas({ ...aqui, cuenta: f.id })} aria-current={c?.id === f.id ? "true" : undefined}>
                    <span className="blob" dangerouslySetInnerHTML={{ __html: blobDe(f, extras) }} />
                    <b>{f.usuario}</b>
                    <span className="tenue">{f.pais} · {C.ultima(f.ultima)}</span>
                    <span className="tenue">{C.predicciones(f.predicciones_30)}</span>
                    {f.es_ia || f.etiqueta || f.llegada !== undefined || f.interna || f.suspendida || f.borrado || !f.avisos ? (
                      <span className="marcas">
                        {f.es_ia ? <span className="chip reclamo">{C.ia}</span> : null}
                        {f.etiqueta ? <span className={`chip et-${f.etiqueta}`}>{C.etiqueta[f.etiqueta]}</span> : null}
                        {!f.es_ia && !f.etiqueta && f.llegada !== undefined ? <span className={`chip${f.llegada && esRed(f.llegada) ? " red" : ""}`}>{nombreLlegada(f.llegada)}</span> : null}
                        {f.interna ? <span className="chip">{C.interna}</span> : null}
                        {f.suspendida ? <span className="chip rojo">{C.suspendida}</span> : null}
                        {f.borrado ? <span className="chip alerta">{C.borrandose}</span> : null}
                        {!f.avisos && !f.es_ia ? <span className="chip">{C.sinAvisos}</span> : null}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {total > 1 ? (
            <nav className="paginas" aria-label={C.pagina(pagina, total)}>
              {pagina > 1 ? <Link href={urlCuentas({ ...aqui, pagina: pagina - 1 })}>{C.anterior}</Link> : <span />}
              <span className="tenue">{C.pagina(pagina, total)}</span>
              {pagina < total ? <Link href={urlCuentas({ ...aqui, pagina: pagina + 1 })}>{C.siguiente}</Link> : <span />}
            </nav>
          ) : null}
        </div>
        {c ? (
          <aside className="detalle" aria-label="Detalle de la cuenta">
            <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
              <div className="cab-ficha">{fila ? <span className="blob" dangerouslySetInnerHTML={{ __html: blobDe(fila, extras, false) }} /> : null}<h2>{c.usuario}</h2></div>
              {c.suspendida_hasta ? <p className="choca" role="note" style={{ margin: 0 }}>Suspendida {hasta(c.suspendida_hasta)}. {c.suspension_motivo}</p> : null}
              <dl>
                <dt>Correo</dt><dd>{c.correo ?? "—"}</dd>
                <dt>País</dt><dd>{c.pais}</dd>
                {c.llegada !== undefined && !c.es_ia ? <><dt>{L.porCual}</dt><dd>{enlaceLlegada(c.llegada)}</dd></> : null}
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
            {c.etiqueta !== undefined && !c.es_ia ? (
              <form action={etiquetar} className="tipo-cuenta" role="group" aria-label={C.tipo}>
                <input type="hidden" name="volver" value={volver} /><input type="hidden" name="usuario" value={c.id} />
                {([["", C.persona], ...Object.entries(C.etiqueta)] as [string, string][]).map(([k, v]) => (
                  <button key={k} type="submit" name="etiqueta" value={k} aria-pressed={(c.etiqueta ?? "") === k} disabled={(c.etiqueta ?? "") === k}>{v}</button>
                ))}
              </form>
            ) : null}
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
