import assert from "node:assert/strict";
import { test } from "node:test";
import { avanceDe, nombreCorto, opcionesDeLiga, vistaNoti, widgetsDe, type LigaParaWidget, type TextosWidget } from "./widgets.ts";

const T: TextosWidget = {
  cierraEn: "Cierra en", cierra: "Cierra", faltan: "Te faltan {n} de {m}", tuJornada: "Tu jornada", pts: "pts",
  tu: "Tú", pronos: "Pronos", listo: "Todo lleno", ultimoEnPie: "Último en pie", sinElegir: "Sin elegir", sinLigas: "Sin ligas",
};
const AHORA = Date.parse("2026-12-12T15:00:00Z");
const en = (min: number) => new Date(AHORA + min * 60_000).toISOString();
const liga = (o: Partial<LigaParaWidget> & { clave: string }): LigaParaWidget => ({
  nombre: o.clave, orden: 1, modalidades: ["quiniela"], partidos: 10, llenos: 6, cierra_en: null, aparte_cierra_en: null,
  uep_vidas: null, uep_equipo: null, uep_color1: null, uep_color2: null, uep_cierra_en: null, ...o,
});

test("las ligas van por el cierre más próximo, con lo que falta y el duelo de la jornada", () => {
  const p = widgetsDe([
    liga({ clave: "laliga", nombre: "LaLiga", orden: 3, cierra_en: en(90) }),
    liga({ clave: "premier", nombre: "Premier League", orden: 4, cierra_en: en(134), aparte_cierra_en: en(30), llenos: 10 }),
    liga({ clave: "nfl", nombre: "NFL", orden: 1 }),
  ], [{ clave: "laliga", mios: 11, pronos: 9 }], T, AHORA);
  assert.deepEqual(p.ligas.map((l) => l.clave), ["premier", "laliga", "nfl"]);
  assert.equal(p.ligas[0]!.nombre, "Premier");
  assert.equal(p.ligas[0]!.cierre, AHORA + 30 * 60_000, "el adelantado cierra antes que la jornada");
  assert.equal(p.ligas[0]!.faltan, 0);
  assert.equal(p.ligas[1]!.faltan, 4);
  assert.deepEqual([p.ligas[1]!.mios, p.ligas[1]!.pronos], [11, 9]);
  assert.deepEqual([p.ligas[0]!.mios, p.ligas[0]!.pronos], [0, 0], "sin duelo, ceros");
  assert.equal(p.ligas[2]!.cierre, null);
  assert.equal(p.escrito, AHORA);
});

test("un cierre que ya pasó no cuenta", () => {
  const p = widgetsDe([liga({ clave: "premier", cierra_en: en(-5) })], [], T, AHORA);
  assert.equal(p.ligas[0]!.cierre, null);
});

test("Último en pie: la elección que cierra antes; sin vidas o sin el juego, no hay", () => {
  const uep = { modalidades: ["quiniela", "ultimo_en_pie"], uep_vidas: 4 };
  const p = widgetsDe([
    liga({ clave: "laliga", ...uep, uep_equipo: "BAR", uep_color1: "#A50044", uep_color2: "#004D98", uep_cierra_en: en(300) }),
    liga({ clave: "premier", ...uep, uep_equipo: "NEW", uep_color1: "#111111", uep_color2: "#FFFFFF", uep_cierra_en: en(60) }),
    liga({ clave: "serie-a", ...uep, uep_vidas: 0, uep_cierra_en: en(10) }),
  ], [], T, AHORA);
  assert.deepEqual(p.uep, { liga: "premier", nombre: "Premier", abrev: "NEW", c1: "#111111", c2: "#FFFFFF", vidas: 4, cierre: AHORA + 60 * 60_000 });
  assert.equal(widgetsDe([liga({ clave: "nfl" })], [], T, AHORA).uep, null);
});

test("sin elección todavía, el widget de Último en pie sigue teniendo liga y vidas", () => {
  const p = widgetsDe([liga({ clave: "premier", modalidades: ["ultimo_en_pie"], uep_vidas: 5, uep_cierra_en: en(60) })], [], T, AHORA);
  assert.equal(p.uep?.abrev, null);
  assert.equal(p.uep?.vidas, 5);
});

test("nombres cortos y opciones del ajuste «Liga»", () => {
  assert.equal(nombreCorto("champions", "Champions League"), "Champions");
  assert.equal(nombreCorto("nueva", "Liga Nueva"), "Liga Nueva");
  const p = widgetsDe([liga({ clave: "premier", nombre: "Premier League", cierra_en: en(10) }), liga({ clave: "nfl", nombre: "NFL" })], [], T, AHORA);
  assert.deepEqual(opcionesDeLiga(p), [{ name: "Premier", value: "premier" }, { name: "NFL", value: "nfl" }]);
});

test("la línea de tiempo: futbol sobre 90, medio tiempo a la mitad, NFL por cuartos", () => {
  assert.equal(avanceDe("45'", false), 0.5);
  assert.equal(avanceDe("90+4'", false), 1);
  assert.equal(avanceDe("MT", false), 0.5);
  assert.equal(avanceDe("Q3 15:00", false), 0.5);
  assert.equal(avanceDe("Q4 00:00", false), 1);
  assert.equal(avanceDe("", true), 1);
  assert.equal(avanceDe("", false), 0);
});

test("la notificación de Android: tus puntos en la quiniela, tus vidas en Último en pie", () => {
  const TP = { tu: "Tú", final: "Final", estado: { gana: "Va ganando", empata: "Va empatando", pierde: "Va perdiendo", sigue: "Sigues en pie", cae: "Una vida menos" } };
  const eq = (abrev: string) => ({ abrev, c1: "#E0202B", c2: null, patron: null });
  const comun = { partido_id: 1, liga: "premier", local: eq("ARS"), visitante: eq("CHE"), gl: 1, gv: 0, reloj: { texto: "38'", desde: 1 }, final: false };
  const q = vistaNoti({ ...comun, tipo: "quiniela", tu: [2, 1], puntos: 1, casillas: [false, false, true] }, TP);
  assert.equal(q.linea, "Tú 2–1");
  assert.equal(q.cifra, "+1");
  assert.equal(q.minuto, "38'");
  assert.equal(q.local.c2, "#E0202B", "sin segundo color, el primero");
  const u = vistaNoti({ ...comun, tipo: "uep", lado: "visitante", estado: "pierde", vidas: 4, riesgo: true, final: true }, TP);
  assert.equal(u.linea, "Va perdiendo");
  assert.equal(u.cifra, "♥ 4");
  assert.equal(u.minuto, "Final");
  assert.equal(u.avance, 1);
});
