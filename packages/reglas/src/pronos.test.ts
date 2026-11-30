/**
 * JAFFETT23 · Tests de la elección del marcador
 * ---------------------------------------------------------------------------
 * Aquí viven las tres regularidades que aparecieron corriendo el modelo a mano
 * de agosto a octubre de 2026. **No están escritas como `if` en el código a
 * propósito:** son descripciones de lo que hace el óptimo, no reglas que
 * haya que imponerle. Si alguna deja de cumplirse, quiero que falle una prueba
 * y que alguien decida si cambió el modelo o cambió el futbol.
 *
 *   1. favorito por encima del ~70%  →  el marcador SUBE
 *   2. total por encima de ~2.85     →  marcan los DOS
 *   3. por debajo de los dos         →  margen MÍNIMO (1-0 / 0-1)
 *   4. empate por encima de los dos  →  0-0
 *
 * Las líneas son reales (de la v1) y están citadas con su partido. Se escriben
 * como momio decimal porque así se publicaron, y el ayudante `linea` las pasa a
 * probabilidades sin margen, que es lo que recibe el modelo en la v2. La
 * conversión reproduce la de la v1 —decimal → americano redondeado → implícita
 * → sin margen— para que cada escenario sea exactamente el mismo.
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  ajustarVias,
  ordenarCandidatos,
  predecirMarcador,
  type Mercado,
  type Vias,
} from "./pronos.ts";
import { distribucion as distribucionFutbol, vias } from "./pronos-futbol.ts";
import { distribucion as distribucionNfl, mediasDeLaLinea } from "./pronos-nfl.ts";

/** De momio decimal —como lo publican las casas europeas— a americano. */
const americano = (decimal: number) =>
  decimal >= 2
    ? Math.round((decimal - 1) * 100)
    : -Math.round(100 / (decimal - 1));

/** Un juego de momios como el que guarda `partidos.momios`. */
const implicita = (momio: number) =>
  momio < 0 ? -momio / (-momio + 100) : 100 / (momio + 100);

const linea = (
  dLocal: number,
  dEmpate: number | null,
  dVisita: number,
  extra: { total?: number; lineaLocal?: number } = {},
): Mercado => {
  const brutas = [dLocal, dVisita, dEmpate].map((d) => (d == null ? null : implicita(americano(d))));
  const suma = brutas.reduce<number>((t, p) => t + (p ?? 0), 0);
  const [local, visitante, empate] = brutas.map((p) => (p == null ? null : p / suma));
  return {
    local: local!,
    visitante: visitante!,
    empate: empate ?? null,
    linea: extra.lineaLocal ?? null,
    total: extra.total ?? null,
  };
};

const FUTBOL = 20;
const AMERICANO = 100;

function pedir(mercado: Mercado, marcadorMax = FUTBOL) {
  const r = predecirMarcador({ mercado, marcadorMax });
  assert.ok(r.ok, `esperaba predicción, salió ${r.ok ? "" : r.falta}`);
  return r.prediccion;
}

/* ── El ajuste de vías ───────────────────────────────────────────────────── */

test("el ajuste deja las tres vías EXACTAS", () => {
  const dist = distribucionFutbol({ lambdaLocal: 1.5, lambdaVisita: 1.2 });
  const objetivo: Vias = { local: 0.372, empate: 0.27, visita: 0.358 };

  const ajustada = ajustarVias(dist, objetivo);
  const v = vias(ajustada);

  assert.ok(Math.abs(v.local - objetivo.local) < 1e-12, `P(1) = ${v.local}`);
  assert.ok(Math.abs(v.empate - objetivo.empate) < 1e-12, `P(X) = ${v.empate}`);
  assert.ok(Math.abs(v.visita - objetivo.visita) < 1e-12, `P(2) = ${v.visita}`);
});

