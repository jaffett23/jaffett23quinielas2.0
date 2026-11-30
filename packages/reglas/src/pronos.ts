/**
 * JAFFETT23 · Qué marcador escribe Pronos
 * ---------------------------------------------------------------------------
 * Función pura. No toca red ni base, no lee el reloj. Es el único archivo que
 * decide un marcador, y lo decide con la regla de puntos de la casa — que NO
 * reescribe: la llama. Viene del modelo que jugó la v1; el texto de la razón
 * y el resumen los escribe otro, después y sin poder cambiar el marcador.
 *
 * ── LA FUNCIÓN QUE SE MAXIMIZA NO ES LA QUE PARECE ──────────────────────────
 *
 * Lo intuitivo sería escribir el marcador más probable. Es la respuesta
 * equivocada, y la razón está en las reglas: no hay bonus por marcador
 * perfecto. Un partido reparte +1 por el marcador del local, +1 por el del
 * visitante y +1 por el resultado, máximo 3, y esos tres puntos se cobran por
 * separado. Así que lo que hay que maximizar es
 *
 *     Σ  P(a, b) · calificar(a, b, predLocal, predVisitante).total
 *
 * es decir, los PUNTOS ESPERADOS. El 1-1 puede ser el marcador más probable de
 * un partido y seguir siendo peor elección que el 1-0, porque el punto del
 * resultado vale lo mismo que los otros dos y el empate casi nunca es la vía
 * más cara.
 *
 * `calificar` viene de `calificacion.ts` y se llama de verdad, celda por
 * celda, en vez de reimplementar la descomposición a mano. Cuesta unos
 * milisegundos más y compra una cosa que vale mucho más que eso: **el día que
 * la regla de puntos cambie, el modelo la sigue solo.**
 *
 * ── TRES PASOS, Y NINGÚN UMBRAL ESCRITO ─────────────────────────────────────
 *
 *   1. ESCALA   · de la línea del mercado a una rejilla de probabilidades.
 *                 Futbol: Poisson bivariante con Dixon–Coles (`pronos-futbol.ts`).
 *                 Americano: 7·TD + 3·FG (`pronos-nfl.ts`). Dos modelos porque
 *                 son dos deportes.
 *   2. VÍAS     · se reescala la rejilla por regiones para que P(1), P(X) y
 *                 P(2) sean EXACTAMENTE las del mercado. Esto arregla de un
 *                 golpe las dos aproximaciones conocidas: que la calibración
 *                 con el total deja flotar el empate, y que el americano
 *                 dispersa el margen más de lo real.
 *   3. ELECCIÓN · el marcador que maximiza los puntos esperados.
 *
 * Y una cosa que NO está aquí: los umbrales. Corriendo esto a mano durante
 * veinte jornadas aparecieron tres regularidades —el favorito por encima del
 * ~70% sube el marcador, el total por encima de ~2.85 hace que marquen los
 * dos, y por debajo de ambos el óptimo colapsa al 1-0—. Son DESCRIPCIONES de
 * lo que hace el óptimo, no reglas que haya que imponerle. Escribirlas como
 * `if` las congelaría; aquí viven en las pruebas, que es donde una observación
 * se vigila sin convertirse en ley.
 *
 * ── LA ENTRADA SON PROBABILIDADES, NO MOMIOS ────────────────────────────────
 *
 * La ingesta de la v2 guarda la línea ya como probabilidades sin margen, de 0
 * a 1, y sin el nombre de ninguna casa. La línea del mercado la usa Pronos por
 * dentro y no se enseña en ninguna pantalla.
 */

import { calificar } from "./calificacion.ts";
import {
  calibrar,
  calibrarConTotal,
  distribucion as distribucionFutbol,
  vias,
  TECHO_FUTBOL,
} from "./pronos-futbol.ts";
import {
  distribucion as distribucionNfl,
  mediasDeLaLinea,
  TECHO_NFL,
} from "./pronos-nfl.ts";

/**
 * La línea de un partido, ya sin margen.
 *
 * `linea` es la del LOCAL (negativa si es favorito) y solo existe en el
 * americano. `empate` es null donde no hay precio de empate (NFL). `total` es
 * el over/under principal: goles en el futbol, puntos en el americano.
 */
