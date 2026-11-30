/**
 * JAFFETT23 · El reparto de goles de un partido de futbol
 * ---------------------------------------------------------------------------
 * Función pura. No toca red ni base. Convierte la línea del mercado en una
 * distribución de probabilidad sobre marcadores; QUÉ marcador se escribe lo
 * decide `pronos.ts`, que es el único que conoce la regla de puntos.
 *
 * ── POISSON BIVARIANTE, Y POR QUÉ NO BASTA POISSON ──────────────────────────
 *
 * Los goles de un equipo se reparten razonablemente bien como un Poisson de
 * media λ. Multiplicar los dos Poisson supone que los dos equipos marcan
 * independientemente, y eso es falso en los marcadores bajos: un 0-0 y un 1-1
 * ocurren MÁS de lo que predice el producto, y un 1-0 y un 0-1 MENOS. La razón
 * es de juego: un partido empatado y cerrado se queda cerrado, y el que va
 * perdiendo por uno se abre.
 *
 * La corrección de Dixon y Coles (1997) toca exactamente esas cuatro celdas
 * con un factor τ y deja el resto intacto. Con ρ negativo infla 0-0 y 1-1 y
 * deprime 1-0 y 0-1.
 *
 * `RHO = -0.05` es el valor con el que se corrieron a mano las veinte jornadas
 * de agosto a octubre de 2026 en la v1, y se deja escrito aquí —no repartido
 * por el código— porque es el primer número que habrá que recalibrar cuando
 * `ia_pronosticos` tenga una temporada de historial.
 *
 * ── EL TECHO NO ES EL MÁXIMO DEL DEPORTE ────────────────────────────────────
 *
 * `deportes.marcador_max` vale 20 en futbol, y ese es el límite de lo que la
 * base acepta escribir, no de lo que vale la pena calcular: con λ de 3 goles,
 * la probabilidad de que un equipo marque 10 es de una en cien mil. El techo
 * de 9 cubre todo lo que tiene masa y mantiene la rejilla en 100 celdas.
 */

/**
 * La correlación de los marcadores bajos.
 *
 * Negativa a propósito. En positivo haría justo lo contrario —menos empates a
 * cero— y el modelo dejaría de predecir el 0-0 incluso donde el mercado lo
 * pone por encima de los dos equipos.
 */
export const RHO = -0.05;

/** Hasta cuántos goles por equipo se calcula. Ver la cabecera. */
export const TECHO_FUTBOL = 9;

/** Las dos medias de gol de un partido. */
export type Medias = { lambdaLocal: number; lambdaVisita: number };

