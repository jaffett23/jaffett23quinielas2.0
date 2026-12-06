import { test } from "node:test";
import assert from "node:assert/strict";
import { armarCarga, equipo, estatusAmericano, estatusFutbol, minutoFutbol, partidoAmericano, partidoFutbol, rondaAmericano, rondaFutbol, torneoPorFecha } from "./mapeo.ts";
import { LIGAS } from "./ligas.ts";

const liga = (c: string) => LIGAS.find((l) => l.clave === c)!;
const AHORA = new Date("2026-12-06T00:00:00Z");

const fixture = (o: { id?: number; ronda?: string; corto?: string; gl?: number | null; gv?: number | null; pl?: number | null; pv?: number | null; fecha?: string; local?: number; visita?: number }) => ({
  fixture: { id: o.id ?? 1, date: o.fecha ?? "2026-07-17T01:00:00+00:00", venue: { name: "Estadio Victoria", city: "Aguascalientes" }, status: { short: o.corto ?? "FT", elapsed: 90, extra: null } },
  league: { round: o.ronda ?? "Apertura - 1" },
  teams: { home: { id: o.local ?? 2288 }, away: { id: o.visita ?? 2312 } },
  goals: { home: o.gl ?? 2, away: o.gv ?? 1 },
  score: { penalty: { home: o.pl ?? null, away: o.pv ?? null } },
});

test("estatus: lo que no conocemos es programado, nunca final", () => {
  assert.equal(estatusFutbol("FT"), "final");
  assert.equal(estatusFutbol("PEN"), "final");
  assert.equal(estatusFutbol("AET"), "final");
  assert.equal(estatusFutbol("ABD"), "cancelado");
  assert.equal(estatusFutbol("PST"), "pospuesto");
  assert.equal(estatusFutbol("2H"), "en_curso");
  assert.equal(estatusFutbol("XYZ"), "programado");
  assert.equal(estatusAmericano("AOT"), "final");
  assert.equal(estatusAmericano("Q3"), "en_curso");
});

test("estatus: interrumpido o suspendido es en curso unas horas, después pospuesto", () => {
  const inicio = "2026-10-10T12:00:00+00:00";
  assert.equal(estatusFutbol("INT"), "en_curso");
  assert.equal(estatusFutbol("INT", inicio, new Date("2026-10-10T13:10:00Z")), "en_curso");
  assert.equal(estatusFutbol("SUSP", inicio, new Date("2026-10-10T15:59:00Z")), "en_curso");
  assert.equal(estatusFutbol("SUSP", inicio, new Date("2026-10-10T16:01:00Z")), "pospuesto");
  assert.equal(estatusFutbol("INT", inicio, new Date("2026-12-06T00:00:00Z")), "pospuesto");
  // Lo demás no depende del reloj: un 2H de hace dos meses sigue siendo lo que diga el proveedor.
  assert.equal(estatusFutbol("2H", inicio, new Date("2026-12-06T00:00:00Z")), "en_curso");
  assert.equal(estatusFutbol("NS", inicio, new Date("2026-12-06T00:00:00Z")), "programado");
});

test("el Rayo–Athletic de la Jornada 8: INT de octubre llega pospuesto y sin marcador", () => {
  const r = rondaFutbol(liga("laliga"), "Regular Season - 8")!;
  const base = fixture({ id: 1570410, ronda: "Regular Season - 8", corto: "INT", gl: 0, gv: 0, fecha: "2026-10-10T12:00:00+00:00", local: 728, visita: 531 });
  // Así lo manda API-Sports: «Match Interrupted», sin minuto, con la fecha de octubre.
  const f = { ...base, fixture: { ...base.fixture, status: { short: "INT", elapsed: null, extra: null } } };
  const p = partidoFutbol(f, r, AHORA);
  assert.equal(p.estatus, "pospuesto");
  assert.equal(p.goles_local, null);
  assert.equal(p.goles_visitante, null);
  assert.equal(p.minuto, null);
  // El mismo partido, recién interrumpido, sí está en curso y con su marcador.
  const vivo = partidoFutbol(f, r, new Date("2026-10-10T12:30:00Z"));
  assert.equal(vivo.estatus, "en_curso");
  assert.equal(vivo.goles_local, 0);
});