export type Mercado = {
  local: number;
  visitante: number;
  empate: number | null;
  linea: number | null;
  total: number | null;
};

/** Las tres probabilidades de un partido. `empate` es 0 donde no se puede empatar. */
export type Vias = { local: number; empate: number; visita: number };

export type MarcadorPronos = { local: number; visitante: number };

export type Candidato = MarcadorPronos & {
  /** Puntos esperados de los tres que reparte el partido. */
  esperados: number;
  /** Probabilidad de clavar este marcador exacto. Estadística, no puntos. */
  exacto: number;
};

/** Lo que se anota en `ia_pronosticos.insumos` para poder auditar la decisión. */
export type DiagnosticoPronos = {
  modelo: "futbol" | "americano";
  /** Media de gol o de punto de cada lado, ya con las vías impuestas. */
  escalaLocal: number;
  escalaVisita: number;
  /** El total con el que se construyó la rejilla. */
  totalUsado: number;
  /** El que venía en la línea, si venía. Para poder comparar los dos después. */
  totalDelMercado: number | null;
  /** Cómo se fijó la escala: con el total del mercado o resolviendo el 1X2. */
  calibracion: "total_del_mercado" | "dos_vias";
  /** Las vías del mercado tal como se usaron. */
  mercado: Vias;
};

export type PrediccionPronos = Candidato & {
  /** Los cuatro siguientes por puntos esperados, para ver cuán apretado está. */
  alternativas: Candidato[];
  /**
   * Cuánto valor conserva el marcador si el mercado estuviera algo equivocado.
   * Entre 0 y 1; el rango útil es estrecho. Ver `estabilidadDe`.
   */
  estabilidad: number;
  diagnostico: DiagnosticoPronos;
};

/** Por qué un partido no se puede predecir. Lo cuenta la tarea, no se traga. */
export type FaltaPronos =
  | "sin_momios"
  | "vias_incompletas"
  | "sin_linea_de_puntos"
  | "sin_total";

export type ResultadoPronos =
  | { ok: true; prediccion: PrediccionPronos }
  | { ok: false; falta: FaltaPronos };

/* ── Paso 2 · imponer las vías del mercado ───────────────────────────────── */

/**
 * Reescala la rejilla por regiones de signo para que las tres vías sean las
 * del mercado.
 *
 * No cambia la FORMA dentro de cada región —qué marcadores son más probables
 * entre los que gana el local sigue igual— solo cuánto pesa cada región. Es la
 * corrección mínima que hace que el modelo y el mercado digan lo mismo sobre
 * lo único que el mercado afirma directamente.
 *
 * `objetivo.empate` a null significa «quédate con el empate que calculaste y
 * reparte el resto»: es el caso del americano, donde no hay precio de empate
 * porque el empate casi no existe, pero existe.
 */
export function ajustarVias(
  dist: number[][],
  objetivo: { local: number; empate: number | null; visita: number },
): number[][] {
  const actual = vias(dist);

  let metaEmpate = objetivo.empate;
  let metaLocal = objetivo.local;
  let metaVisita = objetivo.visita;

  if (metaEmpate == null) {
    // El empate se queda como está y las dos victorias se reparten lo que
    // sobra, en la proporción que dice el mercado de dos vías.
    metaEmpate = actual.empate;
    const resto = 1 - actual.empate;
    const sumaDos = objetivo.local + objetivo.visita;
    if (sumaDos <= 0) return dist;
    metaLocal = (objetivo.local / sumaDos) * resto;
    metaVisita = (objetivo.visita / sumaDos) * resto;
  }

  // Una región sin masa no se puede inflar multiplicando. No pasa con λ > 0
  // —siempre hay un 1-0 y un 0-0— pero una rejilla degenerada no debe
  // devolver NaN y contaminarlo todo.
  const factor = (meta: number, hay: number) => (hay > 0 ? meta / hay : 0);
  const fLocal = factor(metaLocal, actual.local);
  const fEmpate = factor(metaEmpate, actual.empate);
  const fVisita = factor(metaVisita, actual.visita);

  const salida: number[][] = [];
  let suma = 0;

  for (let a = 0; a < dist.length; a++) {
    const origen = dist[a]!;
    const fila: number[] = [];
    salida[a] = fila;
    for (let b = 0; b < origen.length; b++) {
      const f = a > b ? fLocal : a === b ? fEmpate : fVisita;
      const celda = origen[b]! * f;
      fila[b] = celda;
      suma += celda;
    }
  }

  if (suma > 0) {
    for (const fila of salida) {
      for (let b = 0; b < fila.length; b++) fila[b] = fila[b]! / suma;
    }
  }

  return salida;
}