test("el ajuste no cambia la forma DENTRO de cada región", () => {
  // Lo que arregla es cuánto pesa ganar, empatar o perder; no qué marcadores
  // son más probables entre los que gana el local.
  const dist = distribucionFutbol({ lambdaLocal: 1.5, lambdaVisita: 1.2 });
  const ajustada = ajustarVias(dist, { local: 0.5, empate: 0.2, visita: 0.3 });

  // 2-0 y 3-1 están los dos en la región «gana el local».
  const antes = dist[2]![0]! / dist[3]![1]!;
  const despues = ajustada[2]![0]! / ajustada[3]![1]!;
  assert.ok(Math.abs(antes - despues) < 1e-9);
});

test("con el empate en null, el americano conserva su propio empate", () => {
  const dist = distribucionNfl(mediasDeLaLinea(44, -3));
  const antes = vias(dist);
  const ajustada = ajustarVias(dist, { local: 0.6, empate: null, visita: 0.4 });
  const despues = vias(ajustada);

  assert.ok(
    Math.abs(despues.empate - antes.empate) < 1e-9,
    "el empate no se toca",
  );
  // Y las dos victorias se reparten lo que sobra en la proporción pedida.
  assert.ok(
    Math.abs(despues.local / despues.visita - 0.6 / 0.4) < 1e-9,
    "la proporción entre las dos victorias es la del mercado",
  );
  assert.ok(Math.abs(despues.local + despues.empate + despues.visita - 1) < 1e-12);
});

/* ── La función objetivo ─────────────────────────────────────────────────── */

test("los puntos esperados salen de calificar(), y coinciden con la cuenta a mano", () => {
  /**
   * Esta prueba documenta POR QUÉ se puede llamar a `calificar` celda por
   * celda sin reescribir la regla: el resultado es idéntico a la
   * descomposición que hice a mano durante veinte jornadas,
   *
   *     esperados = P(local = a) + P(visitante = b) + P(acierta el ganador)
   *
   * y esa igualdad vale porque la regla de la casa es ADITIVA y SEPARABLE. El
   * día que deje de serlo —un bonus por marcador perfecto, por ejemplo— esta
   * prueba fallará, y será la señal de que la descomposición a mano ya no
   * sirve y el código, que no la usa, sí.
   */
  const dist = ajustarVias(
    distribucionFutbol({ lambdaLocal: 1.52, lambdaVisita: 1.36 }),
    { local: 0.406, empate: 0.26, visita: 0.334 },
  );

  const margLocal: number[] = [];
  const margVisita: number[] = [];
  for (let a = 0; a < dist.length; a++) {
    for (let b = 0; b < dist[a]!.length; b++) {
      margLocal[a] = (margLocal[a] ?? 0) + dist[a]![b]!;
      margVisita[b] = (margVisita[b] ?? 0) + dist[a]![b]!;
    }
  }
  const v = vias(dist);

  const candidatos = ordenarCandidatos(dist, FUTBOL);
  for (const c of candidatos.slice(0, 12)) {
    const signo =
      c.local > c.visitante ? v.local : c.local === c.visitante ? v.empate : v.visita;
    const aMano = margLocal[c.local]! + margVisita[c.visitante]! + signo;
    assert.ok(
      Math.abs(c.esperados - aMano) < 1e-9,
      `${c.local}-${c.visitante}: modelo ${c.esperados} vs a mano ${aMano}`,
    );
  }
});

test("el orden es por puntos esperados, no por probabilidad del marcador", () => {
  // La distinción que hace falso lo intuitivo. El marcador más probable no
  // tiene que ser el primero de la lista.
  const dist = ajustarVias(
    distribucionFutbol({ lambdaLocal: 1.37, lambdaVisita: 1.34 }),
    { local: 0.372, empate: 0.27, visita: 0.358 },
  );
  const candidatos = ordenarCandidatos(dist, FUTBOL);

  for (let i = 1; i < candidatos.length; i++) {
    assert.ok(candidatos[i - 1]!.esperados >= candidatos[i]!.esperados);
  }

  const masProbable = [...candidatos].sort((x, y) => y.exacto - x.exacto)[0]!;
  const elegido = candidatos[0]!;
  // No se exige que sean distintos —a veces coinciden— sino que el criterio
  // sea el otro: el elegido nunca puede tener MENOS esperados.
  assert.ok(elegido.esperados >= masProbable.esperados);
});

