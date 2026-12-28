import assert from "node:assert/strict";
import { test } from "node:test";
import { apuntaHilo, avanzaHilo, creaHilo, HILO, MOTOR_HILO, quienesHilo, tocaHilo, type ToqueHilo } from "@jaffett23/reglas";
import { leerToques, revisarVictoria, type PartidaBase } from "./minijuego-victoria.ts";

const base = (semilla: number): PartidaBase => ({ modo: "mueve", pelotas: 4, de_pronos: 2, semilla, motor: MOTOR_HILO, estado: "abierta" });

/** Una partida como la juega el teléfono, apuntando cada vez que recarga. */
function juega(p: PartidaBase) {
  const e = creaHilo(p.semilla, quienesHilo(p.modo, p.pelotas, 0, p.de_pronos)), toques: ToqueHilo[] = [];
  while (!e.fin) {
    const m = e.bolas[0]!.vivo && e.paso >= e.bolas[0]!.listo ? apuntaHilo(e, 0, 0) : null;
    const t = m && { paso: e.paso, x: Math.round(m.x * 1000), y: Math.round(m.y * 1000) };
    if (t && tocaHilo(e, p.modo, 0, t)) toques.push(t);
    avanzaHilo(e);
  }
  return { gana: e.gana === 0, pasos: e.paso, toques };
}

test("dice lo mismo que el teléfono, gane o pierda", () => {
  let ganadas = 0;
  for (let s = 1; s <= 40; s++) {
    const p = base(s * 104729), j = juega(p);
    assert.deepEqual(revisarVictoria(p, leerToques(JSON.parse(JSON.stringify(j.toques.map((t) => [t.paso, t.x, t.y]))))!), { resultado: j.gana ? "gano" : "perdio", pasos: j.pasos });
    if (j.gana) ganadas++;
  }
  assert.ok(ganadas > 5 && ganadas < 40, String(ganadas));
});
test("los toques de una partida no sirven para otra, ni con otro motor", () => {
  let s = 1; while (!juega(base(s)).gana) s++;
  const j = juega(base(s));
  assert.equal(revisarVictoria({ ...base(s), motor: MOTOR_HILO + 1 }, j.toques).resultado, "no_coincide");
  assert.notDeepEqual(revisarVictoria(base(s + 1), j.toques), { resultado: "gano", pasos: j.pasos });
});
test("un cuerpo con otra forma no pasa", () => {
  for (const v of [null, {}, "x", [[1, 2]], [[1, 2, "3"]], [[1.5, 0, 0]], [[1, 0, null]], Array(HILO.tope).fill([0, 0, 0])]) assert.equal(leerToques(v), null);
  assert.deepEqual(leerToques([]), []);
});