/* ── Paso 3 · elegir ─────────────────────────────────────────────────────── */

/**
 * Masa por debajo de la cual una celda no entra en la suma.
 *
 * No es una optimización cosmética: en el americano la rejilla es de 71×71 y
 * la inmensa mayoría de las celdas valen menos que el error de coma flotante.
 * Recortarlas baja la cuenta de millones de operaciones a miles sin mover el
 * cuarto decimal de los puntos esperados.
 */
const MASA_MINIMA_CELDA = 1e-9;

/** Masa marginal por debajo de la cual un marcador no se considera candidato. */
const MASA_MINIMA_CANDIDATO = 1e-4;

/**
 * Cuántos marcadores por lado entran como candidatos, los más probables.
 *
 * ── POR QUÉ HACE FALTA UNA PODA, Y POR QUÉ ESTA ─────────────────────────────
 *
 * Sin poda, un partido de la NFL son 65×65 = 4225 candidatos, cada uno
 * sumando sobre miles de celdas, y trece veces —la elección más los doce
 * escenarios del barrido—. Medido: **1775 ms por partido**. Con dieciséis
 * partidos en una semana son 28 segundos de función que no hacen falta.
 *
 * La poda se queda con los N marcadores más probables de cada lado, y es
 * segura por una razón que se puede argumentar: dentro de cada región de signo
 * —gana el local, empate, gana el visitante— el óptimo tiene los dos
 * marcadores lo más probables que la región permita, porque el término del
 * ganador es el MISMO para todas las celdas de la región. Así que basta con
 * que N cubra las tres regiones, y 24 marcadores por lado en la NFL abarcan de
 * 3 a ~41 puntos: de sobra.
 *
 * En futbol la rejilla tiene 10 de ancho, así que esto no poda nada.
 *
 * El argumento no se deja en el comentario: `ordenarCandidatos` acepta
 * desactivar la poda y hay una prueba que compara las dos con líneas de
 * verdad. Si alguna vez dejan de coincidir, falla.
 */
const CANDIDATOS_POR_LADO = 24;

function marginales(dist: number[][]) {
  const local = new Array<number>(dist.length).fill(0);
  const visita = new Array<number>(dist[0]?.length ?? 0).fill(0);

  for (let a = 0; a < dist.length; a++) {
    const fila = dist[a]!;
    for (let b = 0; b < fila.length; b++) {
      local[a] = local[a]! + fila[b]!;
      visita[b] = visita[b]! + fila[b]!;
    }
  }

  return { local, visita };
}

/**
 * Los marcadores ordenados por puntos esperados, de mejor a peor.
 *
 * `maximo` es `deportes.marcador_max`: un marcador que la base no acepta no es
 * un candidato, aunque el modelo le dé masa.
 */
export function ordenarCandidatos(
  dist: number[][],
  maximo: number,
  /** Solo para la prueba que comprueba que la poda no pierde nada. */
  porLado: number = CANDIDATOS_POR_LADO,
): Candidato[] {
  const marg = marginales(dist);

  // Las celdas con masa, aplanadas una sola vez. Se recorren una vez por
  // candidato, así que aplanarlas antes es la diferencia entre milisegundos
  // y segundos.
  const celdas: Array<{ a: number; b: number; p: number }> = [];
  for (let a = 0; a < dist.length; a++) {
    const fila = dist[a]!;
    for (let b = 0; b < fila.length; b++) {
      if (fila[b]! >= MASA_MINIMA_CELDA) celdas.push({ a, b, p: fila[b]! });
    }
  }

  /** Los marcadores de un lado que entran como candidatos. Ver la poda. */
  const posibles = (margen: number[]) =>
    margen
      .map((p, marcador) => ({ p, marcador }))
      .filter((x) => x.marcador <= maximo && x.p >= MASA_MINIMA_CANDIDATO)
      .sort((x, y) => y.p - x.p)
      .slice(0, porLado)
      .map((x) => x.marcador);

  const deLocal = posibles(marg.local);
  const deVisita = posibles(marg.visita);

  const salida: Candidato[] = [];

  for (const pl of deLocal) {
    for (const pv of deVisita) {
      let esperados = 0;
      for (const c of celdas) {
        esperados += c.p * calificar(c.a, c.b, pl, pv).total;
      }

      salida.push({
        local: pl,
        visitante: pv,
        esperados,
        exacto: dist[pl]?.[pv] ?? 0,
      });
    }
  }

  // Desempate por probabilidad del marcador exacto: con dos marcadores
  // empatados en puntos esperados —pasa con un mercado simétrico— el que más
  // veces cae es mejor criterio que el orden del bucle, y además es el
  // desempate de la propia tabla de la quiniela.
  salida.sort((x, y) =>
    y.esperados - x.esperados || y.exacto - x.exacto,
  );

  return salida;
}