test("la poda de candidatos no pierde nada · 24 por lado = sin poda", () => {
  /**
   * Sin poda, un partido de la NFL son 4225 candidatos y `predecir` tardaba
   * 1775 ms; con 24 por lado tarda 488. El argumento de por qué es seguro está
   * en `CANDIDATOS_POR_LADO`, y esta prueba es la que lo sostiene: doce líneas
   * reales de americano, de un total de 36 a uno de 62 y con el favorito en
   * los dos lados.
   *
   * Si alguien baja el número y empieza a perder marcadores, aquí se entera.
   */
  const lineas: Array<[number, number]> = [
    [38, -7], [41, -3], [44, -1.5], [44, +3],
    [47, -6.5], [49, -10], [51, +2.5], [54, -7],
    [36, -1], [58, -13], [62, -7], [40, +6],
  ];

  for (const [total, lineaLocal] of lineas) {
    const dist = ajustarVias(distribucionNfl(mediasDeLaLinea(total, lineaLocal)), {
      local: 0.55,
      empate: null,
      visita: 0.45,
    });

    const podado = ordenarCandidatos(dist, AMERICANO, 24)[0]!;
    const entero = ordenarCandidatos(dist, AMERICANO, 999)[0]!;

    assert.deepEqual(
      { local: podado.local, visitante: podado.visitante },
      { local: entero.local, visitante: entero.visitante },
      `total ${total} línea ${lineaLocal}: la poda cambió la elección`,
    );
    assert.ok(Math.abs(podado.esperados - entero.esperados) < 1e-12);
  }
});

test("los marcadores del americano son marcadores de americano", () => {
  // Salen 17-10, 20-17, 24-17, 27-17, 27-20 según la línea. No está impuesto
  // en ningún sitio: es la mecánica de 7·TD + 3·FG haciendo su trabajo.
  const esperados: Record<string, string> = {
    "38/-7": "17-10",
    "44/-1.5": "20-17",
    "54/-7": "27-17",
  };

  for (const [clave, marcador] of Object.entries(esperados)) {
    const [total, lineaLocal] = clave.split("/").map(Number) as [number, number];
    const dist = ajustarVias(distribucionNfl(mediasDeLaLinea(total, lineaLocal)), {
      local: 0.55,
      empate: null,
      visita: 0.45,
    });
    const c = ordenarCandidatos(dist, AMERICANO)[0]!;
    assert.equal(`${c.local}-${c.visitante}`, marcador, `con ${clave}`);
  }
});

test("ningún candidato pasa de marcador_max", () => {
  const dist = distribucionNfl(mediasDeLaLinea(54, -7));
  const candidatos = ordenarCandidatos(dist, 20);
  for (const c of candidatos) {
    assert.ok(c.local <= 20 && c.visitante <= 20);
  }
});

/* ── Las cuatro regularidades ────────────────────────────────────────────── */

test("regularidad 3 · favorito moderado y total bajo → margen mínimo", () => {
  // América–Monterrey, Liga MX jornada 11: 58% / 24% / 18% estimado, con el
  // total de la Liga MX, que es la liga de menos goles de las siete.
  const p = pedir(linea(1.72, 4.17, 5.56, { total: 2.4 }));
  assert.deepEqual({ local: p.local, visitante: p.visitante }, { local: 1, visitante: 0 });
});

