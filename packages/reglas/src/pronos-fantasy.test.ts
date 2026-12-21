import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PRONOS_FANTASY, probabilidadDeJugar, puntosPorPartido, ajustePartido, esperados, mejorOnce,
  armarPlantilla, cambiarPlantilla, plantillaValida, acomodar,
  type CandidatoPronos, type PartidoHistoria, type PartidoProximo,
} from "./pronos-fantasy.ts";
import { FANTASY, contarCambios, type Posicion } from "./fantasy.ts";

const juega = (n: number, puntos = 2): PartidoHistoria[] => Array.from({ length: n }, () => ({ minutos: 90, puntos }));
const parejo: PartidoProximo = { gana: 0.4, empata: 0.3, pierde: 0.3, local: true };

/** Una liga chica: 10 equipos, por equipo 2 POR, 5 DEF, 5 MED, 3 DEL, con precios y puntos que suben juntos. */
function liga(): CandidatoPronos[] {
  const r: CandidatoPronos[] = [];
  let id = 1;
  const plan: [Posicion, number][] = [["POR", 2], ["DEF", 5], ["MED", 5], ["DEL", 3]];
  for (let eq = 1; eq <= 10; eq++) {
    for (const [pos, n] of plan) {
      for (let k = 0; k < n; k++) {
        const nivel = ((id * 7) % 10) / 10; // 0 … 0.9, repartido
        const precio = Math.round((5 + 18 * nivel) * 2) / 2;
        const puntos = Math.round(nivel * 6);
        // Los de precio piso casi nunca juegan, como en la vida real.
        const historia = precio <= 5 ? juega(8, 0).map(() => ({ minutos: 0, puntos: 0 })) : juega(8, puntos);
        r.push({ id, posicion: pos, equipo: eq, precio, historia, proximos: [parejo, parejo, parejo] });
        id++;
      }
    }
  }
  return r;
}

/* ── El esperado ───────────────────────────────────────────────────────── */

test("probabilidad de jugar: siempre juega ≈ 1, nunca juega ≈ 0, sin datos el previo", () => {
  assert.ok(probabilidadDeJugar(juega(8)) > 0.75);
  assert.ok(probabilidadDeJugar(juega(8).map(() => ({ minutos: 0, puntos: 0 }))) < 0.05);
  assert.equal(probabilidadDeJugar([]), PRONOS_FANTASY.pJuegaSinDatos);
});

test("probabilidad de jugar: pesa más lo reciente y castiga faltar al último", () => {
  const volvio = [...juega(4).map(() => ({ minutos: 0, puntos: 0 })), ...juega(4)];
  const dejo = [...juega(4), ...juega(4).map(() => ({ minutos: 0, puntos: 0 }))];
  assert.ok(probabilidadDeJugar(volvio) > probabilidadDeJugar(dejo));
  const falto = [...juega(7), { minutos: 0, puntos: 0 }];
  assert.ok(probabilidadDeJugar(falto) < probabilidadDeJugar(juega(8)) * PRONOS_FANTASY.siFaltoElUltimo + 1e-9);
});

test("puntos por partido: cuentan solo los jugados y se encogen hacia la media de la posición", () => {
  const h = [{ minutos: 90, puntos: 10 }, { minutos: 0, puntos: 0 }];
  const k = PRONOS_FANTASY.previoPuntos;
  assert.equal(puntosPorPartido(h, 1), (10 + k * 1) / (1 + k));
  assert.equal(puntosPorPartido([], 1.5), 1.5);
});

test("ajuste del partido: favorito sube, débil baja, sin proveedor solo la localía", () => {
  assert.ok(ajustePartido("DEF", { gana: 0.7, empata: 0.2, pierde: 0.1, local: true }) > 1);
  assert.ok(ajustePartido("DEL", { gana: 0.1, empata: 0.2, pierde: 0.7, local: false }) < 1);
  assert.equal(ajustePartido("MED", { gana: null, empata: null, pierde: null, local: true }), 1 + PRONOS_FANTASY.localia);
  assert.equal(ajustePartido("MED", { gana: null, empata: null, pierde: null, local: false }), 1 - PRONOS_FANTASY.localia);
});

test("esperado: 0 si su equipo no juega la jornada o si está de baja; la baja solo cuenta para la que viene", () => {
  const base = { id: 1, posicion: "DEL" as Posicion, equipo: 1, precio: 10, historia: juega(8, 4) };
  const e = esperados([
    { ...base, proximos: [null, parejo, parejo] },
    { ...base, id: 2, baja: true, proximos: [parejo, parejo, parejo] },
  ]);
  assert.equal(e.get(1)!.puntos[0], 0);
  assert.ok(e.get(1)!.puntos[1]! > 0);
  assert.equal(e.get(2)!.puntos[0], 0);
  assert.equal(e.get(2)!.juega[0], 0);
  assert.ok(e.get(2)!.puntos[1]! > 0);
});

/* ── El once ───────────────────────────────────────────────────────────── */

