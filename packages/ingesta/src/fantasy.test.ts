import { test } from "node:test";
import assert from "node:assert/strict";
import { cifrasFantasy, ligasFantasy, nombreCorto } from "./fantasy.ts";
import type { FixtureDetalle } from "./detalle.ts";

const LOCAL = 2283, VISITA = 2287;
const est = (o: { min: number | null; pos: string; sub?: boolean; g?: number; a?: number; sv?: number; ps?: number; pm?: number; am?: number; ro?: number; n?: number }) => ({
  games: { minutes: o.min, number: o.n ?? 7, position: o.pos, substitute: o.sub ?? false },
  goals: { total: o.g ?? null, assists: o.a ?? null, saves: o.sv ?? null },
  penalty: { saved: o.ps ?? null, missed: o.pm ?? null }, cards: { yellow: o.am ?? 0, red: o.ro ?? 0 },
});
const jug = (id: number, nombre: string, e: ReturnType<typeof est>) => ({ player: { id, name: nombre }, statistics: [e] });
const ev = (m: number, equipo: number, tipo: string, detalle: string, jugador: number | null, otro: number | null = null, x: number | null = null) =>
  ({ time: { elapsed: m, extra: x }, team: { id: equipo }, player: { id: jugador }, assist: { id: otro }, type: tipo, detail: detalle });

const partido = (): FixtureDetalle => ({
  fixture: { id: 1, date: "2026-11-28T02:00:00+00:00", status: { short: "FT" } },
  teams: { home: { id: LOCAL, name: "Monterrey" }, away: { id: VISITA, name: "Pumas" } },
  goals: { home: 2, away: 1 },
  lineups: [
    { team: { id: LOCAL }, formation: "4-4-2", coach: null, startXI: [1, 2, 3].map((id) => ({ player: { id, name: "x", number: id, pos: null, grid: null } })), substitutes: [] },
    { team: { id: VISITA }, formation: "4-4-2", coach: null, startXI: [10, 11].map((id) => ({ player: { id, name: "x", number: id, pos: null, grid: null } })), substitutes: [] },
  ],
  events: [
    ev(20, VISITA, "Goal", "Normal Goal", 11),                // recibe el local: 1, 2, 3 en la cancha
    ev(55, LOCAL, "subst", "Substitution 1", 2, 4),           // sale el 2, entra el 4
    ev(70, LOCAL, "Goal", "Own Goal", 10),                    // autogol del 10 (Pumas): lo recibe Pumas
    ev(80, LOCAL, "Card", "Red Card", 3),                     // el 3 se va expulsado
    ev(90, VISITA, "Goal", "Normal Goal", 11, null, 3),       // 90+3: recibe el local (1 y 4; el 3 ya no)
    ev(120, LOCAL, "Goal", "Penalty", 1, null, null),
  ].map((e, i) => (i === 5 ? { ...e, comments: "Penalty Shootout" } : e)) as never,
  players: [
    { team: { id: LOCAL }, players: [
      jug(1, "Esteban Andrada", est({ min: 90, pos: "G", sv: 7, ps: 1 })),
      jug(2, "Stefan Medina", est({ min: 55, pos: "D", am: 1 })),
      jug(3, "Víctor Guzmán", est({ min: 80, pos: "M", ro: 1 })),
      jug(4, "Iker Fimbres", est({ min: 35, pos: "M", sub: true, a: 1 })),
      jug(5, "Banca Sin Jugar", est({ min: null, pos: "F", sub: true })),
    ] },
    { team: { id: VISITA }, players: [
      jug(10, "Lisandro Magallán", est({ min: 90, pos: "D" })),
      jug(11, "Guillermo Martínez", est({ min: 90, pos: "F", g: 2, pm: 1 })),
    ] },
  ] as never,
}) as FixtureDetalle;

test("recibidos en la cancha: solo los goles del rival mientras estuvo jugando", () => {
  const c = new Map(cifrasFantasy(partido()).map((x) => [x.externo, x]));
  assert.equal(c.get("futbol:1")!.recibidos_en_cancha, 2, "el portero los vio los dos");
  assert.equal(c.get("futbol:2")!.recibidos_en_cancha, 1, "salió al 55: solo el del 20");
  assert.equal(c.get("futbol:3")!.recibidos_en_cancha, 1, "expulsado al 80: no le cuenta el del 90+3");
  assert.equal(c.get("futbol:4")!.recibidos_en_cancha, 1, "entró al 55: solo el del 90+3");
  assert.equal(c.get("futbol:10")!.recibidos_en_cancha, 1, "el autogol lo recibe su propio equipo");
});

test("autogol, titular, posición, atajadas y penales", () => {
  const c = new Map(cifrasFantasy(partido()).map((x) => [x.externo, x]));
  assert.equal(c.get("futbol:10")!.autogoles, 1);
  assert.equal(c.get("futbol:1")!.posicion, "POR");
  assert.deepEqual([c.get("futbol:1")!.atajadas, c.get("futbol:1")!.penales_atajados], [7, 1]);
  assert.equal(c.get("futbol:11")!.penales_fallados, 1);
  assert.equal(c.get("futbol:4")!.titular, false);
  assert.equal(c.get("futbol:2")!.titular, true);
  assert.equal(c.get("futbol:3")!.rojas, 1);
  assert.equal(c.get("futbol:2")!.lado, "local");
  assert.equal(c.get("futbol:11")!.lado, "visitante");
});