test("regularidad 1 · favorito por encima del 70% → el marcador sube", () => {
  // Viking–Bayern, Champions jornada 2: 21.00 / 10.50 / 1.08 decimal, es decir
  // el 86.6% para el visitante. El mercado de goles pedía ~4.5 (Over 4.5 a
  // −102). Es el favorito más extremo de las dos temporadas.
  const p = pedir(linea(21.0, 10.5, 1.08, { total: 4.5 }));

  assert.equal(p.local, 0, "el Viking no marca");
  assert.ok(
    p.visitante >= 2,
    `con el 86.6% el visitante gana por más de uno, salió ${p.visitante}`,
  );
  // Y el 1-0 clásico queda lejos: no es que empate, es que pierde.
  const unoCero = p.alternativas.find((c) => c.local === 1 && c.visitante === 0);
  assert.ok(!unoCero || unoCero.esperados < p.esperados);
});

test("regularidad 2 · total por encima de 2.85 → marcan los dos", () => {
  // Bodø/Glimt–Dortmund, Champions jornada 2: 3.20 / 4.20 / 2.05 decimal, con
  // un total de 3.45 — el segundo más alto de la jornada.
  const p = pedir(linea(3.2, 4.2, 2.05, { total: 3.45 }));
  assert.ok(p.local >= 1 && p.visitante >= 1, `salió ${p.local}-${p.visitante}`);
  assert.ok(p.visitante > p.local, "y lo gana el favorito");
});

test("regularidad 2 bis · el MISMO partido con total bajo deja de marcar los dos", () => {
  // La prueba limpia de que lo que manda es el total y no el favorito: se
  // dejan los tres momios quietos y solo se mueve la línea de goles.
  const alto = pedir(linea(3.2, 4.2, 2.05, { total: 3.45 }));
  const bajo = pedir(linea(3.2, 4.2, 2.05, { total: 2.1 }));

  assert.ok(alto.local >= 1, "con 3.45 marca el local");
  assert.equal(bajo.local, 0, "con 2.10 ya no");
});

test("regularidad 4 · el empate por encima de los dos equipos → un EMPATE", () => {
  // 3.00 / 2.80 / 3.10 decimal: 32.9% / 35.3% / 31.8% sin margen. El empate es
  // la vía más cara, que es la única situación en la que un empate gana.
  //
  // Esta regla salió de los CINCO empates de la jornada 9 de la Liga MX, y es
  // la que explica por qué la Liga MX es la peor liga del método: el modelo
  // estructuralmente casi nunca predice empates, y ahí los hay.
  for (const total of [1.6, 2.4, 3.2]) {
    const p = pedir(linea(3.0, 2.8, 3.1, { total }));
    assert.equal(
      p.local,
      p.visitante,
      `con total ${total} salió ${p.local}-${p.visitante}, que no es empate`,
    );
  }
});

test("regularidad 4 bis · QUÉ empate lo decide el total · frontera en 2.0", () => {
  /**
   * ⚠️ CORRECCIÓN A LA REGLA QUE APLIQUÉ A MANO.
   *
   * Durante las jornadas escribí dos cosas que juntas eran falsas: «predecir
   * 0-0 cuando el empate supere a los dos equipos» y «el 1-1 casi nunca
   * gana». Lo segundo vale cuando el empate NO domina; cuando domina, el 1-1
   * gana en casi todo el rango de totales reales.
   *
   * La razón es elemental y se me pasó: con λ por encima de 1 gol por equipo
   * —o sea, un total por encima de 2— la moda de un Poisson es 1, no 0. El
   * 0-0 solo gana en partidos de MENOS de dos goles esperados.
   *
   * Medido con los mismos momios y moviendo solo el total:
   *
   *   1.4 → 0-0    2.0 → empate técnico (1.095 los dos)    2.4 → 1-1
   *   1.6 → 0-0    2.1 → 1-1                              3.8 → 1-1
   *   1.8 → 0-0                                           4.4 → 2-2
   *
   * El total de la Liga MX ronda 2.4, así que en los cinco empates de la
   * jornada 9 la predicción correcta habría sido 1-1 y no 0-0. Es la clase de
   * error que una prueba atrapa y veinte jornadas a mano no.
   */
  const conTotal = (total: number) => {
    const p = pedir(linea(3.0, 2.8, 3.1, { total }));
    return `${p.local}-${p.visitante}`;
  };

  assert.equal(conTotal(1.4), "0-0", "por debajo de 2 goles, el 0-0");
  assert.equal(conTotal(1.8), "0-0");
  assert.equal(conTotal(2.4), "1-1", "por encima de 2 goles, el 1-1");
  assert.equal(conTotal(3.8), "1-1");
  assert.equal(conTotal(4.4), "2-2", "y más arriba, el 2-2");
});

