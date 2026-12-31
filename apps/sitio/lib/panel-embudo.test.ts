import assert from "node:assert/strict";
import { test } from "node:test";
import type { Embudo, SemanaEmbudo } from "../app/panel/tipos.ts";
import { conVisitas, juegaYVuelve, lunesDe, pasos, renglones } from "./panel-embudo.ts";

const semana = (x: Partial<SemanaEmbudo>): SemanaEmbudo => ({ semana: "2026-12-21", completa: true, nuevas: 10, jugaron: 6, pronto: 5, volvieron: 4, juega_y_vuelve: 3, segunda: 2, gente: 1, otro: 0, ...x });
const e = (semanas: SemanaEmbudo[], extra: Partial<Embudo> = {}): Embudo => ({ semanas, pasos: {}, pasos_desde: null, visitas_desde: "2026-12-17", ...extra });

test("el lunes de una semana, también en domingo y al cruzar el año", () => {
  assert.equal(lunesDe("2026-12-17"), "2026-12-14");
  assert.equal(lunesDe("2026-12-21"), "2026-12-21");
  assert.equal(lunesDe("2027-01-03"), "2026-12-28");
});
test("juega y vuelve: solo semanas completas y con visitas", () => {
  assert.deepEqual(juegaYVuelve(e([semana({})])), { deDiez: 3, base: 10 });
  assert.deepEqual(juegaYVuelve(e([semana({ semana: "2026-12-28", completa: false, juega_y_vuelve: 10 }), semana({}), semana({ semana: "2026-12-07" })])), { deDiez: 3, base: 10 });
  assert.equal(juegaYVuelve(e([semana({ completa: false })])), null);
  assert.equal(juegaYVuelve(e([])), null);
  assert.equal(juegaYVuelve(e([semana({})], { visitas_desde: null })), null);
});
test("antes de contar visitas no se inventa quién volvió", () => {
  assert.equal(conVisitas({ semana: "2026-12-07" }, "2026-12-17"), false);
  const [r] = renglones(e([semana({ semana: "2026-12-07" })]));
  assert.deepEqual(r!.celdas.map((c) => c.texto), ["10", "6", "5", "—", "—", "2", "1", "0"]);
  assert.equal(r!.celdas[1]!.parte, 60);
});
test("los pasos salen todos, en orden y sin dividir entre cero", () => {
  const vacio = pasos(e([]));
  assert.equal(vacio.length, 15);
  assert.ok(vacio.every((p) => p.n === 0 && p.ancho === 0));
  const p = pasos(e([], { pasos: { acceso_visto: 40, perfil_creado: 10 } }));
  assert.deepEqual([p[0]!.ancho, p[4]!.ancho], [100, 25]);
});

test("testers, amigos y familia se anotan junto a las nuevas, sin cambiar la cifra (098, 099)", () => {
  const e = { semanas: [semana({ nuevas: 10, testers: 4, amigos: 2, familia: 1 }), semana({ nuevas: 10 })], pasos: {}, pasos_desde: null, visitas_desde: "2026-12-01" };
  const [con, sin] = renglones(e);
  assert.equal(con!.celdas[0]!.texto, "10");
  assert.equal(con!.celdas[0]!.nota, "4 testers · 2 de amigos · 1 de familia");
  assert.equal(sin!.celdas[0]!.nota, undefined);
});
