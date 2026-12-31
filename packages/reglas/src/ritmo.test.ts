import assert from "node:assert/strict";
import { test } from "node:test";
import { gruposDelPaso, type HechosRitmo, jornadaLlena, ritmo, vecinos } from "./ritmo.ts";

const base: HechosRitmo = { marcadores: 0, faltan: 0, en_grupo: false, eligio_uep: false, uep: { liga_id: 1, clave: "liga-mx", nombre: "Liga MX" }, saltos: [] };
const en = (h: Partial<HechosRitmo>) => ritmo({ ...base, ...h });

test("recién llegada: paso 1 de 4", () => assert.deepEqual(en({}), { paso: 1, lugar: 1, total: 4, faltan: 4 }));
test("con uno o dos guardados sigue en el 1", () => assert.equal(en({ marcadores: 2, faltan: 8 }).paso, 1));
test("con tres pasa a completar la jornada", () => assert.deepEqual(en({ marcadores: 3, faltan: 7 }), { paso: 2, lugar: 2, total: 4, faltan: 3 }));
test("una jornada con un solo partido abierto no la deja atorada en el 1", () => assert.equal(en({ marcadores: 1, faltan: 0 }).paso, 3));
test("llena la jornada: tu gente, sin esperar a que se juegue", () => assert.equal(en({ marcadores: 10 }).paso, 3));
test("«Ahora no» en el grupo pasa a Último en pie, y luego se abre todo", () => {
  assert.deepEqual(en({ marcadores: 10, saltos: [3] }), { paso: 4, lugar: 4, total: 4, faltan: 1 });
  assert.equal(en({ marcadores: 10, saltos: [3, 4] }).paso, null);
  assert.equal(en({ marcadores: 10, en_grupo: true, eligio_uep: true }).paso, null);
});
test("quien llegó por el enlace de un grupo lo tiene hecho desde el principio", () => {
  assert.deepEqual(en({ en_grupo: true }), { paso: 1, lugar: 2, total: 4, faltan: 3 });
});
test("sin liga donde competir en Último en pie son tres pasos", () => {
  assert.deepEqual(en({ marcadores: 10, uep: null }), { paso: 3, lugar: 3, total: 3, faltan: 1 });
  assert.equal(en({ marcadores: 10, uep: null, en_grupo: true }).paso, null);
  assert.equal(en({ uep: null, eligio_uep: true }).total, 4);
});
test("la jornada llena pide al menos un marcador", () => {
  assert.equal(jornadaLlena({ marcadores: 0, faltan: 0 }), false);
  assert.equal(jornadaLlena({ marcadores: 10, faltan: 0 }), true);
  assert.equal(jornadaLlena({ marcadores: 3, faltan: 7 }), false);
});
test("vecinos: cinco filas conmigo dentro, también en las orillas", () => {
  const f = (yo: number, n = 10) => Array.from({ length: n }, (_, i) => ({ i, soy_yo: i === yo }));
  assert.deepEqual(vecinos(f(5)).map((x) => x.i), [3, 4, 5, 6, 7]);
  assert.deepEqual(vecinos(f(0)).map((x) => x.i), [0, 1, 2, 3, 4]);
  assert.deepEqual(vecinos(f(9)).map((x) => x.i), [5, 6, 7, 8, 9]);
  assert.deepEqual(vecinos(f(1, 2)).map((x) => x.i), [0, 1]);
});
test("el paso 3 ofrece solo quinielas de su liga, primero las de más gente y hasta tres", () => {
  const g = (id: string, liga_clave: string, miembros: number, modalidad = "quiniela") => ({ id, liga_clave, miembros, modalidad });
  const todos = [g("a", "nfl", 7), g("b", "nfl", 40, "ultimo_en_pie"), g("c", "premier", 30), g("d", "nfl", 12), g("e", "nfl", 1), g("f", "nfl", 3)];
  assert.deepEqual(gruposDelPaso(todos, "nfl").map((x) => x.id), ["d", "a", "f"]);
  assert.deepEqual(gruposDelPaso(todos, "serie-a"), []);
  assert.deepEqual(gruposDelPaso(todos, null), []);
});