/* ── El americano ────────────────────────────────────────────────────────── */

test("en la NFL el total manda tanto como el spread", () => {
  // El hallazgo de la semana 4 de 2026. Mismo favorito por 7, dos partidos
  // distintos. Si alguien leyera solo el spread, los dos darían lo mismo.
  const cerrado = pedir(
    linea(1.3, null, 3.8, { total: 38, lineaLocal: -7 }),
    AMERICANO,
  );
  const abierto = pedir(
    linea(1.3, null, 3.8, { total: 54, lineaLocal: -7 }),
    AMERICANO,
  );

  assert.ok(
    cerrado.local + cerrado.visitante < abierto.local + abierto.visitante,
    `cerrado ${cerrado.local}-${cerrado.visitante} vs abierto ${abierto.local}-${abierto.visitante}`,
  );
  // Y los dos marcadores son anotables de verdad.
  for (const m of [cerrado, abierto]) {
    for (const puntos of [m.local, m.visitante]) {
      assert.ok(
        ![1, 2, 4, 5, 8, 11].includes(puntos),
        `${puntos} puntos no se pueden anotar`,
      );
    }
  }
});

test("la NFL usa el modelo del americano y el futbol el del futbol", () => {
  const nfl = pedir(linea(1.3, null, 3.8, { total: 44, lineaLocal: -3 }), AMERICANO);
  assert.equal(nfl.diagnostico.modelo, "americano");

  const futbol = pedir(linea(1.72, 4.17, 5.56, { total: 2.4 }));
  assert.equal(futbol.diagnostico.modelo, "futbol");
});

/* ── Lo que falta ────────────────────────────────────────────────────────── */

test("un partido sin línea no es un error: es un partido que no se puede predecir", () => {
  const sin = { ok: false, falta: "sin_momios" };
  assert.deepEqual(predecirMarcador({ mercado: null, marcadorMax: FUTBOL }), sin);
  assert.deepEqual(predecirMarcador({ mercado: undefined, marcadorMax: FUTBOL }), sin);
  // Forma inesperada: viene de un jsonb y nada garantiza lo que trae.
  assert.deepEqual(predecirMarcador({ mercado: "—" as unknown as Mercado, marcadorMax: FUTBOL }), sin);
  assert.deepEqual(
    predecirMarcador({ mercado: { total: 2.5 } as unknown as Mercado, marcadorMax: FUTBOL }),
    sin,
  );
});

test("unas probabilidades que no pueden serlo no se usan", () => {
  const sin = { ok: false, falta: "sin_momios" };
  const con = (m: Partial<Mercado>) =>
    predecirMarcador({ mercado: { local: 0.5, visitante: 0.22, empate: 0.28, linea: null, total: 2.5, ...m }, marcadorMax: FUTBOL });

  assert.deepEqual(con({ local: 0 }), sin, "un cero no es una probabilidad de mercado");
  assert.deepEqual(con({ visitante: -0.1 }), sin);
  assert.deepEqual(con({ local: Number.NaN }), sin);
  assert.deepEqual(con({ empate: 0 }), sin, "un empate escrito pero absurdo tumba la línea");
  // Porcentajes en vez de fracciones: la suma se va a 100.
  assert.deepEqual(con({ local: 50, visitante: 22, empate: 28 }), sin);
  // Momios decimales por error: suman muy por encima de 1.
  assert.deepEqual(con({ local: 2.05, visitante: 3.75, empate: 3.1 }), sin);
});