/* ── La estabilidad ──────────────────────────────────────────────────────── */

/**
 * Cuánto aguanta la elección si el mercado estuviera algo equivocado.
 *
 * ── SE MIDE EL VALOR QUE SE PIERDE, NO SI EL MARCADOR CAMBIA ────────────────
 *
 * Esta función se escribió dos veces mal antes de quedar así, y las dos veces
 * por la misma razón: contaba en cuántos escenarios el marcador seguía siendo
 * el mismo. Ese número no sirve.
 *
 *   · Primera versión: movía el favorito y el total A LA VEZ, en 35
 *     combinaciones. En la jornada 2 de la Champions marcó el LASK–Liverpool
 *     con un 16%, y al moverlo un eje a la vez el mismo 0-2 ganaba en los ocho
 *     escenarios.
 *   · Segunda versión: un eje a la vez, pero seguía contando etiquetas. Con
 *     una línea real de la NFL —Cincinnati–Cleveland, línea −7.5,
 *     total 43.5— dio **0%**, y el marcador era perfectamente razonable: lo que
 *     pasaba es que al mover la línea 2.8 puntos el óptimo saltaba del 20-10 al
 *     17-10, que valen casi lo mismo. En un deporte donde se anota de 3 en 3 y
 *     de 7 en 7, el marcador vecino está a un paso y la cima es plana.
 *
 * Lo que de verdad se quiere saber es **cuánto cuesta haberse comprometido con
 * este marcador si el mercado estaba equivocado**. Así que por cada escenario
 * se compara lo que rinde MI marcador con lo que rendiría el mejor de ese
 * escenario, y se promedia la pérdida relativa:
 *
 *     estabilidad = 1 − media( (mejor − mío) / mejor )
 *
 * Vale 1 cuando la elección es óptima en todos los escenarios y baja de forma
 * continua. Y es comparable entre deportes, que la cuenta de etiquetas no era:
 * un 0.97 en la NFL y un 0.97 en LaLiga significan lo mismo.
 *
 * ⚠️ EL RANGO ÚTIL ES ESTRECHO, Y HAY QUE SABERLO PARA LEERLO
 *
 * Medido con líneas reales el 21 de octubre de 2026, los nueve casos van de
 * **0.963 a 1.000**:
 *
 *   0.963  Como–Roma, justo en la frontera del total de 2.85
 *   0.965  un partido donde el empate domina, en la frontera de los 2.0 goles
 *   0.971  Crystal Palace–Forest, el volado a tres bandas
 *   0.981  Shakhtar–AEK, mercado simétrico
 *   0.985  Denver–Chargers, NFL a línea de 1.5
 *   0.995  Lazio–Monza, favorito al 60%
 *   1.000  Arsenal–Lille, favorito al 76%
 *
 * **Un 0.96 NO quiere decir «casi perfecto»: quiere decir volado.** El rango se
 * comprime porque los marcadores vecinos valen casi lo mismo, y eso también es
 * un resultado: comprometerse con el marcador equivocado entre dos vecinos
 * cuesta un 3 o 4% del valor del partido, no la mitad. Lo que esta cifra sirve
 * para ordenar es cuál de dos predicciones es más firme, no para decidir si una
 * es buena en abstracto.
 *
 * El mundo real mueve un eje a la vez —se lesiona un delantero, se mueve la
 * línea de goles— así que el barrido también.
 */
