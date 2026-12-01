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
 */
import { rpc, type Base } from "./base.ts";

export type PorEnviar = { ids: number[]; tokens: string[]; titulo: string; cuerpo: string; destino: string | null };
export type MensajeExpo = { to: string; title: string; body: string; data: { destino: string | null }; sound: "default"; channelId: "avisos"; priority: "high" };
export type TicketExpo = { status: "ok"; id: string } | { status: "error"; message?: string; details?: { error?: string } };
export type ResultadoAvisos = { generados: number; enviados: number; mensajes: number; errores: string[] };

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

export async function correrAvisos(base: Base): Promise<ResultadoAvisos> {
  const r: ResultadoAvisos = { generados: 0, enviados: 0, mensajes: 0, errores: [] };
  r.generados = await rpc<number>(base, "avisos_generar");
  const lista = await rpc<PorEnviar[]>(base, "avisos_por_enviar");
  r.enviados = lista.length;
  const mensajes = mensajesExpo(lista);
  r.mensajes = mensajes.length;
  if (!mensajes.length) return r;
  const cabeceras: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (process.env.EXPO_ACCESS_TOKEN) cabeceras.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  const resultado = { bajas: [] as string[], fallas: [] as string[], errores: [] as number[] };
  for (const tanda of enTandas(mensajes)) {
    let tickets: (TicketExpo | undefined)[] = [];
    try {
      const res = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers: cabeceras, body: JSON.stringify(tanda.map((m) => m.mensaje)), signal: AbortSignal.timeout(15_000) });
      const cuerpo = (await res.json().catch(() => null)) as { data?: TicketExpo[]; errors?: { message?: string }[] } | null;
      if (!res.ok || !cuerpo?.data) r.errores.push(`expo ${res.status}: ${cuerpo?.errors?.[0]?.message ?? "sin respuesta"}`);
      tickets = cuerpo?.data ?? [];
    } catch (e) { r.errores.push(e instanceof Error ? e.message : String(e)); }
    const t = leerTickets(tanda, tickets);
    resultado.bajas.push(...t.bajas); resultado.fallas.push(...t.fallas); resultado.errores.push(...t.errores);
  }
  if (resultado.bajas.length || resultado.fallas.length || resultado.errores.length) await rpc(base, "avisos_resultado", { p: resultado });
  return r;
}