test("una suma que se desvía poco se renormaliza, y da lo mismo que la limpia", () => {
  // Con el margen sin quitar la suma ronda 1.05: las mismas proporciones.
  const limpia = pedir({ local: 0.5, visitante: 0.22, empate: 0.28, linea: null, total: 2.5 });
  const conMargen = pedir({ local: 0.525, visitante: 0.231, empate: 0.294, linea: null, total: 2.5 });

  assert.deepEqual(
    { local: conMargen.local, visitante: conMargen.visitante },
    { local: limpia.local, visitante: limpia.visitante },
  );
  const m = conMargen.diagnostico.mercado;
  assert.ok(Math.abs(m.local + m.empate + m.visita - 1) < 1e-9);
  assert.ok(Math.abs(m.local - 0.5) < 1e-9);
});

test("el americano SIN total o SIN línea no se improvisa", () => {
  // En futbol, sin Over/Under hay respaldo —la calibración de dos vías—. En el
  // americano no: un Poisson improvisado es el modelo que ya se probó y se
  // tiró, y predecir mal es peor que no predecir.
  assert.deepEqual(
    predecirMarcador({ mercado: linea(1.3, null, 3.8, { lineaLocal: -3 }), marcadorMax: AMERICANO }),
    { ok: false, falta: "sin_total" },
  );
  assert.deepEqual(
    predecirMarcador({ mercado: linea(1.3, null, 3.8, { total: 44 }), marcadorMax: AMERICANO }),
    { ok: false, falta: "sin_linea_de_puntos" },
  );
});

test("el futbol SIN total sí tiene respaldo, y lo dice en el diagnóstico", () => {
  const conTotal = pedir(linea(1.6, 4.15, 5.8, { total: 2.74 }));
  assert.equal(conTotal.diagnostico.calibracion, "total_del_mercado");
  assert.equal(conTotal.diagnostico.totalDelMercado, 2.74);

  const sinTotal = pedir(linea(1.6, 4.15, 5.8));
  assert.equal(sinTotal.diagnostico.calibracion, "dos_vias");
  assert.equal(sinTotal.diagnostico.totalDelMercado, null);
  // El total usado es el que implica el 1X2, y se anota para poder comparar
  // los dos caminos cuando la bitácora tenga historial.
  assert.ok(sinTotal.diagnostico.totalUsado > 2);
});

/* ── La bitácora y la estabilidad ────────────────────────────────────────── */

test("el diagnóstico lleva las vías que se usaron, y ninguna casa", () => {
  // La v2 no guarda de qué casa salió la línea: lo que se audita son los
  // números con los que se decidió.
  const p = pedir(linea(1.72, 4.17, 5.56, { total: 2.4 }));

  const m = p.diagnostico.mercado;
  assert.ok(Math.abs(m.local + m.empate + m.visita - 1) < 1e-9);
  assert.ok(m.local > m.visita);
  assert.deepEqual(Object.keys(p.diagnostico).sort(), [
    "calibracion", "escalaLocal", "escalaVisita", "mercado", "modelo", "totalDelMercado", "totalUsado",
  ]);
});

test("la estabilidad va de 0 a 1, y un favorito claro es más estable que un volado", () => {
  // Arsenal–Lille (75.7%) contra Crystal Palace–Forest (35.3 / 28.7 / 36.0),
  // que fue la predicción más frágil de las veinte jornadas.
  const claro = pedir(linea(1.286, 6.0, 12.0, { total: 3.11 }));
  const volado = pedir(linea(2.74, 3.37, 2.69, { total: 2.45 }));

  for (const p of [claro, volado]) {
    assert.ok(p.estabilidad >= 0 && p.estabilidad <= 1);
  }
  assert.ok(
    claro.estabilidad > volado.estabilidad,
    `claro ${claro.estabilidad} vs volado ${volado.estabilidad}`,
  );
});

