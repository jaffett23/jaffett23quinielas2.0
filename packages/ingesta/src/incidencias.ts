/**
 * El correo de incidencias a quien administra. Solo dos tipos lo mandan: una liga
 * sin ingesta buena en 30 minutos con partidos en juego, y el cupo arriba del 85 %.
 * Postgres decide cuáles son nuevas (`incidencias_por_avisar`: una vez cada 6 h
 * como mucho) y a quién; aquí solo se manda por Resend.
 *
 * Sin RESEND_API_KEY y CORREO_REMITENTE no se pregunta nada: así no se marcan como
 * avisadas incidencias que nadie recibió. Siguen viéndose en el panel.
 */
import { rpc, type Base } from "./base.ts";

export type ResultadoIncidencias = { enviadas: number; a: number; omitido?: "sin_correo"; error?: string };
type PorAvisar = { incidencias: { titulo: string; detalle: string | null }[]; a: string[] };

export function correoDeIncidencias(lista: PorAvisar["incidencias"], panel: string): { asunto: string; texto: string } {
  const asunto = lista.length === 1 ? `Jaffett23: ${lista[0]!.titulo}` : `Jaffett23: ${lista.length} incidencias`;
  const texto = [...lista.map((i) => `• ${i.titulo}${i.detalle ? `\n  ${i.detalle}` : ""}`), "", `Ver el panel: ${panel}`].join("\n");
  return { asunto, texto };
}

export async function avisarIncidencias(base: Base): Promise<ResultadoIncidencias> {
  const llave = process.env.RESEND_API_KEY, de = process.env.CORREO_REMITENTE;
  if (!llave || !de) return { enviadas: 0, a: 0, omitido: "sin_correo" };
  const r = await rpc<PorAvisar>(base, "incidencias_por_avisar");
  if (!r.incidencias.length || !r.a.length) return { enviadas: 0, a: r.a.length };
  const { asunto, texto } = correoDeIncidencias(r.incidencias, `${process.env.SITIO_URL ?? "https://jaffett23-v2.vercel.app"}/panel/salud`);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: de, to: r.a, subject: asunto, text: texto }),
  });
  if (!res.ok) return { enviadas: 0, a: r.a.length, error: `resend ${res.status}` };
  return { enviadas: r.incidencias.length, a: r.a.length };
}