test("Liga MX: el torneo es la temporada", () => {
  const r = rondaFutbol(liga("liga-mx"), "Apertura - 7")!;
  assert.equal(r.temporada, "apertura-2026");
  assert.equal(r.nombre, "Jornada 7");
  const c = rondaFutbol(liga("liga-mx"), "Clausura - 1")!;
  assert.equal(c.temporada, "clausura-2027");
  assert.equal(c.nombreTemporada, "Clausura 2027");
});

test("Liga MX: la Liguilla va al torneo que se acaba de jugar", () => {
  const r = rondaFutbol(liga("liga-mx"), "Quarter-finals", "Apertura")!;
  assert.equal(r.temporada, "apertura-2026");
  assert.equal(r.tipo, "eliminatoria");
  assert.equal(r.nombre, "Cuartos de final");
  assert.equal(torneoPorFecha([{ torneo: "Apertura", fecha: "2026-07-10" }, { torneo: "Clausura", fecha: "2027-01-08" }], "2026-11-29"), "Apertura");
});

test("Europa: una temporada 2026-27 y las previas de la Champions no se juegan", () => {
  const r = rondaFutbol(liga("premier"), "Regular Season - 13")!;
  assert.equal(r.temporada, "2026");
  assert.equal(r.nombreTemporada, "2026-27");
  assert.equal(r.nombre, "Jornada 13");
  assert.equal(rondaFutbol(liga("champions"), "1st Qualifying Round"), null);
  assert.equal(rondaFutbol(liga("champions"), "Play-offs"), null);
  assert.equal(rondaFutbol(liga("champions"), "League Stage - 5")!.nombre, "Jornada 5");
  assert.equal(rondaFutbol(liga("champions"), "Round of 16")!.nombre, "Octavos de final");
});

test("NFL: pretemporada no cuenta, el Pro Bowl no existe", () => {
  const hof = rondaAmericano(liga("nfl"), "Pre Season", "Hall of Fame Weekend")!;
  assert.equal(hof.cuentaParaTabla, false);
  assert.equal(hof.tipo, "pretemporada");
  assert.equal(rondaAmericano(liga("nfl"), "Regular Season", "Week 12")!.nombre, "Semana 12");
  assert.equal(rondaAmericano(liga("nfl"), "Post Season", "Wild Card")!.nombre, "Comodines");
  assert.equal(rondaAmericano(liga("nfl"), "Post Season", "Pro Bowl"), null);
});

test("partido de futbol: penales y marcador", () => {
  const r = rondaFutbol(liga("liga-mx"), "Quarter-finals", "Apertura")!;
  const p = partidoFutbol(fixture({ corto: "PEN", gl: 1, gv: 1, pl: 4, pv: 5 }), r, AHORA);
  assert.equal(p.estatus, "final");
  assert.equal(p.penales, "visitante");
  assert.equal(p.goles_local, 1);
  const n = partidoFutbol(fixture({ corto: "NS", gl: null, gv: null }), r, AHORA);
  assert.equal(n.goles_local, null);
  assert.equal(n.penales, null);
  assert.equal(n.id, "futbol:1");
});

test("minuto del futbol", () => {
  assert.equal(minutoFutbol("2H", 67), "67'");
  assert.equal(minutoFutbol("1H", 45, 3), "45+3'");
  assert.equal(minutoFutbol("HT", 45), "MT");
  assert.equal(minutoFutbol("FT", 90), null);
});