export function estabilidadDe(
  recalcular: (ajuste: { favorito: number; total: number }) => {
    mejor: number;
    mio: number;
  },
): number {
  const escenarios: Array<{ favorito: number; total: number }> = [
    { favorito: -0.08, total: 0 },
    { favorito: -0.05, total: 0 },
    { favorito: -0.02, total: 0 },
    { favorito: +0.02, total: 0 },
    { favorito: +0.05, total: 0 },
    { favorito: +0.08, total: 0 },
    { favorito: 0, total: -0.2 },
    { favorito: 0, total: -0.1 },
    { favorito: 0, total: -0.05 },
    { favorito: 0, total: +0.05 },
    { favorito: 0, total: +0.1 },
    { favorito: 0, total: +0.2 },
  ];

  let perdida = 0;
  for (const e of escenarios) {
    const { mejor, mio } = recalcular(e);
    if (mejor > 0) perdida += Math.max(0, (mejor - mio) / mejor);
  }

  return 1 - perdida / escenarios.length;
}

/* ── La puerta ───────────────────────────────────────────────────────────── */

export type PeticionPronos = {
  /** La línea del partido, o nada si aún no hay. */
  mercado: Mercado | null | undefined;
  /** `deportes.marcador_max`. */
  marcadorMax: number;
};

/** La línea, comprobada y con las probabilidades sumando 1. */
type Linea = {
  local: number;
  visita: number;
  /** null donde no hay precio de empate. */
  empate: number | null;
  linea: number | null;
  total: number | null;
};

/**
 * Cuánto puede desviarse de 1 la suma de las probabilidades antes de dejar de
 * creerle a la línea. Un redondeo a dos decimales mueve la suma un par de
 * centésimas; un margen sin quitar la sube a ~1.06. Más lejos que esto no es
 * una línea mal redondeada: es otra cosa.
 */
const SUMA_MINIMA = 0.85;
const SUMA_MAXIMA = 1.2;

/**
 * Lee la línea sin fiarse de su forma: viene de un jsonb que escribió otra
 * versión del código. Devuelve null si faltan las dos victorias o si los
 * números no pueden ser probabilidades.
 */
function lineaDe(crudo: Mercado | null | undefined): Linea | null {
  if (!crudo || typeof crudo !== "object") return null;

  const cifra = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  const prob = (v: unknown) => {
    const n = cifra(v);
    return n != null && n > 0 && n < 1 ? n : null;
  };

  const local = prob(crudo.local);
  const visita = prob(crudo.visitante);
  if (local == null || visita == null) return null;

  const hayEmpate = crudo.empate != null;
  const empate = hayEmpate ? prob(crudo.empate) : null;
  // Un empate escrito pero absurdo no se ignora: la línea entera es sospechosa.
  if (hayEmpate && empate == null) return null;

  const suma = local + visita + (empate ?? 0);
  if (suma < SUMA_MINIMA || suma > SUMA_MAXIMA) return null;

  return {
    local: local / suma,
    visita: visita / suma,
    empate: empate == null ? null : empate / suma,
    linea: cifra(crudo.linea),
    total: cifra(crudo.total),
  };
}

type Armado = {
  dist: number[][];
  diagnostico: DiagnosticoPronos;
};

/**
 * De la línea del mercado a la rejilla ajustada.
 *
 * Aparte de `predecirMarcador` porque el barrido de estabilidad necesita
 * rearmarla con los números movidos, y rearmarla a mano en dos sitios es cómo
 * se acaba teniendo dos modelos.
 */