function factorial(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function poisson(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
}

/**
 * El factor τ de Dixon–Coles. Vale 1 en todas las celdas menos cuatro.
 *
 * Con λ grandes, `1 - λL·λV·ρ` puede dispararse y `1 - ρ` no: por eso el
 * resultado se normaliza después de aplicarlo, y no antes.
 */
function tau(x: number, y: number, lambdaLocal: number, lambdaVisita: number): number {
  if (x === 0 && y === 0) return 1 - lambdaLocal * lambdaVisita * RHO;
  if (x === 0 && y === 1) return 1 + lambdaLocal * RHO;
  if (x === 1 && y === 0) return 1 + lambdaVisita * RHO;
  if (x === 1 && y === 1) return 1 - RHO;
  return 1;
}

/**
 * La rejilla de probabilidades: `dist[local][visitante]`, sumando 1.
 *
 * Se normaliza al final por dos razones a la vez: el techo corta una cola
 * —pequeña, pero real— y τ no conserva la masa.
 */
export function distribucion(
  { lambdaLocal, lambdaVisita }: Medias,
  techo: number = TECHO_FUTBOL,
): number[][] {
  const dist: number[][] = [];
  let suma = 0;

  for (let a = 0; a <= techo; a++) {
    const fila: number[] = [];
    dist[a] = fila;
    for (let b = 0; b <= techo; b++) {
      const p =
        poisson(a, lambdaLocal) *
        poisson(b, lambdaVisita) *
        tau(a, b, lambdaLocal, lambdaVisita);
      // τ con λ muy bajas puede dar negativo en 0-0; una probabilidad
      // negativa no es un matiz numérico, es un marcador imposible.
      const celda = Math.max(0, p);
      fila[b] = celda;
      suma += celda;
    }
  }

  if (suma > 0) {
    for (const fila of dist) {
      for (let b = 0; b < fila.length; b++) fila[b] = fila[b]! / suma;
    }
  }

  return dist;
}

/** Las tres probabilidades de una rejilla: gana el local, empate, gana el visitante. */
export function vias(dist: number[][]): {
  local: number;
  empate: number;
  visita: number;
} {
  let local = 0;
  let empate = 0;
  let visita = 0;

  for (let a = 0; a < dist.length; a++) {
    const fila = dist[a]!;
    for (let b = 0; b < fila.length; b++) {
      if (a > b) local += fila[b]!;
      else if (a === b) empate += fila[b]!;
      else visita += fila[b]!;
    }
  }

  return { local, empate, visita };
}

/**
 * CALIBRACIÓN A · dos grados de libertad.
 *
 * Busca el par (λ local, λ visitante) que reproduce la probabilidad del 1 y la
 * del 2 que dice el mercado. La del empate sale por complemento, así que las
 * tres quedan clavadas: dos parámetros, dos restricciones independientes.
 *
 * ── POR QUÉ NO SE USA SIEMPRE ───────────────────────────────────────────────
 *
 * Porque cuando el proveedor trae el Over/Under, hay una restricción mejor.
 * El 1X2 dice el total de goles solo de forma INDIRECTA —sale de resolver el
 * sistema—, mientras que la línea de goles lo dice directamente. Comprobado a
 * mano en la 6ª jornada de la Premier de octubre de 2026: en tres de cuatro
 * partidos el total que implicaba el 1X2 y el que decía el mercado de goles no
 * coincidían, y los datos de los equipos le daban la razón al segundo —el Hull
 * promediaba 2.0 goles en cinco partidos y el 1X2 implicaba 2.68—.
 *
 * Se queda como respaldo para el partido sin Over/Under, y porque es la única
 * que usa la probabilidad del empate: si algún día hay que elegir entre las
 * dos con datos, esta es la contrincante.
 *
 * Búsqueda por refinamiento de rejilla y no analítica: el sistema no tiene
 * forma cerrada con τ encima, y diez pasadas de 28×28 sobre un rango que se
 * estrecha cuestan menos de un milisegundo.
 */
export function calibrar(probLocal: number, probVisita: number): Medias {
  let desdeL = 0.05;
  let hastaL = 4.4;
  let desdeV = 0.05;
  let hastaV = 4.4;
  let mejor: Medias = { lambdaLocal: 1, lambdaVisita: 1 };

  for (let pasada = 0; pasada < 10; pasada++) {
    const n = 28;
    let error = Infinity;

    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n; j++) {
        const lambdaLocal = desdeL + ((hastaL - desdeL) * i) / n;
        const lambdaVisita = desdeV + ((hastaV - desdeV) * j) / n;
        const v = vias(distribucion({ lambdaLocal, lambdaVisita }));
        const e =
          (v.local - probLocal) ** 2 + (v.visita - probVisita) ** 2;
        if (e < error) {
          error = e;
          mejor = { lambdaLocal, lambdaVisita };
        }
      }
    }

    const anchoL = ((hastaL - desdeL) / n) * 2.2;
    const anchoV = ((hastaV - desdeV) / n) * 2.2;
    desdeL = Math.max(0.02, mejor.lambdaLocal - anchoL);
    hastaL = mejor.lambdaLocal + anchoL;
    desdeV = Math.max(0.02, mejor.lambdaVisita - anchoV);
    hastaV = mejor.lambdaVisita + anchoV;
  }

  return mejor;
}

/**
 * CALIBRACIÓN B · el total lo pone el mercado.
 *
 * Con el total de goles fijado, solo queda un grado de libertad: cómo se
 * reparte entre los dos equipos. Se busca por bisección el reparto que
 * reproduce la probabilidad del 1.
 *
 * Esta es la que se usa cuando el mercado trae el total (over/under), que es
 * lo normal dentro de las 48 horas previas al partido. La del empate deja de
 * estar clavada aquí — y la vuelve a clavar el ajuste de `pronos.ts`, que es
 * quien impone las tres vías.
 *
 * Monótona: subir el reparto del local sube P(gana el local). Por eso la
 * bisección es válida y no hace falta rejilla.
 */
export function calibrarConTotal(total: number, probLocal: number): Medias {
  let bajo = 0.02;
  let alto = 0.98;

  for (let i = 0; i < 60; i++) {
    const medio = (bajo + alto) / 2;
    const v = vias(
      distribucion({
        lambdaLocal: total * medio,
        lambdaVisita: total * (1 - medio),
      }),
    );
    if (v.local < probLocal) bajo = medio;
    else alto = medio;
  }

  const reparto = (bajo + alto) / 2;
  return {
    lambdaLocal: total * reparto,
    lambdaVisita: total * (1 - reparto),
  };
}
