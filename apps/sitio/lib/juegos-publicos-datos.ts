/**
 * Lo que leen las páginas de Último en pie y Fantasy: `uep_publica(clave)` y
 * `fantasy_publica(clave)` (075), sin cookies y con la llave publicable. Tolerante: si la base no
 * contesta, null y la página se pinta sin la parte jugable; nunca lanza. Ninguna regla vive aquí.
 */
import type { JugadorWeb } from "./once-jornada";

export type LadoUep = { id: number; abr: string; nombre: string; c1: string | null; c2: string | null; patron: string | null };
export type ProbUep = { fuente: "proveedor" | "fuerza23"; local: number; empate: number | null; visitante: number };
export type PartidoUep = {
  id: number; inicia_en: string; estatus: string; minuto: string | null; empezo: boolean;
  goles_local: number | null; goles_visitante: number | null;
  local: LadoUep; visitante: LadoUep; prob: ProbUep | null; pronos: number | null;
};
export type DatosUep = {
  clave: string; nombre: string; deporte: string; temporada: string | null; ahora: string; vidas: number;
  jornada: { numero: number; nombre: string } | null;
  edicion: { numero: number; de: number; primera: string | null; ultima: string | null } | null;
  partidos: PartidoUep[];
};

type EquipoCrudo = [abr: string, nombre: string, c1: string | null, c2: string | null, patron: string | null];
type JugadorCrudo = [id: number, nombre: string, pos: JugadorWeb["pos"], eq: number, precio: number | string, puntos: number | null, estado: string | null];
type FantasyCrudo = {
  clave: string; nombre: string; temporada: string; ahora: string;
  reglas: { presupuesto: number; por_equipo: number };
  abierta: { numero: number; nombre: string; tipo: string; cierra_en: string | null } | null;
  primera: string | null;
  referencia: { numero: number; nombre: string; temporada: string; de_esta_edicion: boolean } | null;
  equipos: Record<string, EquipoCrudo>;
  jugadores: JugadorCrudo[];
};
export type EquipoFantasy = { abr: string; nombre: string; c1: string | null; c2: string | null; patron: string | null };
export type DatosFantasy = Omit<FantasyCrudo, "equipos" | "jugadores"> & { equipos: Record<number, EquipoFantasy>; jugadores: JugadorWeb[] };

/** Último en pie: el marcador en vivo de verdad está en la app; dos minutos bastan. Fantasy: los precios no cambian en la edición. */
export const FRESCURA_UEP = 120;
export const FRESCURA_FANTASY = 600;

async function rpc<R>(fn: string, clave: string, frescura: number): Promise<R | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, llave = process.env.NEXT_PUBLIC_SUPABASE_LLAVE;
  if (!url || !llave) return null;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: "POST", headers: { apikey: llave, "Content-Type": "application/json" },
      body: JSON.stringify({ p_clave: clave }), next: { revalidate: frescura },
    });
    if (!r.ok) return null;
    return (await r.json()) as R | null;
  } catch { return null; }
}

export const leerUep = (clave: string) => rpc<DatosUep>("uep_publica", clave, FRESCURA_UEP);

export async function leerFantasy(clave: string): Promise<DatosFantasy | null> {
  const d = await rpc<FantasyCrudo>("fantasy_publica", clave, FRESCURA_FANTASY);
  if (!d) return null;
  const equipos: Record<number, EquipoFantasy> = {};
  for (const [k, [abr, nombre, c1, c2, patron]] of Object.entries(d.equipos ?? {})) equipos[Number(k)] = { abr, nombre, c1, c2, patron };
  const jugadores = (d.jugadores ?? []).map(([id, nombre, pos, eq, precio, puntos, estado]) => ({ id, nombre, pos, eq, precio: Number(precio), puntos, estado }));
  return { ...d, equipos, jugadores };
}
