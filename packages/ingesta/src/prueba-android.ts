/**
 * El correo a quien administra cuando alguien pide entrar a la prueba cerrada de Android
 * (092, pedido de Braulio el 28 dic 2026). Va en la tarea de cada 5 minutos: Postgres dice
 * quién falta de avisar y a qué direcciones; aquí se manda por Resend.
 *
 * Se marca DESPUÉS de que Resend acepta el correo: si falla, sale en la siguiente pasada. La
 * llave de idempotencia evita el doble envío si dos pasadas se enciman o si falla la marca.
 */
import { createHash } from "node:crypto";
import { rpc, type Base } from "./base.ts";

export type PeticionAndroid = { usuario_id: string; usuario: string; correo: string; pedido_en: string };
type PorAvisar = { leido_en: string; peticiones: PeticionAndroid[]; a: string[] };
export type ResultadoPruebaAndroid = { avisadas: number; omitido?: "sin_correo" | "sin_destinatarios"; error?: string };

const hora = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" });

export function correoDePeticiones(lista: PeticionAndroid[], panel: string): { asunto: string; texto: string } {
  const una = lista.length === 1;
  return {
    asunto: una ? `Jaffett23: ${lista[0]!.usuario} quiere entrar a la prueba de Android` : `Jaffett23: ${lista.length} personas quieren entrar a la prueba de Android`,
    texto: [
      ...lista.map((p) => `• ${p.correo}\n  Cuenta ${p.usuario} · pidió entrar el ${hora.format(new Date(p.pedido_en))}`), "",
      `1. ${una ? "Agrega el correo" : "Agrega los correos"} en Play Console › Prueba cerrada › alpha › Verificadores › lista «Braulio» y guarda.`,
      `2. ${una ? "Márcalo" : "Márcalos"} en el panel: ${panel}`,
    ].join("\n"),
  };
}

export async function avisarPruebaAndroid(base: Base): Promise<ResultadoPruebaAndroid> {
  const llave = process.env.RESEND_API_KEY, de = process.env.CORREO_REMITENTE;
  if (!llave || !de) return { avisadas: 0, omitido: "sin_correo" };
  const r = await rpc<PorAvisar>(base, "prueba_android_por_avisar");
  if (!r.peticiones.length) return { avisadas: 0 };
  if (!r.a.length) return { avisadas: 0, omitido: "sin_destinatarios" };
  const { asunto, texto } = correoDePeticiones(r.peticiones, `${process.env.SITIO_URL ?? "https://jaffett23.com"}/panel/android`);
  const unico = createHash("sha256").update(r.peticiones.map((p) => `${p.usuario_id}:${p.pedido_en}`).join("|")).digest("hex");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json", "Idempotency-Key": `prueba-android/${unico}` },
    body: JSON.stringify({ from: de, to: r.a, subject: asunto, text: texto }),
  });
  if (!res.ok) return { avisadas: 0, error: `resend ${res.status}` };
  await rpc(base, "prueba_android_avisada", { p_usuarios: r.peticiones.map((p) => p.usuario_id), p_leido_en: r.leido_en });
  return { avisadas: r.peticiones.length };
}
