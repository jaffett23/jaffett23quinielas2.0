import { test } from "node:test";
import assert from "node:assert/strict";
import { decidirPronosFantasy, type PendienteFantasy } from "./pronos-fantasy.ts";

const parejo = { gana: 0.4, empata: 0.3, pierde: 0.3, local: true };
function candidatos(cerrados: number[] = []) {
  const r = [];
  let id = 1;
  for (let eq = 1; eq <= 10; eq++) for (const [pos, n] of [["POR", 2], ["DEF", 5], ["MED", 5], ["DEL", 3]] as const) for (let k = 0; k < n; k++, id++) {
    const nivel = ((id * 7) % 10) / 10;
    r.push({ id, posicion: pos, equipo: eq, precio: String(5 + Math.round(18 * nivel)), cerrado: cerrados.includes(id),
      historia: Array.from({ length: 6 }, () => ({ minutos: 90, puntos: Math.round(nivel * 5) })), proximos: [parejo, parejo, parejo] });
  }
  return r;
}
const pendiente = (anterior: PendienteFantasy["anterior"] = null): PendienteFantasy =>
  ({ temporada: 8, liga: "premier", jornada: 1, numero: 17, proximo: "", tope: 3, presupuesto: 150, anterior });

test("primera vez: arma sin los que ya cerraron", () => {
  const cerrados = Array.from({ length: 40 }, (_, i) => i + 1);
  const d = decidirPronosFantasy(pendiente(), candidatos(cerrados))!;
  const todos = [...d.plantilla.titulares, ...d.plantilla.banca];
  assert.equal(todos.length, 14);
  assert.ok(todos.every((id) => !cerrados.includes(id)));
});

test("con plantilla anterior y uno suyo ya cerrado, no toca nada", () => {
  const d = decidirPronosFantasy(pendiente(), candidatos())!;
  const anterior = d.plantilla;
  assert.equal(decidirPronosFantasy(pendiente(anterior), candidatos([anterior.titulares[3]!])), null);
});

test("con plantilla anterior: como mucho 2 cambios", () => {
  const d = decidirPronosFantasy(pendiente(), candidatos())!;
  const n = decidirPronosFantasy(pendiente(d.plantilla), candidatos().map((c) => (d.plantilla.titulares.includes(c.id) ? { ...c, historia: c.historia.map(() => ({ minutos: 0, puntos: 0 })) } : c)))!;
  assert.ok(n.cambios <= 2 && n.cambios >= 1);
});
