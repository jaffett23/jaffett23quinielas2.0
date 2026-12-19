import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fuerzaNfl, probabilidadLocal } from "./fuerza.ts";
import { sembrarNfl, type EquipoNfl } from "./postemporada-nfl.ts";
import { azar } from "./simulacion-nfl.ts";
import {
  CRUCES, EMPATE, codificarEscenario, decidir, escenarioVacio, favoritoCruce, indicesDeSemana, leerEscenario, marcaTexto,
  numeroSemana, origenesLlave, porcentajeTexto, resolverSimulador, semanaActual, tocar, tocarCruce, type DatosSimulador, type PendienteSimulador,
} from "./simulador-nfl.ts";

// La temporada 2025 real cortada como estaba la 2026 el 14 de diciembre: 207 jugados y 65 pendientes.
const F = JSON.parse(readFileSync(new URL("./datos-prueba/nfl-2023-2025.json", import.meta.url), "utf8"));
const EQ: EquipoNfl[] = Object.entries(F.divisiones as Record<string, string>).map(([id, division]) => ({ id, division, conferencia: division.slice(0, 3) as "AFC" | "NFC" }));
const reg: [string, string, number, number][] = F.temporadas["2025"].reg;
const jugados = reg.slice(0, 207);
const elo = fuerzaNfl(jugados.map(([local, visita, puntosLocal, puntosVisita]) => ({ local, visita, puntosLocal, puntosVisita })));
const pendientes: PendienteSimulador[] = reg.slice(207).map(([local, visita], i) => ({
  partido: 548 + i, local, visita, inicia_en: "2026-12-20T18:00:00Z", jornada: 19 + Math.floor(i / 16), nombre: `Semana ${15 + Math.floor(i / 16)}`,
  prob: Math.round(probabilidadLocal(elo.get(local)!, elo.get(visita)!) * 1000) / 1000,
}));
const datos: Pick<DatosSimulador, "jugados" | "pendientes" | "fuerza"> = { jugados, pendientes, fuerza: Object.fromEntries(elo) };
const p0 = pendientes[0]!;

test("decidir: lo tuyo, luego tu quiniela, luego Fuerza 23", () => {
  const fav = p0.prob >= 0.5 ? p0.local : p0.visita, otro = fav === p0.local ? p0.visita : p0.local;
  assert.deepEqual(decidir(p0, escenarioVacio()), { ganador: fav, fuente: "fuerza" });
  const q = fav === p0.local ? ([10, 24] as const) : ([24, 10] as const);
  assert.deepEqual(decidir(p0, escenarioVacio(), { [p0.partido]: q }), { ganador: otro, fuente: "quiniela" });
  assert.deepEqual(decidir(p0, escenarioVacio(), { [p0.partido]: [17, 17] }), { ganador: null, fuente: "quiniela" });
  const esc = tocar(escenarioVacio(), p0.partido, fav);
  assert.deepEqual(decidir(p0, esc, { [p0.partido]: q }), { ganador: fav, fuente: "tu" });
  assert.deepEqual(decidir(p0, tocar(esc, p0.partido, EMPATE)), { ganador: null, fuente: "tu" });
  // Un id que no es de ese partido no cuenta.
  assert.equal(decidir(p0, { partidos: { [p0.partido]: "XYZ" }, llave: {} }).fuente, "fuerza");
});

test("tocar dos veces el mismo equipo lo regresa a lo automático", () => {
  const a = tocar(escenarioVacio(), 5, "KC");
  assert.equal(a.partidos[5], "KC");
  assert.equal(tocar(a, 5, "KC").partidos[5], undefined);
  assert.equal(tocar(a, 5, "DEN").partidos[5], "DEN");
  const b = tocarCruce(escenarioVacio(), "sb", "visita");
  assert.equal(tocarCruce(b, "sb", "visita").llave.sb, undefined);
});

test("sin tocar nada, el escenario es el de los favoritos; la llave sale completa", () => {
  const r = resolverSimulador(EQ, datos, escenarioVacio());
  assert.equal(Object.keys(r.decisiones).length, 65);
  for (const c of ["AFC", "NFC"] as const) {
    assert.equal(r.siembra[c].sembrados.length, 7);
    assert.equal(r.siembra[c].sembrados.length + r.siembra[c].fuera.length, 16);
  }
  assert.equal(r.llave.cruces.length, 13);
  assert.deepEqual(r.llave.cruces.map((c) => c.clave).sort(), [...CRUCES].sort());
  // Cada cruce lo gana el favorito de Fuerza 23.
  for (const c of r.llave.cruces) assert.equal(c.ganador, favoritoCruce(c, (id) => elo.get(id)!));
});

test("lo que eliges mueve la siembra: el mismo resultado que sembrar a mano", () => {
  let esc = escenarioVacio();
  // La visita gana todo lo que queda.
  for (const p of pendientes) esc = tocar(esc, p.partido, p.visita);
  const r = resolverSimulador(EQ, datos, esc);
  const aMano = sembrarNfl(EQ, [
    ...jugados.map(([l, v, a, b]) => ({ local: l, visita: v, puntosLocal: a, puntosVisita: b, ganador: a > b ? l : b > a ? v : null })),
    ...pendientes.map((p) => ({ local: p.local, visita: p.visita, ganador: p.visita })),
  ]);
  assert.deepEqual(r.siembra.AFC.sembrados, aMano.AFC.sembrados);
  assert.deepEqual(r.siembra.NFC.sembrados, aMano.NFC.sembrados);
  // Y un cruce elegido manda sobre el favorito.
  const sb = r.llave.cruces.find((c) => c.clave === "sb")!;
  const contrario = sb.ganador === sb.local ? "visita" : "local";
  const r2 = resolverSimulador(EQ, datos, tocarCruce(esc, "sb", contrario));
  assert.equal(r2.llave.campeon, contrario === "local" ? sb.local : sb.visita);
});