function armar(
  m: Linea,
  ajuste: { favorito: number; total: number },
): Armado | FaltaPronos {
  /**
   * ── LA SEÑAL ES EL EMPATE, NO EL DEPORTE ──────────────────────────────
   *
   * Donde empatar es un resultado con precio, el partido se lee de otra
   * manera. Va por la forma del dato para que la siguiente liga que llegue no
   * haya que añadirla a ninguna lista.
   */
  const conEmpate = m.empate != null;

  // El ajuste del barrido mueve al local y le quita la mitad al visitante, que
  // es cómo se mueve una línea de verdad: el empate absorbe el resto.
  const pLocal = Math.min(0.97, Math.max(0.01, m.local + ajuste.favorito));
  const pVisita = Math.min(0.97, Math.max(0.01, m.visita - ajuste.favorito / 2));
  const pEmpate = conEmpate ? Math.max(0.01, 1 - pLocal - pVisita) : 0;

  const mercado: Vias = { local: pLocal, empate: pEmpate, visita: pVisita };
  const hayTotal = m.total != null && m.total > 0;

  if (conEmpate) {
    const medias = hayTotal
      ? calibrarConTotal(m.total! * (1 + ajuste.total), pLocal)
      : calibrar(pLocal, pVisita);

    const dist = ajustarVias(distribucionFutbol(medias, TECHO_FUTBOL), {
      local: pLocal,
      empate: pEmpate,
      visita: pVisita,
    });

    return {
      dist,
      diagnostico: {
        modelo: "futbol",
        escalaLocal: medias.lambdaLocal,
        escalaVisita: medias.lambdaVisita,
        totalUsado: medias.lambdaLocal + medias.lambdaVisita,
        totalDelMercado: hayTotal ? m.total : null,
        calibracion: hayTotal ? "total_del_mercado" : "dos_vias",
        mercado,
      },
    };
  }

  // Americano. Aquí no hay respaldo: sin total o sin línea de puntos no se
  // puede fijar la escala, y un Poisson improvisado sería el modelo que ya se
  // probó y se tiró.
  if (!hayTotal) return "sin_total";
  if (m.linea == null) return "sin_linea_de_puntos";

  const total = m.total! * (1 + ajuste.total);
  // Mover el favorito mueve la línea de puntos: un punto porcentual de
  // probabilidad vale ~0.35 puntos de línea alrededor del 50%.
  const linea = m.linea - ajuste.favorito * 35;
  const medias = mediasDeLaLinea(total, linea);

  if (medias.mediaLocal <= 0 || medias.mediaVisita <= 0) {
    return "sin_linea_de_puntos";
  }

  const dist = ajustarVias(distribucionNfl(medias, TECHO_NFL), {
    local: pLocal,
    empate: null,
    visita: pVisita,
  });

  return {
    dist,
    diagnostico: {
      modelo: "americano",
      escalaLocal: medias.mediaLocal,
      escalaVisita: medias.mediaVisita,
      totalUsado: total,
      totalDelMercado: m.total,
      calibracion: "total_del_mercado",
      mercado,
    },
  };
}

/**
 * El marcador que se va a escribir, con todo lo que hace falta para auditarlo
 * después.
 *
 * Devuelve `{ ok: false, falta }` en vez de lanzar: un partido sin línea no es
 * un error del programa, es un partido que hoy no se puede predecir, y la
 * tarea tiene que poder contarlos por motivo en vez de morirse en el primero.
 */
export function predecirMarcador({ mercado, marcadorMax }: PeticionPronos): ResultadoPronos {
  const m = lineaDe(mercado);
  if (!m) return { ok: false, falta: "sin_momios" };

  const base = armar(m, { favorito: 0, total: 0 });
  if (typeof base === "string") return { ok: false, falta: base };

  const candidatos = ordenarCandidatos(base.dist, marcadorMax);
  const elegido = candidatos[0];
  if (!elegido) return { ok: false, falta: "vias_incompletas" };

  const estabilidad = estabilidadDe((ajuste) => {
    const otro = armar(m, ajuste);
    // Un escenario que no se puede armar no cuenta como pérdida: no es que la
    // elección fuera mala, es que ese escenario no existe.
    if (typeof otro === "string") return { mejor: 1, mio: 1 };

    const lista = ordenarCandidatos(otro.dist, marcadorMax);
    const mio = lista.find(
      (c) => c.local === elegido.local && c.visitante === elegido.visitante,
    );
    // Si mi marcador ni aparece entre los candidatos de ese escenario, la
    // pérdida es todo lo que valía: la poda lo descartó por improbable.
    return { mejor: lista[0]?.esperados ?? 1, mio: mio?.esperados ?? 0 };
  });

  return {
    ok: true,
    prediccion: {
      ...elegido,
      alternativas: candidatos.slice(1, 5),
      estabilidad,
      diagnostico: base.diagnostico,
    },
  };
}
