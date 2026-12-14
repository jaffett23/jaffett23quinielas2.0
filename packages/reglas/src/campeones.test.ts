import { test } from "node:test";
import assert from "node:assert/strict";
import { CAMPEONES, coronableDesde, despuesDe, pasoCeremonia, podioCampeones, type Competidor } from "./campeones.ts";

let n = 0;
const c = (usuario: string, puntos: number, extra: Partial<Competidor> = {}): Competidor => ({
  usuario, puntos, esIa: false, interna: false, exactos: 0, resultados: 0,
  primeraPrediccion: "2026-07-17T00:00:00Z", creado: `2026-01-${String(++n).padStart(2, "0")}T00:00:00Z`, ...extra,
});

// El Apertura 2026 de México, como quedó en la base el 14 de diciembre de 2026.
const apertura = [
  c("Benhamin26", 123, { exactos: 8, resultados: 58 }),
  c("brauliorobles23", 110, { exactos: 12, resultados: 44 }),
  c("Pronos23", 92, { exactos: 10, resultados: 39, esIa: true }),
  c("NIDROLO11", 85, { exactos: 4, resultados: 33 }),
  c("1uis3nrique", 30), c("abraham", 17), c("Weaveroide30", 15), c("asolisgaribay", 12),
  c("gabopumas2025", 12), c("rafasaenz9516", 8), c("Stephy_alv", 6),
  c("brauliorobles23prueb", 2, { interna: true }),
];

test("el Apertura 2026: Benhamin26 campeón, Pronos tercero en el podio", () => {
  assert.deepEqual(podioCampeones(apertura, CAMPEONES.minimoPais), [
    { usuario: "Benhamin26", lugar: 1, titulo: true, esIa: false },
    { usuario: "brauliorobles23", lugar: 2, titulo: false, esIa: false },
    { usuario: "Pronos23", lugar: 3, titulo: false, esIa: true },
  ]);
});

test("si Pronos termina primero, se queda su lugar y el título es de la mejor persona", () => {
  const p = podioCampeones([c("Pronos23", 200, { esIa: true }), ...apertura.filter((x) => !x.esIa)], 5);
  assert.deepEqual(p.map((x) => [x.usuario, x.lugar, x.titulo]), [["Pronos23", 1, false], ["Benhamin26", 2, true], ["brauliorobles23", 3, false]]);
});

test("menos del mínimo no corona: Perú con una persona, ni la cuenta interna cuenta", () => {
  assert.deepEqual(podioCampeones([c("rutapazaocon12", 2)], CAMPEONES.minimoPais), []);
  const cuatro = [c("a", 9), c("b", 8), c("cc", 7), c("d", 6), c("interna", 5, { interna: true })];
  assert.deepEqual(podioCampeones(cuatro, 5), []);
  assert.equal(podioCampeones([...cuatro, c("e", 1)], 5)[0]!.usuario, "a");
});

test("en un grupo bastan tres personas; Pronos no cuenta para el mínimo", () => {
  assert.deepEqual(podioCampeones([c("a", 9), c("b", 8), c("Pronos23", 20, { esIa: true })], CAMPEONES.minimoGrupo), []);
  const p = podioCampeones([c("a", 9), c("b", 8), c("cc", 7), c("Pronos23", 20, { esIa: true })], CAMPEONES.minimoGrupo);
  assert.deepEqual(p.map((x) => [x.usuario, x.titulo]), [["Pronos23", false], ["a", true], ["b", false]]);
});

test("con Pronos y otro arriba, la persona campeona puede salir cuarta y aun así lleva el título", () => {
  // Pronos 1.º: el título baja a la mejor persona.
  const p = podioCampeones([c("Pronos23", 50, { esIa: true }), c("x", 40), c("y", 30), c("z", 20)], 3);
  assert.deepEqual(p.map((x) => x.usuario), ["Pronos23", "x", "y"]);
  assert.equal(p.find((x) => x.titulo)!.usuario, "x");
});

test("el desempate: exactos, resultados, quien envió antes y quien llegó antes", () => {
  const a = c("a", 10, { exactos: 2 }), b = c("b", 10, { exactos: 3 });
  assert.equal(podioCampeones([a, b, c("z1", 1), c("z2", 1), c("z3", 1)], 5)[0]!.usuario, "b");
  const d = c("d", 10, { primeraPrediccion: "2026-07-18T00:00:00Z" }), e = c("e", 10, { primeraPrediccion: "2026-07-17T00:00:00Z" });
  assert.equal(podioCampeones([d, e, c("z1", 1), c("z2", 1), c("z3", 1)], 5)[0]!.usuario, "e");
  const f = c("f", 10, { primeraPrediccion: null }), g = c("g", 10);
  assert.equal(podioCampeones([f, g, c("z1", 1), c("z2", 1), c("z3", 1)], 5)[0]!.usuario, "g");
});

test("se corona 12 horas después del último partido calificado", () => {
  assert.equal(coronableDesde("2026-12-14T04:10:00Z").toISOString(), "2026-12-14T16:10:00.000Z");
});

test("la ceremonia: Telón, luego «Tu temporada»; si se la salta, una vez más y ya", () => {
  let e = null as ReturnType<typeof despuesDe> | null;
  assert.equal(pasoCeremonia(e), "telon");
  e = despuesDe(e, "telon");
  assert.equal(pasoCeremonia(e), "temporada");
  e = despuesDe(e, "salto");
  assert.equal(pasoCeremonia(e), "temporada");
  e = despuesDe(e, "salto");
  assert.equal(pasoCeremonia(e), null);
  assert.equal(pasoCeremonia(despuesDe(despuesDe(null, "telon"), "temporada")), null);
  // cerrar la app a medio Telón sin terminar: vuelve el Telón
  assert.equal(pasoCeremonia({ telonVisto: false, temporadaVista: false, saltos: 0 }), "telon");
});
