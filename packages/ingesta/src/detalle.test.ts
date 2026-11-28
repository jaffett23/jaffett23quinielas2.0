import { test } from "node:test";
import assert from "node:assert/strict";
import { consumoDe } from "./consumo.ts";
import { unir } from "./detalles.ts";
import { bajas, detalleAmericano, detalleFutbol, figuras, lideresJuego, prediccion, previos, type FixtureDetalle } from "./detalle.ts";
import { divisionEs, lideres, posicionesAmericano, posicionesFutbol, rachaEs, zonaDe } from "./liga-datos.ts";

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

test("figura: la mejor calificación entre quienes jugaron al menos 45 minutos", () => {
  const j = (name: string, rating: string | null, minutes: number) => ({ player: { name }, statistics: [{ games: { minutes, rating }, shots: { total: 2 }, goals: { total: 1, assists: null }, passes: { total: 30 } }] });
  const f = base({ players: [{ team: { id: 541 }, players: [j("Suplente", "8.99", 29), j("Titular", "7.80", 90), j("Sin nota", null, 90)] }, { team: { id: 542 }, players: [j("Rival", "8.10", 77)] }] });
  const r = figuras(f);
  assert.deepEqual(r.map((x) => [x.nombre, x.lado]), [["Rival", "visitante"], ["Titular", "local"]]);
  assert.equal(r[0]!.calificacion, 8.1);
  assert.equal(figuras(base()).length, 0);
});

test("predicción: porcentajes en texto a números; sin porcentajes no hay predicción", () => {
  const par = (h: string, a: string) => ({ home: h, away: a });
  const p = prediccion({ predictions: { percent: { home: "10%", draw: "45%", away: "45%" } }, comparison: { form: par("27%", "73%"), att: par("30.0%", "70.0%"), def: par("40%", "60%"), total: par("27.0%", "73.0%") } });
  assert.deepEqual(p, { local: 10, empate: 45, visitante: 45, forma: [27, 73], ataque: [30, 70], defensa: [40, 60], total: [27, 73] });
  assert.equal(prediccion(undefined), null);
});

test("bajas: por equipo, y «Questionable» es duda", () => {
  const b = (id: number, name: string, type: string, reason: string) => ({ team: { id }, player: { name, type, reason } });
  const r = bajas([b(541, "A", "Missing Fixture", "Ankle Injury"), b(542, "B", "Questionable", "Knock"), b(542, "C", "Missing Fixture", "Red Card")], 541);
  assert.deepEqual(r.local, [{ jugador: "A", duda: false, motivo: "Ankle Injury" }]);
  assert.deepEqual(r.visitante.map((x) => [x.jugador, x.duda]), [["B", true], ["C", false]]);
});

test("líderes del juego de la NFL: el de más yardas de cada grupo", () => {
  const jug = (name: string, st: Record<string, string>) => ({ player: { name }, statistics: Object.entries(st).map(([n, value]) => ({ name: n, value })) });
  const r = lideresJuego([{ team: { id: 22 }, groups: [
    { name: "Passing", players: [jug("Mason Rudolph", { "comp att": "9/15", yards: "142", "passing touch downs": "1" })] },
    { name: "Rushing", players: [jug("A", { "total rushes": "5", yards: "20", "rushing touch downs": "0" }), jug("B", { "total rushes": "11", yards: "71", "rushing touch downs": "0" })] },
  ] }], 22);
  assert.deepEqual(r, [
    { grupo: "pase", jugador: "Mason Rudolph", lado: "local", linea: "9/15 · 142 yd · 1 TD" },
    { grupo: "carrera", jugador: "B", lado: "local", linea: "11 acarreos · 71 yd · 0 TD" },
  ]);
});