test("el Super Bowl no da ventaja de local; los demás cruces sí", () => {
  const e = (id: string) => (id === "A" ? 1520 : 1500);
  assert.equal(favoritoCruce({ ronda: "super_bowl", local: "B", visita: "A" }, e), "A");
  assert.equal(favoritoCruce({ ronda: "divisional", local: "B", visita: "A" }, e), "B");
});

test("el enlace: ida y vuelta da exactamente el mismo escenario", () => {
  const rnd = azar("enlace");
  for (let vuelta = 0; vuelta < 25; vuelta++) {
    let esc = escenarioVacio();
    for (const p of pendientes) {
      const x = rnd();
      if (x < 0.3) esc = tocar(esc, p.partido, p.local); else if (x < 0.6) esc = tocar(esc, p.partido, p.visita); else if (x < 0.63) esc = tocar(esc, p.partido, EMPATE);
    }
    for (const c of CRUCES) if (rnd() < 0.4) esc = tocarCruce(esc, c, rnd() < 0.5 ? "local" : "visita");
    const quiniela = { [pendientes[3]!.partido]: [21, 21] as const, [pendientes[9]!.partido]: [3, 30] as const };
    const a = resolverSimulador(EQ, datos, esc, quiniela);
    const texto = codificarEscenario(pendientes, a);
    assert.match(texto, /^[0-9a-z]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{5}$/);
    assert.ok(texto.length < 40, texto);
    const b = resolverSimulador(EQ, datos, leerEscenario(texto, pendientes));
    assert.deepEqual(b.siembra.AFC.sembrados, a.siembra.AFC.sembrados);
    assert.deepEqual(b.siembra.NFC.sembrados, a.siembra.NFC.sembrados);
    assert.deepEqual(b.llave, a.llave);
    for (const p of pendientes) assert.equal(b.decisiones[p.partido]!.ganador, a.decisiones[p.partido]!.ganador);
  }
});

test("un enlace viejo: lo que ya se jugó lo decide la realidad", () => {
  const a = resolverSimulador(EQ, datos, tocar(escenarioVacio(), p0.partido, EMPATE));
  const texto = codificarEscenario(pendientes, a);
  // Una semana después, el primer pendiente ya se jugó: no está en la lista de hoy.
  const hoy = pendientes.slice(1);
  const esc = leerEscenario(texto, hoy);
  assert.equal(esc.partidos[p0.partido], undefined);
  assert.equal(Object.keys(esc.partidos).length, 64);
});

test("un enlace roto o enorme no truena: da un escenario vacío", () => {
  for (const malo of [null, "", "zz", "...", "1.%%%.AAAAA", "x".repeat(500), "-1.AAAA.AAAAA"]) {
    const esc = leerEscenario(malo, pendientes);
    assert.ok(Object.keys(esc.partidos).length === 0 || malo === "-1.AAAA.AAAAA");
  }
  // Fuera de rango tampoco inventa partidos.
  assert.deepEqual(leerEscenario("zzzz.AAAA.AAAAA", pendientes).partidos, {});
});

test("las semanas: la actual es la primera con pendientes", () => {
  assert.equal(numeroSemana("Semana 16"), 16);
  assert.equal(numeroSemana("Wild Card"), 0);
  assert.equal(semanaActual(pendientes), 15);
  assert.equal(semanaActual([]), null);
  assert.deepEqual(indicesDeSemana(pendientes, 15), [...Array(16).keys()]);
});

test("textos: marca y porcentaje", () => {
  assert.equal(marcaTexto({ g: 10, p: 4, e: 0 }), "10-4");
  assert.equal(marcaTexto({ g: 9, p: 4, e: 1 }), "9-4-1");
  assert.equal(porcentajeTexto(0.999), ">99 %");
  assert.equal(porcentajeTexto(0.001), "<1 %");
  assert.equal(porcentajeTexto(0.444), "44 %");
});

test("origenesLlave: cada equipo llega del cruce que ganó; el 1 viene de su descanso", () => {
  let esc = escenarioVacio();
  // Que el 7 de la AFC dé la sorpresa: la re-siembra lo manda contra el 1.
  esc = tocarCruce(esc, "AFC-c1", "visita");
  const r = resolverSimulador(EQ, datos, esc);
  const o = origenesLlave(r.llave);
  const c = Object.fromEntries(r.llave.cruces.map((x) => [x.clave, x]));
  assert.equal(o["AFC-c1"], undefined);
  const siete = r.siembra.AFC.sembrados[6]!, uno = r.siembra.AFC.sembrados[0]!;
  assert.equal(c["AFC-d1"]!.local, uno);
  assert.equal(o["AFC-d1"]![uno], "AFC-bye");
  assert.equal(o["AFC-d1"]![siete], "AFC-c1");
  for (const k of ["AFC-d2", "NFC-d1", "NFC-d2"]) for (const id of [c[k]!.local, c[k]!.visita]) assert.match(o[k]![id]!, /-(c\d|bye)$/);
  assert.deepEqual(Object.values(o.sb!).sort(), ["AFC-f", "NFC-f"]);
  assert.equal(o["NFC-f"]![c["NFC-d1"]!.ganador], "NFC-d1");
});
