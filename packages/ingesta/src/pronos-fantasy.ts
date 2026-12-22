/**
 * Pronos juega Fantasy (084; doc 85). En cada pasada pregunta a la base qué ediciones le toca
 * llenar (las encendidas en config.fantasy.pronos, con su próximo partido a 24 horas o menos y sin
 * plantilla suya en esa jornada), arma o cambia con el modelo de reglas/pronos-fantasy.ts y guarda
 * por fantasy_guardar_pronos, que repite todas las validaciones de cualquiera. Lo ya guardado en una
 * jornada no se toca. No gasta peticiones de API-Sports: todo sale de la base.
 */

import {
  armarPlantilla, cambiarPlantilla, FANTASY,
  type CandidatoPronos, type Plantilla, type Posicion,
} from "@jaffett23/reglas";
import { rpc, type Base } from "./base.ts";

export type PendienteFantasy = {
  temporada: number; liga: string; jornada: number; numero: number; proximo: string;
  tope: number; presupuesto: number;
  anterior: Plantilla | null;
};

type CandidatoBase = {
  id: number; posicion: Posicion; equipo: number; precio: number | string; cerrado: boolean;
  historia: { minutos: number; puntos: number }[];
  proximos: ({ gana: number | null; empata: number | null; pierde: number | null; local: boolean } | null)[] | null;
};

export type ResultadoPronosFantasy = { pendientes: number; guardados: { liga: string; jornada: number; cambios: number; esperado: number }[]; sinTocar: string[]; errores: string[] };

/**
 * Lo que decide Pronos para una edición, o null si no debe tocar nada:
 * - Sin plantilla anterior: arma con los que aún no cierran (su primera vez cambia sin límite).
 * - Con plantilla anterior y alguien suyo ya cerrado en la jornada (la pasada llegó tarde): no
 *   toca nada; sigue con la de la jornada anterior, como cualquiera que no entra.
 * - Si no, hasta 2 cambios.
 */
export function decidirPronosFantasy(p: PendienteFantasy, base: CandidatoBase[]) {
  const candidatos: CandidatoPronos[] = base.map((c) => ({
    id: Number(c.id), posicion: c.posicion, equipo: c.equipo, precio: Number(c.precio),
    historia: c.historia ?? [], proximos: c.proximos ?? [],
  }));
  const cerrados = new Set(base.filter((c) => c.cerrado).map((c) => Number(c.id)));
  if (!p.anterior) return armarPlantilla(candidatos.filter((c) => !cerrados.has(c.id)), p.presupuesto, p.tope);
  const suyos = [...p.anterior.titulares, ...p.anterior.banca].map(Number);
  if (suyos.some((id) => cerrados.has(id))) return null;
  const anterior: Plantilla = {
    titulares: p.anterior.titulares.map(Number), banca: p.anterior.banca.map(Number),
    capitan: Number(p.anterior.capitan), vice: Number(p.anterior.vice),
  };
  const d = cambiarPlantilla(candidatos, anterior, p.presupuesto, p.tope, cerrados);
  return d.cambios > FANTASY.cambiosGratis ? null : d;
}

export async function correrPronosFantasy(base: Base): Promise<ResultadoPronosFantasy> {
  const r: ResultadoPronosFantasy = { pendientes: 0, guardados: [], sinTocar: [], errores: [] };
  let pendientes: PendienteFantasy[];
  try { pendientes = await rpc<PendienteFantasy[]>(base, "fantasy_pronos_pendientes"); }
  catch (e) {
    // Hasta que se aplique la 084 la función no existe: no es un error de la pasada.
    if (e instanceof Error && e.message.includes("PGRST202")) return r;
    throw e;
  }
  r.pendientes = pendientes.length;
  for (const p of pendientes) {
    try {
      const datos = await rpc<{ candidatos: CandidatoBase[] }>(base, "fantasy_pronos_datos", { p_temporada: p.temporada, p_jornada: p.jornada });
      const d = decidirPronosFantasy(p, datos.candidatos);
      if (!d) { r.sinTocar.push(p.liga); continue; }
      await rpc(base, "fantasy_guardar_pronos", {
        p_temporada: p.temporada, p_titulares: d.plantilla.titulares, p_banca: d.plantilla.banca,
        p_capitan: d.plantilla.capitan, p_vice: d.plantilla.vice,
      });
      r.guardados.push({ liga: p.liga, jornada: p.numero, cambios: d.cambios, esperado: Math.round(d.esperado * 10) / 10 });
    } catch (e) {
      r.errores.push(`${p.liga}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return r;
}