test("la estabilidad mide pérdida de valor, así que es comparable entre deportes", () => {
  /**
   * La segunda versión de esta métrica contaba en cuántos escenarios el
   * marcador seguía igual, y con una línea real de la NFL —Cincinnati–Cleveland,
   * línea −7.5 y total 43.5— daba **0%** para un 20-10 que es
   * un marcador normal de americano. El salto era al 17-10, que vale casi lo
   * mismo.
   *
   * Midiendo pérdida de valor, ese partido tiene que salir alto: no hay nada
   * frágil en él.
   */
  const cincinnati = pedir(
    linea(1.282, null, 3.8, { total: 43.5, lineaLocal: -7.5 }),
    AMERICANO,
  );
  assert.ok(
    cincinnati.estabilidad > 0.9,
    `CIN–CLE salió ${cincinnati.estabilidad}, y no tiene nada de frágil`,
  );

  // Y la escala es la misma en las dos ligas: un favorito claro de futbol
  // también pasa de 0.9.
  const arsenal = pedir(linea(1.286, 6.0, 12.0, { total: 3.11 }));
  assert.ok(arsenal.estabilidad > 0.9, `Arsenal–Lille salió ${arsenal.estabilidad}`);
});

test("⚠️ el rango útil de la estabilidad es 0.96–1.00, no 0–1", () => {
  /**
   * Esta prueba existe para que nadie lea un 0.96 como «casi perfecto».
   *
   * La pérdida por elegir el marcador vecino equivocado es genuinamente
   * pequeña —un 3 o 4% del valor del partido— así que la cifra se comprime
   * arriba. Lo que sirve es el ORDEN, no el valor absoluto: un volado a tres
   * bandas y un favorito resuelto tienen que separarse de forma consistente.
   *
   * Si algún día el rango se ensancha o se invierte, el comentario de
   * `estabilidadDe` dejó de ser cierto y hay que reescribirlo.
   */
  const volado = pedir(linea(2.74, 3.37, 2.69, { total: 2.45 }));
  const frontera = pedir(linea(2.5, 3.45, 2.6, { total: 2.86 }));
  const favorito = pedir(linea(1.6, 4.15, 5.8, { total: 2.74 }));
  const resuelto = pedir(linea(1.286, 6.0, 12.0, { total: 3.11 }));

  // Todos viven arriba: ninguno baja de 0.95.
  for (const p of [volado, frontera, favorito, resuelto]) {
    assert.ok(
      p.estabilidad > 0.95 && p.estabilidad <= 1,
      `fuera del rango documentado: ${p.estabilidad}`,
    );
  }

  // Y el orden es el que tiene que ser.
  assert.ok(frontera.estabilidad < volado.estabilidad);
  assert.ok(volado.estabilidad < favorito.estabilidad);
  assert.ok(favorito.estabilidad <= resuelto.estabilidad);
});

test("hay alternativas y van ordenadas por debajo de la elegida", () => {
  const p = pedir(linea(2.74, 3.37, 2.69, { total: 2.45 }));
  assert.equal(p.alternativas.length, 4);
  assert.ok(p.alternativas[0]!.esperados <= p.esperados);
  for (let i = 1; i < p.alternativas.length; i++) {
    assert.ok(p.alternativas[i - 1]!.esperados >= p.alternativas[i]!.esperados);
  }
});

test("el mismo partido da siempre el mismo marcador", () => {
  // Pura, sin reloj y sin aleatoriedad. Es lo que permite reproducir una
  // decisión de hace dos meses a partir de la bitácora.
  const mercado = linea(2.3, 4.0, 2.8, { total: 3.29 });
  const a = pedir(mercado);
  const b = pedir(mercado);
  assert.deepEqual(
    { local: a.local, visitante: a.visitante, esperados: a.esperados },
    { local: b.local, visitante: b.visitante, esperados: b.esperados },
  );
});
