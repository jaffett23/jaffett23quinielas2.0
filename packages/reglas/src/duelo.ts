/**
 * El duelo Tú contra Pronos en una temporada. Puro.
 * Solo entran las jornadas cerradas que jugaron LOS DOS: una jornada que no
 * llenaste no es una derrota. Un empate corta la racha.
 */
export type JornadaDuelo = [numero: number, mios: number, suyos: number];
export type Duelo = { ganadas: number; empatadas: number; perdidas: number; racha: { de: "mia" | "suya"; largo: number } | null };

export function dueloDe(jornadas: JornadaDuelo[]): Duelo {
  const orden = [...jornadas].sort((a, b) => a[0] - b[0]);
  const d: Duelo = { ganadas: 0, empatadas: 0, perdidas: 0, racha: null };
  for (const [, mios, suyos] of orden) {
    if (mios > suyos) d.ganadas++; else if (mios < suyos) d.perdidas++; else d.empatadas++;
  }
  for (let i = orden.length - 1; i >= 0; i--) {
    const [, mios, suyos] = orden[i]!;
    if (mios === suyos) break;
    const de = mios > suyos ? "mia" : "suya";
    if (!d.racha) d.racha = { de, largo: 1 };
    else if (d.racha.de === de) d.racha.largo++;
    else break;
  }
  return d;
}

/** Quién se llevó un partido: más puntos de los tres. Sin los dos marcadores calificados, nadie todavía. */
export function seLoLleva(mios: number | null | undefined, suyos: number | null | undefined): "yo" | "pronos" | "empate" | null {
  if (mios == null || suyos == null) return null;
  return mios > suyos ? "yo" : mios < suyos ? "pronos" : "empate";
}