test("partido de la NFL: sin equipo no hay partido; reloj solo en curso", () => {
  const r = rondaAmericano(liga("nfl"), "Regular Season", "Week 12")!;
  const base = { game: { id: 9, stage: "Regular Season", week: "Week 12", date: { timestamp: 1786060800 }, venue: { name: "X", city: "Y" }, status: { short: "Q3", timer: "08:12" } }, teams: { home: { id: 11 }, away: { id: 19 } }, scores: { home: { total: 14 }, away: { total: 10 } } };
  const p = partidoAmericano(base, r)!;
  assert.equal(p.minuto, "Q3 08:12");
  assert.equal(p.inicia_en, "2026-08-07T00:00:00.000Z");
  assert.equal(partidoAmericano({ ...base, teams: { home: { id: 0 }, away: { id: 19 } } }, r), null);
});

test("equipo: la identidad manda sobre el nombre del proveedor", () => {
  const e = equipo("liga-mx", 2278, "Guadalajara Chivas", "GUA");
  assert.ok(e.c1, "Chivas tiene color");
  const x = equipo("liga-mx", 999999, "Desconocido FC", null);
  assert.equal(x.abrev, "DES");
  assert.equal(x.c1, null);
});

test("armarCarga: numera por fecha y elige la temporada vigente", () => {
  const l = liga("liga-mx");
  const mk = (ronda: string, fecha: string, corto: string, id: number, torneo?: string) => {
    const r = rondaFutbol(l, ronda, torneo)!;
    return { ronda: r, partido: partidoFutbol(fixture({ id, ronda, fecha, corto }), r, AHORA) };
  };
  const filas = [
    mk("Apertura - 2", "2026-07-24T01:00:00+00:00", "FT", 2),
    mk("Apertura - 1", "2026-07-17T01:00:00+00:00", "FT", 1),
    mk("Quarter-finals", "2026-11-27T01:00:00+00:00", "NS", 3, "Apertura"),
    mk("Clausura - 1", "2027-01-09T01:00:00+00:00", "NS", 4),
  ];
  const c = armarCarga(l, filas, [equipo("liga-mx", 2288, "Necaxa"), equipo("liga-mx", 2312, "Atlante"), equipo("liga-mx", 1, "Sobra")], new Date("2026-11-26T00:00:00Z"));
  const ap = c.jornadas.filter((j) => j.temporada === "apertura-2026");
  assert.deepEqual(ap.map((j) => [j.numero, j.nombre]), [[1, "Jornada 1"], [2, "Jornada 2"], [3, "Cuartos de final"]]);
  assert.equal(c.temporadas.find((t) => t.vigente)!.clave, "apertura-2026");
  assert.equal(c.equipos.length, 2, "solo los equipos que juegan");
});

test("armarCarga: un partido adelantado no cuela su jornada entre las demás", () => {
  const l = liga("laliga");
  const mk = (ronda: string, fecha: string, id: number) => { const r = rondaFutbol(l, ronda)!; return { ronda: r, partido: partidoFutbol(fixture({ id, ronda, fecha, corto: "NS" }), r, AHORA) }; };
  const c = armarCarga(l, [
    mk("Regular Season - 14", "2026-11-28T20:00:00+00:00", 1),
    mk("Regular Season - 23", "2026-12-02T20:00:00+00:00", 2),
    mk("Regular Season - 15", "2026-12-05T20:00:00+00:00", 3),
    mk("Regular Season - 9", "2026-10-05T20:00:00+00:00", 4),
  ], [equipo("laliga", 2288, "A"), equipo("laliga", 2312, "B")], new Date("2026-11-28T00:00:00Z"));
  assert.deepEqual(c.jornadas.map((j) => j.nombre), ["Jornada 9", "Jornada 14", "Jornada 15", "Jornada 23"]);
});

test("una fase con el torneo delante se nombra sin él y conserva su clave", () => {
  const r = rondaFutbol(liga("liga-mx"), "Apertura - Semi-finals")!;
  assert.equal(r.nombre, "Semifinales");
  assert.equal(r.clave, "Apertura - Semi-finals");
  assert.equal(r.tipo, "eliminatoria");
  assert.equal(rondaFutbol(liga("liga-mx"), "Clausura - Final")!.nombre, "Final");
  assert.equal(rondaFutbol(liga("liga-mx"), "Apertura - 7")!.nombre, "Jornada 7");
});