test("zonas: cada liga escribe la suya y todas caen en la misma clave", () => {
  assert.equal(zonaDe("Promotion - Champions League (League phase)", "laliga"), "champions");
  assert.equal(zonaDe("Champions League league stage", "serie-a"), "champions");
  assert.equal(zonaDe("Promotion - Europa League (League phase)", "premier"), "europa");
  assert.equal(zonaDe("Promotion - Conference League (Qualification)", "laliga"), "conference");
  assert.equal(zonaDe("Relegation - LaLiga2", "laliga"), "descenso");
  assert.equal(zonaDe("Relegation", "serie-a"), "descenso");
  assert.equal(zonaDe("Promotion - Liga MX (Apertura - Play Offs: Quarter-finals)", "liga-mx"), "liguilla");
  assert.equal(zonaDe("Promotion - Champions League (Play Offs: 1/8-finals)", "champions"), "directo");
  assert.equal(zonaDe("Promotion - Champions League (Play Offs: 1/16-finals)", "champions"), "playoff");
  assert.equal(zonaDe("Play-offs", "serie-a"), "playoff");
  assert.equal(zonaDe(null, "laliga"), null);
});

test("posiciones: futbol plano; NFL por división, con división y racha traducibles", () => {
  const tramo = (w: number, d: number, l: number) => ({ played: w + d + l, win: w, draw: d, lose: l, goals: { for: 20, against: 9 } });
  const f = posicionesFutbol([{ league: { standings: [[{ rank: 1, team: { id: 529 }, points: 36, goalsDiff: 11, description: "Promotion - Champions League (League phase)", all: tramo(11, 3, 0), home: tramo(6, 1, 0), away: tramo(5, 2, 0) }]] } }], "laliga");
  assert.deepEqual(f[0], { equipo: "529", puesto: 1, pts: 36, pj: 14, g: 11, e: 3, p: 0, gf: 20, gc: 9, dif: 11, zona: "champions", casa: "6-1-0", visita: "5-2-0" });
  const n = (division: string, position: number, id: number) => ({ conference: "x", division, position, team: { id }, won: 10, lost: 1, ties: 0, points: { for: 326, against: 218 }, records: { home: "5-1", road: "5-0" }, streak: "W7" });
  const a = posicionesAmericano([n("NFC West", 1, 3), n("AFC East", 2, 2), n("AFC East", 1, 20)]);
  assert.deepEqual(a.map((x) => [x.conferencia, x.division, x.puesto, x.equipo]), [["AFC", "AFC East", 1, "20"], ["AFC", "AFC East", 2, "2"], ["NFC", "NFC West", 1, "3"]]);
  assert.equal(divisionEs("AFC East"), "AFC Este");
  assert.equal(rachaEs("W7"), "G7");
  assert.equal(rachaEs("L2"), "P2");
});

test("líderes: la cifra según la lista, sin ceros", () => {
  const j = (name: string, total: number | null, yellow: number) => ({ player: { name }, statistics: [{ team: { id: 7 }, games: { appearences: 14 }, goals: { total, assists: 3 }, cards: { yellow, red: 0 } }] });
  assert.deepEqual(lideres([j("S. Rondón", 17, 2), j("Otro", null, 1)], "goles"), [{ jugador: "S. Rondón", equipo: "7", cifra: 17, pj: 14 }]);
  assert.deepEqual(lideres([j("S. Rondón", 17, 2)], "amarillas")[0]!.cifra, 2);
  assert.equal(lideres([j("S. Rondón", 17, 2)], "rojas").length, 0);
});

test("unir: lo de un mismo partido va en una fila; cerrado si alguna lo dice", () => {
  const r = unir([{ partido_id: 1, datos: { previos: [] }, cerrado: false }, { partido_id: 2, datos: { a: 1 }, cerrado: false }, { partido_id: 1, datos: { prediccion: { local: 10 } }, cerrado: true }]);
  assert.deepEqual(r, [{ partido_id: 1, datos: { previos: [], prediccion: { local: 10 } }, cerrado: true }, { partido_id: 2, datos: { a: 1 }, cerrado: false }]);
});
