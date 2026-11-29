import { test } from "node:test";
import assert from "node:assert/strict";
import { titularPrevia, traducirMotivoBaja } from "./previa.ts";

test("titular: favorito solo con la mitad o más; mejor con diez puntos de ventaja; si no, parejo", () => {
  assert.deepEqual(titularPrevia({ local: 62, empate: 21, visitante: 17 }), { tipo: "favorito", lado: "local", de10: 6 });
  // Deportivo–Barcelona real: 10 · 45 · 45. Barcelona no es «favorito», pero gana o empata en 9 de 10.
  assert.deepEqual(titularPrevia({ local: 10, empate: 45, visitante: 45 }), { tipo: "mejor", lado: "visitante", de10: 9 });
  assert.deepEqual(titularPrevia({ local: 35, empate: 33, visitante: 32 }), { tipo: "parejo" });
  assert.deepEqual(titularPrevia({ local: 0, empate: 50, visitante: 50 }), { tipo: "favorito", lado: "visitante", de10: 5 });
});

test("motivo de la baja: fijos, por parte del cuerpo, y lo desconocido tal cual", () => {
  assert.equal(traducirMotivoBaja("Red Card"), "Tarjeta roja");
  assert.equal(traducirMotivoBaja("Injury"), "Lesión");
  assert.equal(traducirMotivoBaja("Knee Injury"), "Lesión de rodilla");
  assert.equal(traducirMotivoBaja("Ankle Injury"), "Lesión de tobillo");
  assert.equal(traducirMotivoBaja("Hamstring Injury"), "Lesión de isquiotibial");
  assert.equal(traducirMotivoBaja("Muscle Injury"), "Lesión muscular");
  assert.equal(traducirMotivoBaja("Knee Surgery"), "Cirugía de rodilla");
  assert.equal(traducirMotivoBaja("Something Odd"), "Something Odd");
  assert.equal(traducirMotivoBaja(null), null);
});
