import { test } from "node:test";
import assert from "node:assert/strict";
import {
  configuracionValida, conPronos, costoDificil, cuentaRegresiva, esRepetida, favoritoDisponible,
  pagaDeVisita, tocables, temporadasParaCrear, type EdicionParaCrear,
  VIDAS_GRUPO, vidasValidas, puedeCambiarVidas, vidasGeneral, vidasPropia,
} from "./grupo-uep.ts";

test("Difícil solo con elección propia", () => {
  assert.equal(configuracionValida("general", "normal"), true);
  assert.equal(configuracionValida("propia", "normal"), true);
  assert.equal(configuracionValida("propia", "dificil"), true);
  assert.equal(configuracionValida("general", "dificil"), false);
});

test("Pronos y «De visita» solo en la elección general", () => {
  assert.equal(conPronos("general"), true);
  assert.equal(conPronos("propia"), false);
  assert.equal(pagaDeVisita("general"), true);
  assert.equal(pagaDeVisita("propia"), false);
});

const ed = (id: string, empieza: string | null, quedanJornadas = true, aproximada: string | null = null): EdicionParaCrear =>
  ({ id, empieza, termina: null, aproximada, quedanJornadas });
const hoy = new Date("2026-12-11T16:00:00Z");

test("temporadas para crear: la en curso y la siguiente, nada más lejos", () => {
  const laliga = [ed("26-27 v2", "2027-01-03T15:00:00Z"), ed("26-27 v1", "2026-08-15T17:00:00Z"), ed("27-28 v1", null, true, "2027-08-15T00:00:00Z")];
  assert.deepEqual(temporadasParaCrear(laliga, hoy).map((e) => [e.id, e.tipo]), [["26-27 v1", "en_curso"], ["26-27 v2", "siguiente"]]);
});

test("la en curso sin jornadas por empezar no se ofrece; la anunciada sí, por su fecha aproximada", () => {
  const ligaMx = [ed("Apertura 2026", "2026-07-17T00:00:00Z", false), ed("Clausura 2027", null, true, "2027-01-09T00:00:00Z"), ed("Apertura 2027", null, true, "2027-07-16T00:00:00Z")];
  assert.deepEqual(temporadasParaCrear(ligaMx, hoy).map((e) => [e.id, e.tipo]), [["Clausura 2027", "siguiente"]]);
});

test("sin fecha ni aproximada no se ofrece", () => {
  assert.deepEqual(temporadasParaCrear([ed("x", null)], hoy), []);
});

test("cuenta regresiva: ya, días, semanas y meses", () => {
  assert.deepEqual(cuentaRegresiva("2026-12-11T15:00:00Z", hoy), { unidad: "ya" });
  assert.deepEqual(cuentaRegresiva("2026-12-12T15:00:00Z", hoy), { unidad: "dias", valor: 1 });
  assert.deepEqual(cuentaRegresiva("2026-12-24T16:00:00Z", hoy), { unidad: "dias", valor: 13 });
  assert.deepEqual(cuentaRegresiva("2027-01-09T00:00:00Z", hoy), { unidad: "semanas", valor: 4 });
  assert.deepEqual(cuentaRegresiva("2027-07-16T00:00:00Z", hoy), { unidad: "meses", valor: 7 });
  assert.deepEqual(cuentaRegresiva("2027-02-20T00:00:00Z", hoy), { unidad: "meses", valor: 3 });
});

test("repetido: ya usado en el ciclo", () => {
  assert.equal(esRepetida(7, [3, 7]), true);
  assert.equal(esRepetida(8, [3, 7]), false);
});

test("en Difícil el repetido no juega: cuesta exactamente una vida", () => {
  assert.equal(costoDificil({ repetida: true, resultado: "gano" }), 1);
  assert.equal(costoDificil({ repetida: true, resultado: "fallo" }), 1);
  assert.equal(costoDificil({ repetida: true, resultado: null }), 1);
  assert.equal(costoDificil({ repetida: false, resultado: "gano" }), 0);
  assert.equal(costoDificil({ repetida: false, resultado: "fallo" }), 1);
  assert.equal(costoDificil({ repetida: false, resultado: null }), null);
  assert.equal(costoDificil({ repetida: true, resultado: null, anulada: true }), 0);
});

const P = (local: number, visitante: number, probLocal: number | null, probVisitante: number | null) => ({ local, visitante, probLocal, probVisitante });