test("la banca que no jugó entra con cero minutos y nada recibido; la tanda de penales no cuenta", () => {
  const c = new Map(cifrasFantasy(partido()).map((x) => [x.externo, x]));
  assert.deepEqual([c.get("futbol:5")!.minutos, c.get("futbol:5")!.recibidos_en_cancha], [0, 0]);
  assert.equal(c.get("futbol:1")!.goles, 0, "el penal de la tanda no es gol");
});

test("sin posición del proveedor no se da de alta", () => {
  const p = partido();
  (p.players as unknown as { players: { statistics: { games: { position: string | null } }[] }[] }[])[0]!.players[0]!.statistics[0]!.games.position = null;
  assert.equal(cifrasFantasy(p).some((x) => x.externo === "futbol:1"), false);
});

test("el nombre corto", () => {
  assert.equal(nombreCorto("Ángel Sepúlveda"), "Á. Sepúlveda");
  assert.equal(nombreCorto("Salomón Rondón"), "S. Rondón");
  assert.equal(nombreCorto("Helinho"), "Helinho");
  assert.equal(nombreCorto("R. Morales"), "R. Morales");
});

test("precios: el mejor de cada posición vale 23, quien no suma vale 5", async () => {
  const { preciosDe } = await import("./fantasy-carga.ts");
  const p = new Map(preciosDe([
    { jugador_id: 1, posicion: "DEL", puntos: 120 }, { jugador_id: 2, posicion: "DEL", puntos: 60 },
    { jugador_id: 3, posicion: "POR", puntos: 80 }, { jugador_id: 4, posicion: "DEF", puntos: 0 },
  ]).map((x) => [x.jugador_id, x.precio]));
  assert.deepEqual([p.get(1), p.get(2), p.get(3), p.get(4)], [23, 14, 23, 5]);
});

test("la posición que más jugó; en empate, la que ya tenía", async () => {
  const { posicionMasJugada } = await import("./fantasy-carga.ts");
  assert.equal(posicionMasJugada(new Map([["MED", 3], ["DEF", 12]]), "MED"), "DEF");
  assert.equal(posicionMasJugada(new Map([["MED", 5], ["DEF", 5]]), "MED"), "MED");
});

test("ligasFantasy: solo las de temporada vigente con precios", () => {
  const r = ligasFantasy([
    { ligas: { clave: "laliga" }, fantasy_precios: [{ temporada_id: 7 }] },
    { ligas: { clave: "liga-mx" }, fantasy_precios: [] },
    { ligas: null, fantasy_precios: [{ temporada_id: 9 }] },
  ]);
  assert.deepEqual([...r], ["laliga"]);
});

test("equipo por edición: el último con que se le vio jugar en ella (066)", async () => {
  const { equiposVistos } = await import("./fantasy-carga.ts");
  const m = equiposVistos([
    { jugador_id: 1, equipo_id: 66, inicia_en: "2026-09-16T19:00:00Z" },
    { jugador_id: 1, equipo_id: 66, inicia_en: "2026-12-09T20:00:00Z" },
    { jugador_id: 2, equipo_id: 70, inicia_en: "2026-12-09T20:00:00Z" },
    { jugador_id: 2, equipo_id: 71, inicia_en: "2026-10-01T20:00:00Z" },
  ]);
  assert.equal(m.get(1), 66);
  assert.equal(m.get(2), 70);
  assert.equal(m.get(3), undefined);
});

test("en vivo, goles y asistencias de la lista de goles si la hoja va atrasada; al final manda la hoja", () => {
  const vivo = partido() as never as { fixture: { status: { short: string } }; events: unknown[] };
  vivo.fixture.status.short = "2H";
  // Gol del 11 al 85 con asistencia del 10, que la hoja todavía no trae (el 11 lleva 2 en la hoja).
  vivo.events.push(ev(85, VISITA, "Goal", "Normal Goal", 11, 10));
  const c = new Map(cifrasFantasy(vivo as never).map((x) => [x.externo, x]));
  assert.equal(c.get("futbol:10")!.asistencias, 1, "la asistencia llega por la lista de goles");
  assert.equal(c.get("futbol:11")!.goles, 3, "la lista dice 3 (20, 85 y 90+3); la hoja aún 2");
  assert.equal(c.get("futbol:10")!.goles, 0, "un autogol no es gol");
  assert.equal(c.get("futbol:4")!.asistencias, 1, "si la hoja va adelante, se queda la hoja");
  const fin = partido() as never as { events: unknown[] };
  fin.events.push(ev(85, VISITA, "Goal", "Normal Goal", 11, 10));
  const f = new Map(cifrasFantasy(fin as never).map((x) => [x.externo, x]));
  assert.deepEqual([f.get("futbol:10")!.asistencias, f.get("futbol:11")!.goles], [0, 2], "terminado: la hoja");
});
