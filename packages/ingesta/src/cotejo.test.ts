import assert from "node:assert/strict";
import { test } from "node:test";
import { correcciones, leerEventos, meses, mismoEquipo, normaliza, type EventoEspn } from "./cotejo.ts";

test("normaliza quita acentos, signos y relleno", () => {
  assert.equal(normaliza("Club Atlético de Madrid"), "atletico madrid");
  assert.equal(normaliza("Querétaro FC"), "queretaro");
  assert.equal(normaliza("Guadalajara Chivas"), "guadalajara chivas");
});

test("mismoEquipo: iguales o contenidos, nunca por una sílaba", () => {
  assert.ok(mismoEquipo(["Guadalajara Chivas"], ["Guadalajara"]));
  assert.ok(mismoEquipo(["Cruz Azul"], ["Cruz Azul"]));
  assert.ok(mismoEquipo(["Atlético Madrid"], ["Atletico Madrid"]));
  assert.ok(!mismoEquipo(["Real Madrid"], ["Atlético Madrid"]));
  assert.ok(!mismoEquipo(["Toluca"], ["Cruz Azul"]));
  assert.ok(!mismoEquipo(["UNAM"], ["Santos"]));
});

const ev = (fecha: string, local: string, visitante: string, extra: Partial<EventoEspn> = {}): EventoEspn =>
  ({ fecha, horaValida: true, porJugar: true, local: [local], visitante: [visitante], ...extra });

test("la Liguilla del 2 de diciembre: se corrigen las dos vueltas", () => {
  const partidos = [
    { id: 1916, inicia_en: "2026-12-05T21:00:00Z", local: ["Guadalajara Chivas", "Guadalajara"], visitante: ["Monterrey", "Monterrey"] },
    { id: 1917, inicia_en: "2026-12-05T21:00:00Z", local: ["Cruz Azul", "Cruz Azul"], visitante: ["Toluca", "Toluca"] },
    { id: 1914, inicia_en: "2026-12-03T02:00:00Z", local: ["Toluca", "Toluca"], visitante: ["Cruz Azul", "Cruz Azul"] },
  ];
  const eventos = [
    ev("2026-12-06T03:00Z", "Cruz Azul", "Toluca"),
    ev("2026-12-07T02:07Z", "Guadalajara", "Monterrey"),
    ev("2026-12-03T02:00Z", "Toluca", "Cruz Azul"),
  ];
  assert.deepEqual(correcciones(partidos, eventos), [
    { partido: 1916, inicia_en: "2026-12-07T02:07:00.000Z" },
    { partido: 1917, inicia_en: "2026-12-06T03:00:00.000Z" },
  ]);
});

test("no corrige: local y visitante al revés, hora sin confirmar, ya jugado, dos candidatos o diferencia chica", () => {
  const p = [{ id: 1, inicia_en: "2026-12-05T21:00:00Z", local: ["Cruz Azul"], visitante: ["Toluca"] }];
  assert.deepEqual(correcciones(p, [ev("2026-12-06T03:00Z", "Toluca", "Cruz Azul")]), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-06T03:00Z", "Cruz Azul", "Toluca", { horaValida: false })]), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-06T03:00Z", "Cruz Azul", "Toluca", { porJugar: false })]), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-06T03:00Z", "Cruz Azul", "Toluca"), ev("2026-12-08T03:00Z", "Cruz Azul", "Toluca")]), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-05T21:05Z", "Cruz Azul", "Toluca")]), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-20T21:00Z", "Cruz Azul", "Toluca")]), []);
});

test("un pospuesto encuentra su fecha nueva aunque esté a meses de la vieja", () => {
  // El Rayo–Athletic de la Jornada 8: API-Sports lo dejó en octubre; ESPN lo tiene el 9 de diciembre.
  const p = [{ id: 775, inicia_en: "2026-10-10T12:00:00Z", local: ["Rayo Vallecano", "Rayo"], visitante: ["Athletic Club", "Athletic"], estatus: "pospuesto" as const }];
  const diciembre = [
    ev("2026-12-05T15:15Z", "Rayo Vallecano", "Levante", { porJugar: false }),
    ev("2026-12-09T19:00Z", "Rayo Vallecano", "Athletic Club"),
    ev("2026-12-12T15:15Z", "Villarreal", "Rayo Vallecano"),
  ];
  assert.deepEqual(correcciones(p, diciembre), [{ partido: 775, inicia_en: "2026-12-09T19:00:00.000Z" }]);
  // Sin él en ESPN, al revés, sin hora confirmada, ya jugado o con dos por jugar: nada.
  assert.deepEqual(correcciones(p, diciembre.filter((e) => !e.local.includes("Rayo Vallecano") || e.visitante[0] !== "Athletic Club")), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-09T19:00Z", "Athletic Club", "Rayo Vallecano")]), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-09T19:00Z", "Rayo Vallecano", "Athletic Club", { horaValida: false })]), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-09T19:00Z", "Rayo Vallecano", "Athletic Club", { porJugar: false })]), []);
  assert.deepEqual(correcciones(p, [ev("2026-12-09T19:00Z", "Rayo Vallecano", "Athletic Club"), ev("2026-12-16T19:00Z", "Rayo Vallecano", "Athletic Club")]), []);
  // Un programado no se sale de su ventana de 5 días: el mismo evento no lo toca.
  assert.deepEqual(correcciones([{ ...p[0]!, estatus: "programado" as const }], diciembre), []);
});

test("leerEventos toma local y visitante de ESPN", () => {
  const e = leerEventos({ events: [{ date: "2026-12-06T03:00Z", status: { type: { state: "pre" } },
    competitions: [{ timeValid: true, competitors: [{ homeAway: "away", team: { displayName: "Toluca" } }, { homeAway: "home", team: { displayName: "Cruz Azul", shortDisplayName: "Cruz Azul" } }] }] }] });
  assert.deepEqual(e, [{ fecha: "2026-12-06T03:00Z", horaValida: true, porJugar: true, local: ["Cruz Azul", "Cruz Azul"], visitante: ["Toluca"] }]);
});

test("meses: los que cubren 14 días", () => {
  assert.deepEqual(meses(new Date("2026-12-02T12:00:00Z")), ["202612"]);
  assert.deepEqual(meses(new Date("2026-12-25T12:00:00Z")), ["202612", "202701"]);
});
