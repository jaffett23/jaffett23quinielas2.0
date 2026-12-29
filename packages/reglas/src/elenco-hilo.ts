/**
 * JAFFETT23 · Último hilo: contra quién juegas y de qué color es cada hilo
 * ---------------------------------------------------------------------------
 * Muchos equipos comparten colores. Los rivales se escogen para que no se
 * confundan, y el hilo toma el color de la prenda que más se separa de los demás,
 * aclarado si no se vería sobre la arena negra. Artefacto 93 · 26 dic 2026.
 * Esto solo decide cómo se ve: no entra en la partida que repite el servidor.
 */
export type ColoresHilo = { id: string; c1: string; c2: string };
type Rgb = [number, number, number];

/** El hilo de Pronos: el rosa de su antena, aclarado. */
export const HILO_PRONOS = "#FF5FA8";

const aRgb = (hex: string): Rgb => {
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0xb9b3c2;
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const aHex = (c: Rgb) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const luz = (c: Rgb) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const lejos = (a: Rgb, b: Rgb) => Math.hypot((a[0] - b[0]) * 0.8, (a[1] - b[1]) * 1.1, (a[2] - b[2]) * 0.8);
function clara(c: Rgb): Rgb {
  let r = c;
  for (let k = 0; k < 12 && luz(r) < 88; k++) r = r.map((v) => v + (255 - v) * 0.13) as Rgb;
  return r;
}

function escoge(e: ColoresHilo, ya: Rgb[]): Rgb {
  const primero = clara(aRgb(e.c1));
  let mejor = primero, nota = -Infinity;
  for (const o of [primero, clara(aRgb(e.c2))]) {
    const viveza = Math.max(...o) - Math.min(...o) > 60 ? 30 : 0;
    const n = Math.min(200, ...ya.map((y) => lejos(o, y))) + (o === primero ? 25 : 0) + viveza;
    if (n > nota) { nota = n; mejor = o; }
  }
  return mejor;
}

/** El color de los hilos de cada pelota, en su orden. `null` es Pronos. */
export function tintesHilo(elenco: (ColoresHilo | null)[]): string[] {
  const ya: Rgb[] = [];
  return elenco.map((e) => {
    const c = e ? escoge(e, ya) : aRgb(HILO_PRONOS);
    ya.push(c);
    return aHex(c);
  });
}

/** Los rivales que menos se confunden contigo, con Pronos y entre sí. Entre parecidos, gana el orden de la lista. */
export function rivalesHilo<T extends ColoresHilo>(lista: readonly T[], tuya: T, cuantos: number): T[] {
  const solo = (e: ColoresHilo) => escoge(e, []);
  const quedan = lista.filter((e) => e.id !== tuya.id).map((e, i) => ({ e, color: solo(e), i }));
  const ya: Rgb[] = [aRgb(HILO_PRONOS), solo(tuya)], salen: T[] = [];
  while (salen.length < cuantos && quedan.length) {
    let m = 0, nota = -Infinity;
    quedan.forEach((q, k) => {
      const n = Math.min(...ya.map((y) => lejos(q.color, y))) - q.i * 1.5;
      if (n > nota) { nota = n; m = k; }
    });
    const [q] = quedan.splice(m, 1);
    ya.push(q!.color); salen.push(q!.e);
  }
  return salen;
}
