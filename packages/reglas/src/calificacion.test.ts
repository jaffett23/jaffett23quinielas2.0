import { test } from "node:test";
import assert from "node:assert/strict";
import { calificar, contarPuntos, estadoMarcador, estadoResultado } from "./calificacion.ts";

test("el ejemplo del reglamento: Toluca 4-1 contra un 2-1 real da 2", () => {
  const d = calificar(2, 1, 4, 1);
  assert.deepEqual(d, { local: 0, visitante: 1, resultado: 1, total: 2, exacto: false });
});

test("marcador exacto: 3 puntos, sin bono", () => {
  assert.equal(calificar(2, 1, 2, 1).total, 3);
  assert.equal(calificar(2, 1, 2, 1).exacto, true);
});

test("empate acertado sin los goles: solo el resultado", () => {
  assert.equal(calificar(1, 1, 0, 0).total, 1);
});

test("un marcador acertado con el resultado al revés: 1 punto", () => {
  assert.deepEqual(calificar(1, 2, 3, 2), { local: 0, visitante: 1, resultado: 0, total: 1, exacto: false });
});

test("nada acertado: 0", () => {
  assert.equal(calificar(0, 3, 2, 1).total, 0);
});

test("NFL: mismas reglas con marcadores altos", () => {
  assert.equal(calificar(27, 24, 27, 20).total, 2);
  assert.equal(calificar(27, 24, 27, 24).exacto, true);
});

test("penales: el marcador es el empate; acierta quien dijo empate o al que pasó", () => {
  // 1-1 tras la prórroga, pasa el local por penales.
  assert.equal(calificar(1, 1, 1, 1, "local").total, 3, "el empate exacto vale 3");
  assert.equal(calificar(1, 1, 1, 1, "local").exacto, true);
  assert.equal(calificar(1, 1, 0, 0, "local").total, 1, "dijo empate, sin los goles");
  assert.equal(calificar(1, 1, 2, 1, "local").total, 2, "acertó visitante y al que pasó");
  assert.equal(calificar(1, 1, 0, 2, "local").resultado, 0, "dijo al que quedó fuera");
});

test("sin penales, un empate real premia a quien dijo empate", () => {
  assert.equal(calificar(1, 1, 1, 1).total, 3);
  assert.equal(calificar(1, 1, 1, 1, null).total, 3);
});

test("en vivo: un marcador rebasado está perdido; uno por alcanzar, vivo", () => {
  assert.equal(estadoMarcador(3, 2), "perdido");
  assert.equal(estadoMarcador(1, 2), "vivo");
  assert.equal(estadoMarcador(2, 2), "logrado");
  assert.equal(estadoMarcador(null, 2), "pendiente");
});

test("en vivo: el resultado no se resuelve hasta el final", () => {
  assert.equal(estadoResultado(1, 0, 2, 0, false), "vivo");
  assert.equal(estadoResultado(1, 0, 2, 0, true), "logrado");
  assert.equal(estadoResultado(1, 1, 2, 0, true, "visitante"), "perdido");
  assert.equal(estadoResultado(1, 1, 0, 0, true, "visitante"), "logrado");
  assert.equal(estadoResultado(1, 0, null, 0, true), "pendiente");
});

test("contar: asegurados y en juego", () => {
  assert.deepEqual(contarPuntos(["logrado", "vivo", "perdido"]), { asegurados: 1, enJuego: 2 });
});
