/**
 * Quien llega: en qué paso va una cuenta nueva (docs/etapa-6/decisiones.md §21, 22 dic 2026).
 * La base da los hechos (`mi_ritmo`, 085); aquí se decide qué toca. Ningún paso espera a que pase
 * el tiempo: el primer resultado depende de cuándo se juegue, así que va aparte y sin número.
 *
 *   1 · tus primeros tres      2 · completa tu jornada
 *   3 · tu gente               4 · Último en pie (solo si hay una liga donde entre a competir)
 */

export type HechosRitmo = {
  /** Cuántos marcadores ha guardado en total. */
  marcadores: number;
  /** Partidos abiertos sin marcador en la jornada de su primer partido. */
  faltan: number;
  en_grupo: boolean;
  eligio_uep: boolean;
  /** La liga donde entraría a Último en pie compitiendo, o null. */
  uep: { liga_id: number; clave: string; nombre: string } | null;
  /** Los pasos a los que dijo «Ahora no». */
  saltos: number[];
};

export type PasoRitmo = 1 | 2 | 3 | 4;
export type Ritmo = {
  /** El que toca ahora; null cuando ya no queda ninguno y se abre todo. */
  paso: PasoRitmo | null;
  /** En qué lugar va de los que le tocan: «Paso `lugar` de `total`». */
  lugar: number;
  total: number;
  /** Cuántos quedan, contando el de ahora. */
  faltan: number;
};

export const PRIMEROS = 3;

export function ritmo(h: HechosRitmo): Ritmo {
  // Una jornada a punto de cerrar puede tener menos de tres partidos: con todo lleno, también vale.
  const primeros = h.marcadores >= PRIMEROS || (h.marcadores > 0 && h.faltan === 0);
  const hechos: [PasoRitmo, boolean][] = [
    [1, primeros],
    [2, primeros && h.faltan === 0],
    [3, h.en_grupo || h.saltos.includes(3)],
  ];
  if (h.uep || h.eligio_uep) hechos.push([4, h.eligio_uep || h.saltos.includes(4)]);
  const i = hechos.findIndex(([, hecho]) => !hecho);
  const total = hechos.length;
  if (i < 0) return { paso: null, lugar: total, total, faltan: 0 };
  // «Paso 2 de 4» y «Faltan 3» tienen que cuadrar: se cuenta lo hecho, aunque se haya hecho salteado.
  const lugar = hechos.filter(([, hecho]) => hecho).length + 1;
  return { paso: hechos[i]![0], lugar, total, faltan: total - lugar + 1 };
}

/**
 * Los grupos que se ofrecen en el paso 3 (29 dic 2026): solo de quiniela y solo de su liga, primero
 * los que tienen más gente. Último en pie no sale aquí porque se presenta en el paso siguiente.
 */
export function gruposDelPaso<T extends { liga_clave: string; modalidad: string; miembros: number }>(publicos: readonly T[], liga: string | null, cuantos = 3): T[] {
  return publicos.filter((g) => g.modalidad === "quiniela" && g.liga_clave === liga).sort((a, b) => b.miembros - a.miembros).slice(0, cuantos);
}

/** La jornada quedó llena: es cuando se insiste con los avisos a quien dijo que no. */
export const jornadaLlena = (h: Pick<HechosRitmo, "marcadores" | "faltan">): boolean => h.marcadores > 0 && h.faltan === 0;

/** Las filas de la tabla alrededor de la mía: hasta `cuantas`, conmigo dentro. */
export function vecinos<T extends { soy_yo: boolean }>(filas: readonly T[], cuantas = 5): T[] {
  const yo = filas.findIndex((f) => f.soy_yo);
  if (yo < 0) return filas.slice(0, cuantas);
  const desde = Math.max(0, Math.min(yo - Math.floor(cuantas / 2), filas.length - cuantas));
  return filas.slice(desde, desde + cuantas);
}
