/**
 * Tu jugador antes de su partido (artefacto 90 · A «El panel crece», elegido por Braulio el 22 de diciembre
 * de 2026). Tres cuentas puras que usa el panel de Fantasy al tocar a un jugador que aún no juega:
 *
 * - dificultadRival: qué tan difícil es el partido COMPARANDO el lugar de su equipo con el del rival (D3:
 *   «no es igual de fácil el 18 contra el 19 que el 1 contra el 19»). La diferencia de lugares se mide contra
 *   un umbral que crece con el tamaño de la liga: un cuarto de los equipos (5 en una liga de 20, 9 en la
 *   Champions de 36), nunca menos de 3. Rival que está a ese umbral o más ARRIBA: difícil; a ese umbral o
 *   más ABAJO: fácil; en medio: parejo.
 * - formaReciente: sus últimas 5 jornadas por fecha jugada (D4): un adelantado entra donde se jugó, no por su
 *   número. Una ronda de ida y vuelta es una jornada: sus partidos se suman.
 * - temporadaJugador: puntos por partido, titularidades, goles y asistencias; al portero, porterías en cero
 *   y atajadas (D5). Solo cuenta un partido en el que jugó (minutos > 0); las titularidades, de los mismos.
 */

export type DificultadRival = "facil" | "parejo" | "dificil";

export function umbralDificultad(equipos: number): number {
  return Math.max(3, Math.round(equipos / 4));
}

/** `propio` y `rival`: su lugar en la tabla (1 = primero). */
export function dificultadRival(propio: number, rival: number, equipos: number): DificultadRival {
  const u = umbralDificultad(equipos);
  const d = rival - propio; // positivo: el rival va más abajo
  if (d >= u) return "facil";
  if (d <= -u) return "dificil";
  return "parejo";
}

export type PartidoJugado = {
  jornada: number; inicia_en: string; puntos: number; minutos: number; titular: boolean;
  goles: number; asistencias: number; atajadas: number; recibidos: number;
};
export type JornadaForma = { jornada: number; puntos: number; minutos: number };

export function formaReciente(partidos: PartidoJugado[], cuantas = 5): JornadaForma[] {
  const porJornada = new Map<number, JornadaForma & { ultima: string }>();
  for (const p of partidos) {
    const j = porJornada.get(p.jornada);
    if (j) { j.puntos += p.puntos; j.minutos += p.minutos; if (p.inicia_en > j.ultima) j.ultima = p.inicia_en; }
    else porJornada.set(p.jornada, { jornada: p.jornada, puntos: p.puntos, minutos: p.minutos, ultima: p.inicia_en });
  }
  return [...porJornada.values()]
    .sort((a, b) => a.ultima.localeCompare(b.ultima))
    .slice(-cuantas)
    .map(({ jornada, puntos, minutos }) => ({ jornada, puntos, minutos }));
}

export type TemporadaJugador = {
  jugados: number; titular: number; puntos: number; porPartido: number;
  goles: number; asistencias: number; enCero: number; atajadas: number;
};

export function temporadaJugador(partidos: PartidoJugado[]): TemporadaJugador {
  const jugo = partidos.filter((p) => p.minutos > 0);
  const suma = (f: (p: PartidoJugado) => number) => jugo.reduce((s, p) => s + f(p), 0);
  const puntos = suma((p) => p.puntos);
  return {
    jugados: jugo.length, titular: jugo.filter((p) => p.titular).length, puntos,
    porPartido: jugo.length ? Math.round((puntos / jugo.length) * 10) / 10 : 0,
    goles: suma((p) => p.goles), asistencias: suma((p) => p.asistencias),
    // La misma portería en cero de las reglas de Fantasy: 60 minutos o más sin recibir.
    enCero: jugo.filter((p) => p.minutos >= 60 && p.recibidos === 0).length,
    atajadas: suma((p) => p.atajadas),
  };
}