test("mejor once: respeta mínimos y máximos por línea y toma a los mejores", () => {
  const pos = new Map<number, Posicion>([[1, "POR"], [2, "POR"], [3, "DEF"], [4, "DEF"], [5, "DEF"], [6, "DEF"], [7, "MED"], [8, "MED"], [9, "MED"], [10, "DEL"], [11, "DEL"], [12, "DEL"], [13, "DEL"], [14, "MED"]]);
  const valor = (id: number) => (id === 2 ? 50 : id >= 10 && id <= 13 ? 10 : 1);
  const once = mejorOnce([...pos.keys()], pos, valor)!;
  assert.equal(once.length, 11);
  assert.ok(once.includes(2) && !once.includes(1), "un solo portero, el mejor");
  assert.equal(once.filter((id) => pos.get(id) === "DEL").length, 3, "como mucho 3 delanteros aunque haya 4 buenos");
  assert.ok(once.filter((id) => pos.get(id) === "DEF").length >= 3);
});

/* ── Armar y cambiar ───────────────────────────────────────────────────── */

test("armar: la plantilla cumple todas las reglas de cualquiera (150, 3 por equipo, formación, capitán)", () => {
  const cs = liga();
  const d = armarPlantilla(cs)!;
  assert.deepEqual(plantillaValida(d.plantilla, cs), []);
  assert.equal(d.cambios, 0);
  const costo = [...d.plantilla.titulares, ...d.plantilla.banca].reduce((s, id) => s + cs.find((c) => c.id === id)!.precio, 0);
  assert.ok(costo <= FANTASY.presupuestoInicial);
});

test("armar: con menos presupuesto, también cabe; y es determinista", () => {
  const cs = liga();
  const a = armarPlantilla(cs, 120)!, b = armarPlantilla(cs, 120)!;
  assert.deepEqual(plantillaValida(a.plantilla, cs, 120), []);
  assert.deepEqual(a, b);
});

test("armar: capitán = el de más esperado del once, vice el segundo", () => {
  const cs = liga();
  const d = armarPlantilla(cs)!;
  const e = esperados(cs);
  const orden = [...d.plantilla.titulares].sort((x, y) => e.get(y)!.puntos[0]! - e.get(x)!.puntos[0]!);
  assert.equal(e.get(d.plantilla.capitan)!.puntos[0], e.get(orden[0]!)!.puntos[0]);
  assert.equal(e.get(d.plantilla.vice)!.puntos[0], e.get(orden[1]!)!.puntos[0]);
});

test("armar: nunca mete en el once a quien no juega si hay quien juegue y quepa", () => {
  const cs = liga();
  const d = armarPlantilla(cs)!;
  const e = esperados(cs);
  const sinJugar = d.plantilla.titulares.filter((id) => e.get(id)!.juega[0]! < 0.1);
  // Puede haber alguno por presupuesto, pero nunca la mitad del once.
  assert.ok(sinJugar.length <= 3, `${sinJugar.length} titulares que no juegan`);
});

test("cambiar: nunca más de 2 cambios y la plantilla sigue siendo válida", () => {
  const cs = liga();
  const d = armarPlantilla(cs)!;
  // Se lesionan tres del once: Pronos solo puede cambiar a dos.
  const fuera = new Set(d.plantilla.titulares.slice(1, 4));
  const despues = cs.map((c) => (fuera.has(c.id) ? { ...c, baja: true, historia: [...c.historia, { minutos: 0, puntos: 0 }] } : c));
  const n = cambiarPlantilla(despues, d.plantilla);
  assert.ok(n.cambios <= FANTASY.cambiosGratis);
  assert.equal(contarCambios(d.plantilla, n.plantilla), n.cambios);
  assert.deepEqual(plantillaValida(n.plantilla, despues), []);
  assert.ok(n.cambios >= 1, "cambia a alguien de baja");
});

test("cambiar: si nada sube el esperado lo suficiente, no cambia", () => {
  const cs = liga();
  const d = armarPlantilla(cs)!;
  const n = cambiarPlantilla(cs, d.plantilla);
  assert.equal(n.cambios, 0);
});

test("cambiar: un jugador cuyo partido ya empezó no sale", () => {
  const cs = liga();
  const d = armarPlantilla(cs)!;
  const todos = [...d.plantilla.titulares, ...d.plantilla.banca];
  const despues = cs.map((c) => (todos.includes(c.id) ? { ...c, baja: true } : c));
  const cerrados = new Set(todos);
  const n = cambiarPlantilla(despues, d.plantilla, FANTASY.presupuestoInicial, FANTASY.porEquipo, cerrados);
  assert.equal(n.cambios, 0);
});

test("cambiar: quien ya no está en la liga sale primero", () => {
  const cs = liga();
  const d = armarPlantilla(cs)!;
  const seVa = d.plantilla.titulares.find((id) => id !== d.plantilla.capitan)!;
  const sinEl = cs.filter((c) => c.id !== seVa);
  const n = cambiarPlantilla(sinEl, d.plantilla);
  assert.ok(![...n.plantilla.titulares, ...n.plantilla.banca].includes(seVa));
  assert.deepEqual(plantillaValida(n.plantilla, sinEl), []);
});

test("acomodar: once ordenado por línea y banca por esperado", () => {
  const cs = liga();
  const d = armarPlantilla(cs)!;
  const e = esperados(cs);
  const pos = new Map(cs.map((c) => [c.id, c.posicion]));
  const p = acomodar([...d.plantilla.titulares, ...d.plantilla.banca], pos, e);
  const orden = ["POR", "DEF", "MED", "DEL"];
  const lineas = p.titulares.map((id) => orden.indexOf(pos.get(id)!));
  assert.deepEqual(lineas, [...lineas].sort((a, b) => a - b));
  const vb = p.banca.map((id) => e.get(id)!.puntos[0]);
  assert.deepEqual(vb, [...vb].sort((a, b) => b! - a!));
});
