import { test } from "node:test";
import assert from "node:assert/strict";
import { consumoDe } from "./consumo.ts";
import { detalleAmericano, detalleFutbol, previos, type FixtureDetalle } from "./detalle.ts";

const base = (o: Partial<FixtureDetalle> = {}): FixtureDetalle => ({
  fixture: { id: 1, date: "2026-11-28T20:00:00+00:00", status: { short: "2H" } },
  teams: { home: { id: 541, name: "Real Madrid" }, away: { id: 542, name: "Alaves" } },
  goals: { home: 0, away: 1 }, ...o,
});
const ev = (o: { m: number; x?: number | null; equipo: number; tipo: string; detalle: string; jugador?: string | null; id?: number | null; otro?: string | null }) =>
  ({ time: { elapsed: o.m, extra: o.x ?? null }, team: { id: o.equipo }, player: { id: o.id === undefined ? 9 : o.id, name: o.jugador ?? "X" }, assist: { id: null, name: o.otro ?? null }, type: o.tipo, detail: o.detalle });

test("eventos: tipo, lado y a quién pertenece", () => {
  const d = detalleFutbol(base({ events: [
    ev({ m: 22, equipo: 542, tipo: "Goal", detalle: "Normal Goal", jugador: "Toni Martínez" }),
    ev({ m: 45, x: 1, equipo: 541, tipo: "Card", detalle: "Yellow Card", jugador: "José Mourinho", id: null }),
    ev({ m: 60, equipo: 541, tipo: "subst", detalle: "Substitution 1", jugador: "Sale", otro: "Entra" }),
    ev({ m: 70, equipo: 541, tipo: "Goal", detalle: "Own Goal" }),
    ev({ m: 75, equipo: 541, tipo: "Goal", detalle: "Missed Penalty" }),
    ev({ m: 80, equipo: 542, tipo: "Card", detalle: "Second Yellow card" }),
  ] }));
  assert.deepEqual(d.eventos.map((e) => e.tipo), ["gol", "amarilla", "cambio", "autogol", "penal_fallado", "roja"]);
  assert.equal(d.eventos[0]!.lado, "visitante");
  assert.equal(d.eventos[1]!.dt, true, "una tarjeta sin id de jugador es del cuerpo técnico");
  assert.equal(d.eventos[1]!.x, 1);
  assert.deepEqual([d.eventos[2]!.jugador, d.eventos[2]!.otro], ["Sale", "Entra"]);
});

test("estadísticas: los textos del proveedor se vuelven números, y solo las que se enseñan", () => {
  const s = (id: number, pos: string, xg: string) => ({ team: { id }, statistics: [{ type: "Ball Possession", value: pos }, { type: "expected_goals", value: xg }, { type: "Offsides", value: 3 }, { type: "Total Shots", value: 11 }] });
  const d = detalleFutbol(base({ statistics: [s(542, "25%", "0.41"), s(541, "75%", "0.99")] }));
  assert.deepEqual(d.estadisticas, [
    { c: "posesion", l: 75, v: 25, u: "%" }, { c: "tiros", l: 11, v: 11, u: "" }, { c: "esperados", l: 0.99, v: 0.41, u: "" },
  ]);
});

test("alineaciones: por líneas, y sin los dos onces no hay alineación", () => {
  const j = (n: number, grid: string | null) => ({ player: { id: n, name: `J${n}`, number: n, pos: "M", grid } });
  const a = (id: number) => ({ team: { id }, formation: "4-3-3", coach: { name: "DT" }, startXI: [j(9, "4:1"), j(1, "1:1"), j(5, "2:2")], substitutes: [j(20, null)] });
  const d = detalleFutbol(base({ lineups: [a(542), a(541)] }));
  assert.deepEqual(d.alineaciones!.local.once.map((x) => x.n), [1, 5, 9]);
  assert.equal(d.alineaciones!.visitante.banca[0]!.fila, null);
  assert.equal(detalleFutbol(base({ lineups: [a(541)] })).alineaciones, null);
  assert.equal(detalleFutbol(base()).alineaciones, null);
});

test("previos: solo lo ya jugado, sin el propio partido, el más reciente primero", () => {
  const f = (id: number, fecha: string, corto: string) => base({ fixture: { id, date: fecha, status: { short: corto } }, goals: { home: 2, away: 1 } });
  const p = previos([f(1, "2026-11-28T20:00:00+00:00", "2H"), f(2, "2025-04-21T19:30:00+00:00", "FT"), f(3, "2026-04-21T19:30:00+00:00", "FT"), f(4, "2027-01-01T00:00:00+00:00", "NS")], 1, 542);
  assert.deepEqual(p.map((x) => x.fecha), ["2026-04-21", "2025-04-21"]);
  assert.equal(p[0]!.cruzado, true, "el local de aquel día es el visitante de hoy");
});

test("americano: anotaciones con su marcador y los datos con la ortografía del proveedor", () => {
  const d = detalleAmericano(
    [{ quarter: "First", minute: "6:03", team: { id: 22 }, player: { name: "T.J. Watt" }, type: "TD", comment: "Fumble Recovery", score: { home: 7, away: 0 } },
     { quarter: "Second", minute: "11:10", team: { id: 28 }, player: { name: "A. Singleton" }, type: "Safety", comment: "Safety", score: { home: 14, away: 2 } }],
    [{ team: { id: 22 }, statistics: { yards: { total: 247 }, posession: { total: "26:08" }, first_downs: { total: 12, third_down_efficiency: "6-13" }, rushings: { total: 117 } } },
     { team: { id: 28 }, statistics: { yards: { total: 301 }, posession: { total: "33:52" }, first_downs: { total: 19, third_down_efficiency: "4-12" }, rushings: { total: 80 } } }],
    22);
  assert.deepEqual(d.anotaciones.map((a) => [a.cuarto, a.lado, a.ml, a.mv]), [[1, "local", 7, 0], [2, "visitante", 14, 2]]);
  assert.deepEqual(d.datos.find((x) => x.c === "posesion"), { c: "posesion", l: "26:08", v: "33:52" });
  assert.deepEqual(d.datos.find((x) => x.c === "terceras"), { c: "terceras", l: "6-13", v: "4-12" });
  assert.equal(d.datos.some((x) => x.c === "pase"), false, "lo que no llega no se inventa");
});

test("consumo: lo que dice /status, y nada si viene incompleto", () => {
  assert.deepEqual(consumoDe("futbol", { response: { subscription: { plan: "Pro", end: "2026-12-28T20:06:29+00:00" }, requests: { current: 183, limit_day: 7500 } } }),
    { api: "futbol", usadas: 183, limite: 7500, plan: "Pro", vence: "2026-12-28T20:06:29+00:00" });
  assert.equal(consumoDe("americano", { response: {} }), null);
  assert.equal(consumoDe("americano", {}), null);
});
