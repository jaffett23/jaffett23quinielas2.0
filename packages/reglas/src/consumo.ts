/**
 * El medidor de consultas, en números. Puro: recibe lo que guarda la base y el
 * reloj, y dice cómo vamos hoy en cada API.
 *
 * El «ritmo» es lo gastado hoy entre la parte del día UTC que ya pasó. Es una
 * estimación gruesa a propósito: los partidos no se reparten parejo en el día,
 * así que en la mañana de un sábado se queda corta. Por eso va junto al día
 * más cargado de las últimas dos semanas, que es el dato que no adivina.
 */
export type DiaConsumo = { dia: string; api: "futbol" | "americano"; usadas: number; limite: number; plan: string | null; vence: string | null; actualizado_en: string };
export type RespuestaConsumo = { ahora: string; reinicia: string; dias: DiaConsumo[] };
export type Nivel = "bien" | "atento" | "alto";
export type Medida = {
  api: "futbol" | "americano"; usadas: number; limite: number; parte: number; nivel: Nivel;
  ritmo: number; plan: string | null; vence: string | null; actualizado_en: string | null;
  maximo: number; historia: { dia: string; usadas: number }[];
};

export const nivelDe = (parte: number): Nivel => (parte >= 0.85 ? "alto" : parte >= 0.6 ? "atento" : "bien");

export function medir(r: RespuestaConsumo, api: "futbol" | "americano"): Medida | null {
  const dias = r.dias.filter((d) => d.api === api).sort((a, b) => a.dia.localeCompare(b.dia));
  const hoyUtc = r.ahora.slice(0, 10);
  const hoy = dias.find((d) => d.dia === hoyUtc);
  const ultimo = hoy ?? dias[dias.length - 1];
  if (!ultimo) return null;
  const usadas = hoy?.usadas ?? 0;
  const falta = Math.max(0, new Date(r.reinicia).getTime() - new Date(r.ahora).getTime());
  const pasado = Math.max(1 / 24, 1 - falta / 86_400_000); // con menos de una hora de día, el ritmo no dice nada
  const parte = ultimo.limite > 0 ? usadas / ultimo.limite : 0;
  return {
    api, usadas, limite: ultimo.limite, parte, nivel: nivelDe(Math.max(parte, usadas / pasado / ultimo.limite)),
    ritmo: Math.round(usadas / pasado), plan: ultimo.plan, vence: ultimo.vence, actualizado_en: hoy?.actualizado_en ?? null,
    maximo: dias.reduce((m, d) => Math.max(m, d.usadas), 0), historia: dias.map((d) => ({ dia: d.dia, usadas: d.usadas })),
  };
}
