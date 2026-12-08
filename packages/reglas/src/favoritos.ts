/**
 * Tus equipos en En vivo (Etapa 6, §6 de docs/etapa-6/decisiones.md · 8 dic 2026).
 *   buscarEquipos     → el buscador: nombre, abreviatura, nombre largo y apodos, sin acentos.
 *                        Dice qué apodo casó, para enseñarlo junto al nombre.
 *   esFavorito        → si un partido es de uno de tus equipos. Se compara por nombre porque
 *                        el mismo club es otra fila en la Champions (Barcelona de LaLiga y de la
 *                        Champions): marcar uno cubre los dos.
 *   subirFavoritos    → «Por empezar» con los partidos de tus equipos primero, sin perder el
 *                        orden de la hora dentro de cada grupo.
 *   cabeEnLiga        → el tope por liga (config.favoritos_por_liga). La base lo vuelve a validar.
 */
export type EquipoBuscable = { id: number; liga_clave: string; nombre: string; nombre_largo?: string | null; abreviatura?: string | null; alias?: readonly string[] | null; favorito?: boolean };
export type Hallazgo<E> = { equipo: E; apodo: string | null };

export const llano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export function buscarEquipos<E extends EquipoBuscable>(equipos: readonly E[], consulta: string, liga: string | null = null): Hallazgo<E>[] {
  const q = llano(consulta);
  const enLiga = liga ? equipos.filter((e) => e.liga_clave === liga) : [...equipos];
  if (!q) return enLiga.map((equipo) => ({ equipo, apodo: null }));
  const salida: { equipo: E; apodo: string | null; peso: number; i: number }[] = [];
  enLiga.forEach((equipo, i) => {
    const nombre = llano(equipo.nombre);
    // Lo que empieza con lo escrito pesa más que lo que solo lo contiene.
    if (nombre.startsWith(q)) return salida.push({ equipo, apodo: null, peso: 0, i });
    if (llano(equipo.abreviatura ?? "") === q) return salida.push({ equipo, apodo: null, peso: 1, i });
    const apodo = (equipo.alias ?? []).find((a) => llano(a).startsWith(q)) ?? (equipo.nombre_largo && llano(equipo.nombre_largo).startsWith(q) ? equipo.nombre_largo : undefined);
    if (apodo) return salida.push({ equipo, apodo: llano(apodo) === nombre ? null : apodo, peso: 2, i });
    if (nombre.includes(q)) return salida.push({ equipo, apodo: null, peso: 3, i });
    const dentro = (equipo.alias ?? []).find((a) => llano(a).includes(q));
    if (dentro) return salida.push({ equipo, apodo: dentro, peso: 4, i });
  });
  return salida.sort((a, b) => a.peso - b.peso || a.i - b.i).map(({ equipo, apodo }) => ({ equipo, apodo }));
}

export function nombresFavoritos(equipos: readonly EquipoBuscable[]): Set<string> {
  return new Set(equipos.filter((e) => e.favorito).map((e) => llano(e.nombre)));
}

export const esFavorito = (favoritos: ReadonlySet<string>, local: string, visitante: string) =>
  favoritos.has(llano(local)) || favoritos.has(llano(visitante));

export function subirFavoritos<P extends { local_nombre: string; visitante_nombre: string }>(partidos: readonly P[], favoritos: ReadonlySet<string>): P[] {
  const mios = partidos.filter((p) => esFavorito(favoritos, p.local_nombre, p.visitante_nombre));
  return mios.length ? [...mios, ...partidos.filter((p) => !mios.includes(p))] : [...partidos];
}

export function cabeEnLiga(equipos: readonly EquipoBuscable[], equipo: EquipoBuscable, tope: number): boolean {
  if (equipo.favorito) return true;
  return equipos.filter((e) => e.favorito && e.liga_clave === equipo.liga_clave).length < tope;
}
