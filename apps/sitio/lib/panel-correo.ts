/**
 * El correo de las 8:00 (artefacto 69 · 4 B «Tablero chico», D5, elegido el 18 dic 2026):
 * las diez tarjetas del tablero en dos columnas, lo pendiente y el gasto de Pronos. Puro y
 * con su prueba: aquí se arma el HTML (tablas y estilos en línea, lo único que respetan los
 * clientes de correo) y su versión en texto.
 *
 * Sin datos personales: solo cifras, y el usuario de un caso abierto, que es de quien
 * administra (ya lo ve en el panel). Va solo a las direcciones de `config.resumen_correo`.
 */
import type { Tablero } from "../app/panel/tipos.ts";
import { tarjetas } from "./panel-tablero.ts";
import { MOTIVO, cifra, enDia } from "./panel-textos.ts";

export type Resumen = {
  config: { activo?: boolean; a?: string[] } | null;
  tablero: Tablero;
  casos_total: number;
  casos: { tipo: string; motivo: string; creado_en: string; vence_en: string; grupo: string | null; contra: string | null }[];
  incidencias: { titulo: string; desde: string }[];
  cupo: { api: string; usadas: number; limite: number }[];
  pronos: { gastado: number; tope: number; puede: boolean; pct: number; llamadas_mes: number };
};

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const diaLargo = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const COLOR = { sube: ["#DDF3E6", "#0E6B39"], baja: ["#FDE7E8", "#B42318"], igual: ["#EFEEF2", "#5F5C6B"] } as const;
const API: Record<string, string> = { futbol: "Futbol", americano: "NFL" };

/** Las direcciones válidas de la configuración, sin repetir y con tope: nunca a nadie más. */
export function destinatarios(config: Resumen["config"]): string[] {
  if (!config?.activo || !Array.isArray(config.a)) return [];
  return [...new Set(config.a.filter((x): x is string => typeof x === "string" && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x)).map((x) => x.toLowerCase()))].slice(0, 5);
}

export function asunto(r: Resumen): string {
  const a = r.tablero.activas;
  const pend = r.casos_total + r.incidencias.length;
  return `Jaffett23 · ${cifra.format(a.semana)} activas en 7 días${pend ? ` · ${pend} ${pend === 1 ? "pendiente" : "pendientes"}` : ""}`;
}

export function correoResumen(r: Resumen, panel: string): { asunto: string; html: string; texto: string } {
  const t = r.tablero, ks = tarjetas(t);
  const fecha = diaLargo.format(new Date(`${t.hoy}T12:00:00Z`)).replace(/^./, (c) => c.toUpperCase());
  const celda = (k: (typeof ks)[number]) => {
    const [fondo, tinta] = k.cambio ? COLOR[k.cambio.clase] : COLOR.igual;
    const chip = k.cambio ? `<span style="display:inline-block;padding:1px 8px;border-radius:99px;background:${fondo};color:${tinta};font-size:12px;font-weight:700">${esc(k.cambio.texto)}</span>` : "";
    return `<td valign="top" width="50%" style="padding:6px"><div style="background:#ffffff;border:1px solid #E3E1E8;border-radius:14px;padding:12px 14px">`
      + `<div style="font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:#5F5C6B;font-weight:700">${esc(k.rotulo)}</div>`
      + `<div style="font-size:26px;font-weight:800;line-height:1.2;color:#0C0B12;margin:4px 0">${esc(k.cifra)} ${chip}</div>`
      + `<div style="font-size:12.5px;color:#5F5C6B">${esc(k.pie)}</div></div></td>`;
  };
  const filas: string[] = [];
  for (let i = 0; i < ks.length; i += 2) filas.push(`<tr>${celda(ks[i]!)}${ks[i + 1] ? celda(ks[i + 1]!) : "<td></td>"}</tr>`);

  const bloque = (titulo: string, items: string[], color: string) => items.length
    ? `<tr><td colspan="2" style="padding:14px 6px 4px"><div style="font-size:13px;font-weight:800;color:#0C0B12">${esc(titulo)}</div>${items.map((x) => `<div style="padding:6px 0 6px 12px;border-left:3px solid ${color};margin-top:6px;font-size:13.5px;color:#0C0B12">${x}</div>`).join("")}</td></tr>`
    : "";
  const casos = r.casos.map((c) => `${esc(MOTIVO[c.motivo] ?? c.motivo)} · ${esc(c.contra ?? (c.grupo ? `grupo ${c.grupo}` : "—"))} <span style="color:#B42318">· vence ${esc(enDia(c.vence_en.slice(0, 10)))}</span>`);
  if (r.casos_total > r.casos.length) casos.push(`y ${r.casos_total - r.casos.length} más`);
  const incid = r.incidencias.map((i) => esc(i.titulo));
  const cupo = r.cupo.map((c) => `${API[c.api] ?? c.api}: ${cifra.format(c.usadas)} de ${cifra.format(c.limite)} (${c.limite ? Math.round((c.usadas / c.limite) * 100) : 0} %)`);
  const pronos = `${usd.format(r.pronos.gastado)} de ${usd.format(r.pronos.tope)} este mes (${Math.round(r.pronos.pct)} %) en ${cifra.format(r.pronos.llamadas_mes)} ${r.pronos.llamadas_mes === 1 ? "llamada" : "llamadas"}${r.pronos.puede ? "" : " · llegó al tope: escribe con plantilla"}`;

  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#F7F6F9;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F6F9"><tr><td align="center" style="padding:20px 10px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px">`
    + `<tr><td colspan="2" style="padding:0 6px 10px"><div style="font-size:22px;font-weight:800;color:#EF3093">23</div><div style="font-size:20px;font-weight:800;color:#0C0B12">${esc(fecha)}</div><div style="font-size:13px;color:#5F5C6B">Comparado con los 7 días anteriores</div></td></tr>`
    + filas.join("")
    + bloque(`Bandeja · ${r.casos_total}`, casos, "#EF3093")
    + bloque("Salud", incid, "#E8A100")
    + bloque("Cupo de ayer", cupo.map(esc), "#1F86EA")
    + bloque("Voz de Pronos", [esc(pronos)], "#0C0B12")
    + `<tr><td colspan="2" align="center" style="padding:20px 6px"><a href="${esc(panel)}" style="display:inline-block;background:#0C0B12;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px">Abrir el panel</a></td></tr>`
    + `</table></td></tr></table></body></html>`;

  const texto = [
    fecha, "",
    ...ks.map((k) => `${k.rotulo}: ${k.cifra}${k.cambio ? ` (${k.cambio.texto})` : ""}`), "",
    ...(casos.length ? [`Bandeja · ${r.casos_total}`, ...r.casos.map((c) => `• ${MOTIVO[c.motivo] ?? c.motivo} · ${c.contra ?? c.grupo ?? "—"}`), ""] : []),
    ...(incid.length ? ["Salud", ...r.incidencias.map((i) => `• ${i.titulo}`), ""] : []),
    ...(cupo.length ? ["Cupo de ayer", ...cupo.map((c) => `• ${c}`), ""] : []),
    `Voz de Pronos: ${pronos}`, "", panel,
  ].join("\n");
  return { asunto: asunto(r), html, texto };
}