test("favorito disponible: el más probable entre los que aún puedes usar", () => {
  const j = [P(1, 2, 0.64, 0.14), P(3, 4, 0.3, 0.45), P(5, 6, 0.7, 0.1)];
  assert.equal(favoritoDisponible(j, []), 5);
  assert.equal(favoritoDisponible(j, [5]), 1);
  assert.equal(favoritoDisponible(j, [5, 1]), 4);
});

test("sin probabilidad, el mejor lugar en la tabla; al final, el id menor", () => {
  const j = [P(1, 2, null, null), P(3, 4, null, null)];
  assert.equal(favoritoDisponible(j, [], new Map([[1, 9], [2, 4], [3, 1], [4, 12]])), 3);
  assert.equal(favoritoDisponible(j, []), 1);
  assert.equal(favoritoDisponible([P(1, 2, 0.5, 0.5)], [], new Map([[2, 3], [1, 8]])), 2);
});

test("una probabilidad le gana a la falta de ella", () => {
  assert.equal(favoritoDisponible([P(1, 2, null, 0.2), P(3, 4, null, null)], [], new Map([[3, 1]])), 2);
});

test("el veto no aplica si solo queda un equipo libre o no juega nadie", () => {
  assert.equal(favoritoDisponible([P(1, 2, 0.6, 0.2)], [1]), null);
  assert.equal(favoritoDisponible([], []), null);
});

test("con todo usado, el ciclo se reinicia y el veto mira a todos", () => {
  assert.equal(favoritoDisponible([P(1, 2, 0.2, 0.6)], [1, 2]), 2);
});

test("qué se puede tocar: Normal apaga lo usado; Difícil solo el vetado", () => {
  assert.deepEqual(tocables([1, 2, 3, 4], [2], "normal"), [1, 3, 4]);
  assert.deepEqual(tocables([1, 2], [1, 2], "normal"), [1, 2]);
  assert.deepEqual(tocables([1, 2, 3, 4], [2], "dificil"), [1, 2, 3, 4]);
  assert.deepEqual(tocables([1, 2, 3, 4], [2], "dificil", 3), [1, 2, 4]);
  assert.deepEqual(tocables([3], [], "dificil", 3), [3]);
});

test("Vidas del grupo: de 1 a 5, enteras, 5 por omisión", () => {
  assert.equal(VIDAS_GRUPO.omision, 5);
  for (const n of [1, 2, 3, 4, 5]) assert.equal(vidasValidas(n), true);
  for (const n of [0, 6, 10, -1, 2.5, Number.NaN]) assert.equal(vidasValidas(n), false);
});

test("Las vidas se cambian hasta el primer partido del arranque; en espera, siempre", () => {
  const ahora = new Date("2027-01-09T01:00:00Z");
  assert.equal(puedeCambiarVidas(null, ahora), true);
  assert.equal(puedeCambiarVidas("2027-01-09T01:00:01Z", ahora), true);
  assert.equal(puedeCambiarVidas("2027-01-09T01:00:00Z", ahora), false, "a la hora exacta ya cerró");
  assert.equal(puedeCambiarVidas("2027-01-08T20:00:00Z", ahora), false);
});

test("General: un grupo de N pierde lo mismo que el país desde el arranque", () => {
  assert.equal(vidasGeneral(5, 3), 3);
  assert.equal(vidasGeneral(4, 3), 2);
  assert.equal(vidasGeneral(2, 3), 0, "tres fallos: fuera del grupo con 2 en el país");
  assert.equal(vidasGeneral(0, 3), 0);
  assert.equal(vidasGeneral(5, 5), 5, "un grupo de 5 es el de hoy");
  assert.equal(vidasGeneral(5, 1), 1);
  assert.equal(vidasGeneral(4, 1), 0, "muerte súbita");
});

test("Propia: el total menos lo que cuesta; nunca baja de cero", () => {
  assert.equal(vidasPropia(3, { fallos: 1, repetidas: 0, sin: 0 }), 2);
  assert.equal(vidasPropia(1, { fallos: 0, repetidas: 1, sin: 0 }), 0, "Difícil con 1: repetir es quedar fuera");
  assert.equal(vidasPropia(2, { fallos: 2, repetidas: 1, sin: 1 }), 0);
  assert.equal(vidasPropia(5, { fallos: 0, repetidas: 0, sin: 0 }), 5);
});
