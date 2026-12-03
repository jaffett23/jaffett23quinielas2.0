/**
 * Las notificaciones (migración 030). Postgres decide qué toca y a quién
 * (`avisos_generar`), y qué sale en esta pasada respetando interruptores, tope y
 * horario (`avisos_por_enviar`). Aquí solo se manda por el servicio de push de
 * Expo y se le cuenta a la base qué contestó.
 *
 * Expo: https://exp.host/--/api/v2/push/send, hasta 100 mensajes por petición.
 * Un ticket «ok» quiere decir que Expo lo recibió, no que llegó. `DeviceNotRegistered`
 * da de baja el teléfono. Si el proyecto activa la seguridad mejorada, el token de
 * acceso va en EXPO_ACCESS_TOKEN.
 *
 * Los RECIBOS (migración 038): cada ticket «ok» se apunta con su teléfono y sus
 * avisos; quince minutos después Expo sabe si Apple o Firebase lo entregaron
 * (https://exp.host/--/api/v2/push/getReceipts, hasta 1000 por petición, un día de
 * memoria). Un recibo que aún no está se vuelve a pedir en la siguiente pasada.
 * Un error que no es del teléfono —credenciales, tamaño, ritmo— NO lo castiga:
 * con la llave de FCM vencida se habrían ido todos los Android en cinco pasadas.
 */
import { rpc, type Base } from "./base.ts";

export type PorEnviar = { ids: number[]; tokens: string[]; titulo: string; cuerpo: string; destino: string | null };
export type MensajeExpo = { to: string; title: string; body: string; data: { destino: string | null }; sound: "default"; channelId: "avisos"; priority: "high" };
export type TicketExpo = { status: "ok"; id: string } | { status: "error"; message?: string; details?: { error?: string } };
export type ReciboExpo = { status: "ok" } | { status: "error"; message?: string; details?: { error?: string } };
export type ResultadoAvisos = { generados: number; enviados: number; mensajes: number; errores: string[]; recibos?: { leidos: number; ok: number; bajas: number; fallas: number } };

const POR_PETICION = 100;

/** Un mensaje por teléfono, y de cada uno se sabe a qué avisos y a qué token pertenece. */
export function mensajesExpo(lista: PorEnviar[]): { mensaje: MensajeExpo; ids: number[] }[] {
  return lista.flatMap((a) => a.tokens.map((to) => ({
    ids: a.ids,
    mensaje: { to, title: a.titulo, body: a.cuerpo, data: { destino: a.destino }, sound: "default" as const, channelId: "avisos" as const, priority: "high" as const },
  })));
}

/** Partir en peticiones de 100. */
export function enTandas<T>(lista: T[], tam = POR_PETICION): T[][] {
  const tandas: T[][] = [];
  for (let i = 0; i < lista.length; i += tam) tandas.push(lista.slice(i, i + tam));
  return tandas;
}

/**
 * Lo que contestó Expo, para la base: los teléfonos que ya no existen, los que
 * fallaron por otra cosa, y los avisos que no llegaron a NINGÚN teléfono.
 */
export function leerTickets(enviados: { mensaje: MensajeExpo; ids: number[] }[], tickets: (TicketExpo | undefined)[]): { bajas: string[]; fallas: string[]; errores: number[] } {
  const bajas: string[] = [], fallas: string[] = [];
  const llegaron = new Set<number>(), tocaron = new Set<number>();
  enviados.forEach((e, i) => {
    const t = tickets[i];
    e.ids.forEach((id) => tocaron.add(id));
    if (t?.status === "ok") { e.ids.forEach((id) => llegaron.add(id)); return; }
    if (t?.details?.error === "DeviceNotRegistered") bajas.push(e.mensaje.to);
    else fallas.push(e.mensaje.to);
  });
  return { bajas, fallas, errores: [...tocaron].filter((id) => !llegaron.has(id)) };
}

/** Los tickets «ok», con a qué teléfono y a qué avisos pertenecen: lo que hay que apuntar para pedir su recibo. */
export function ticketsPorGuardar(enviados: { mensaje: MensajeExpo; ids: number[] }[], tickets: (TicketExpo | undefined)[]): { ticket: string; token: string; ids: number[] }[] {
  return enviados.flatMap((e, i) => {
    const t = tickets[i];
    return t?.status === "ok" && t.id ? [{ ticket: t.id, token: e.mensaje.to, ids: e.ids }] : [];
  });
}

/** Lo que dicen los recibos. El que no viene aún no está listo: se queda pendiente. */
export function leerRecibos(pedidos: string[], recibos: Record<string, ReciboExpo | undefined>): { ok: string[]; bajas: string[]; fallas: { ticket: string; motivo: string }[] } {
  const ok: string[] = [], bajas: string[] = [], fallas: { ticket: string; motivo: string }[] = [];
  for (const ticket of pedidos) {
    const r = recibos[ticket];
    if (!r) continue;
    if (r.status === "ok") ok.push(ticket);
    else if (r.details?.error === "DeviceNotRegistered") bajas.push(ticket);
    else fallas.push({ ticket, motivo: r.details?.error ?? r.message ?? "error" });
  }
  return { ok, bajas, fallas };
}

