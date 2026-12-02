/**
 * ¿Esta hora es de verdad o es la provisional del proveedor? (decidido el 2 de diciembre
 * de 2026). API-Sports pone todos los partidos de una jornada lejana a la misma hora
 * mientras la liga no publica horarios, y los marca igual que los confirmados. Regla:
 * si 3 o más partidos de la jornada empiezan a la misma hora exacta, faltan más de 7 días
 * y nadie la fijó (la segunda fuente o el panel), se enseña «Hora por confirmar».
 * Una última jornada que se juega toda a la vez se publica antes de faltar 7 días.
 */
export type ConHora = { partido_id: number; inicia_en: string; estatus: string; hora_fijada?: boolean | null };

export const MISMA_HORA_MINIMO = 3;
export const DIAS_LEJOS = 7;

export function horasPorConfirmar(partidos: ConHora[], ahora: number): Set<number> {
  const porHora = new Map<number, ConHora[]>();
  for (const p of partidos) {
    if (p.estatus !== "programado" || p.hora_fijada) continue;
    const t = Date.parse(p.inicia_en);
    if (t - ahora <= DIAS_LEJOS * 86_400_000) continue;
    porHora.set(t, [...(porHora.get(t) ?? []), p]);
  }
  const salida = new Set<number>();
  for (const grupo of porHora.values()) if (grupo.length >= MISMA_HORA_MINIMO) for (const p of grupo) salida.add(p.partido_id);
  return salida;
}
