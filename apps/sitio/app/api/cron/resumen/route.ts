/**
 * El correo de las 8:00 de Ciudad de México (artefacto 69 · 4 B, D5, 18 dic 2026). Vercel
 * lo llama a las 14:00 UTC (vercel.json) firmado con `Authorization: Bearer $CRON_SECRET`.
 *
 * Postgres decide a quién (`config.resumen_correo`) y que salga una vez al día
 * (`resumen_marcar`); aquí se arma con lib/panel-correo.ts y se manda por Resend. Sin
 * RESEND_API_KEY y CORREO_REMITENTE no se marca nada: así no se da por enviado lo que
 * nadie recibió. `?probar=1` lo arma sin mandarlo (para revisarlo).
 */
import { baseDelEntorno, rpc } from "@jaffett23/ingesta";
import { correoResumen, destinatarios, type Resumen } from "../../../../lib/panel-correo";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) return Response.json({ error: "no_autorizado" }, { status: 401 });
  const llave = process.env.RESEND_API_KEY, de = process.env.CORREO_REMITENTE;
  try {
    const base = baseDelEntorno();
    const r = await rpc<Resumen>(base, "resumen_diario");
    const a = destinatarios(r.config);
    if (!a.length) return Response.json({ omitido: "sin_destinatarios" });
    const c = correoResumen(r, `${process.env.SITIO_URL ?? "https://jaffett23.com"}/panel/tablero`);
    if (new URL(req.url).searchParams.get("probar") === "1") return new Response(c.html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    if (!llave || !de) return Response.json({ omitido: "sin_correo" });
    if (!(await rpc<boolean>(base, "resumen_marcar", { p_a: a.length }))) return Response.json({ omitido: "ya_salio_hoy" });
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: de, to: a, subject: c.asunto, html: c.html, text: c.texto }),
    });
    if (!res.ok) return Response.json({ error: `resend ${res.status}` }, { status: 500 });
    return Response.json({ enviado: a.length });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