const RECIBOS_POR_PETICION = 1000;

/** Pedir los recibos que ya tocan y contarle a la base. Nunca tumba el envío: lo que falle se anota y se reintenta. */
async function leerRecibosPendientes(base: Base, cabeceras: Record<string, string>, r: ResultadoAvisos): Promise<void> {
  const pendientes = await rpc<string[]>(base, "avisos_recibos_pendientes");
  if (!pendientes.length) return;
  const cuenta = { leidos: 0, ok: 0, bajas: 0, fallas: 0 };
  const motivos = new Set<string>();
  for (const tanda of enTandas(pendientes, RECIBOS_POR_PETICION)) {
    const res = await fetch("https://exp.host/--/api/v2/push/getReceipts", { method: "POST", headers: cabeceras, body: JSON.stringify({ ids: tanda }), signal: AbortSignal.timeout(15_000) });
    const cuerpo = (await res.json().catch(() => null)) as { data?: Record<string, ReciboExpo>; errors?: { message?: string }[] } | null;
    if (!res.ok || !cuerpo?.data) { r.errores.push(`recibos ${res.status}: ${cuerpo?.errors?.[0]?.message ?? "sin respuesta"}`); continue; }
    const l = leerRecibos(tanda, cuerpo.data);
    cuenta.leidos += l.ok.length + l.bajas.length + l.fallas.length; cuenta.ok += l.ok.length; cuenta.bajas += l.bajas.length; cuenta.fallas += l.fallas.length;
    l.fallas.forEach((f) => motivos.add(f.motivo));
    if (l.ok.length || l.bajas.length || l.fallas.length) await rpc(base, "avisos_recibos_resultado", { p: l });
  }
  r.recibos = cuenta;
  // Una falla de entrega casi siempre es de credenciales: que se vea en el resultado de la corrida.
  if (motivos.size) r.errores.push(`recibos con falla: ${[...motivos].join(", ")}`);
}

export async function correrAvisos(base: Base): Promise<ResultadoAvisos> {
  const r: ResultadoAvisos = { generados: 0, enviados: 0, mensajes: 0, errores: [] };
  // Las incidencias de operación para quien administra (039). Si falla, lo demás sale igual.
  await rpc<number>(base, "incidencias_a_push").catch((e) => { r.errores.push(`incidencias_a_push: ${e instanceof Error ? e.message : String(e)}`); });
  r.generados = await rpc<number>(base, "avisos_generar");
  const lista = await rpc<PorEnviar[]>(base, "avisos_por_enviar");
  r.enviados = lista.length;
  const mensajes = mensajesExpo(lista);
  r.mensajes = mensajes.length;
  const cabeceras: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (process.env.EXPO_ACCESS_TOKEN) cabeceras.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  // Los recibos de lo mandado en pasadas anteriores, haya o no algo nuevo que mandar.
  await leerRecibosPendientes(base, cabeceras, r).catch((e) => { r.errores.push(`recibos: ${e instanceof Error ? e.message : String(e)}`); });
  if (!mensajes.length) return r;
  const resultado = { bajas: [] as string[], fallas: [] as string[], errores: [] as number[] };
  for (const tanda of enTandas(mensajes)) {
    let tickets: (TicketExpo | undefined)[] = [];
    try {
      const res = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers: cabeceras, body: JSON.stringify(tanda.map((m) => m.mensaje)), signal: AbortSignal.timeout(15_000) });
      const cuerpo = (await res.json().catch(() => null)) as { data?: TicketExpo[]; errors?: { message?: string }[] } | null;
      if (!res.ok || !cuerpo?.data) r.errores.push(`expo ${res.status}: ${cuerpo?.errors?.[0]?.message ?? "sin respuesta"}`);
      tickets = cuerpo?.data ?? [];
    } catch (e) { r.errores.push(e instanceof Error ? e.message : String(e)); }
    const porGuardar = ticketsPorGuardar(tanda, tickets);
    if (porGuardar.length) await rpc(base, "avisos_tickets_guardar", { p: porGuardar }).catch((e) => { r.errores.push(`tickets: ${e instanceof Error ? e.message : String(e)}`); });
    const t = leerTickets(tanda, tickets);
    resultado.bajas.push(...t.bajas); resultado.fallas.push(...t.fallas); resultado.errores.push(...t.errores);
  }
  if (resultado.bajas.length || resultado.fallas.length || resultado.errores.length) await rpc(base, "avisos_resultado", { p: resultado });
  return r;
}
