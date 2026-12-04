import assert from "node:assert/strict";
import { test } from "node:test";
import { DESCRIPCION_MAX, LIGAS_PUBLICAS, TITULO_MAX, descripcionDeLiga, estadoDe, ligaDeRuta, marcadorValido, nombreDeJornada, tituloDeLiga } from "./ligas-publicas.ts";

const j = (nombre: string, tipo = "regular") => ({ numero: 1, nombre, tipo });

test("seis rutas, las de la v1, y ninguna repetida", () => {
  assert.equal(LIGAS_PUBLICAS.length, 6);
  assert.equal(new Set(LIGAS_PUBLICAS.map((l) => l.ruta)).size, 6);
  assert.equal(ligaDeRuta("quiniela-nfl")?.clave, "nfl");
  assert.equal(ligaDeRuta("quiniela"), null);
});

test("la jornada se nombra como se lee", () => {
  assert.equal(nombreDeJornada(j("Semana 13")), "Semana 13");
  assert.equal(nombreDeJornada(j("Apertura - Semi-finals", "eliminatoria")), "Semifinales");
  assert.equal(nombreDeJornada(j("Apertura - Algo raro")), "Algo raro");
  assert.equal(nombreDeJornada(null), null);
});

test("el título cabe siempre en 60 y nombra la Liguilla", () => {
  const rondas = [null, j("Semana 13"), j("Jornada 38"), j("Apertura - Quarter-finals", "eliminatoria"), j("Round of 16", "eliminatoria")];
  for (const l of LIGAS_PUBLICAS) for (const r of rondas) assert.ok(tituloDeLiga(l, r).length <= TITULO_MAX, tituloDeLiga(l, r));
  assert.equal(tituloDeLiga(ligaDeRuta("quiniela-nfl")!, j("Semana 13")), "Quiniela NFL Semana 13 gratis · Jaffett23");
  assert.equal(tituloDeLiga(ligaDeRuta("quiniela-liga-mx")!, j("Apertura - Semi-finals", "eliminatoria")), "Quiniela Liguilla Liga MX gratis · Jaffett23");
});

test("la descripción cabe siempre en 160", () => {
  for (const l of LIGAS_PUBLICAS) for (const r of [null, j("Semana 13"), j("Apertura - Quarter-finals", "eliminatoria")])
    for (const n of [0, 4, 18]) assert.ok(descripcionDeLiga(l, r, n).length <= DESCRIPCION_MAX, descripcionDeLiga(l, r, n));
});

test("un marcador escrito: solo dígitos y dentro del tope", () => {
  assert.equal(marcadorValido("2", 20), 2);
  assert.equal(marcadorValido("21", 20), null);
  assert.equal(marcadorValido("-1", 20), null);
  assert.equal(marcadorValido("", 20), null);
  assert.equal(marcadorValido("100", 100), 100);
});

test("el estado: un programado que ya empezó está cerrado, no abierto", () => {
  const ahora = Date.parse("2026-12-04T12:00:00Z");
  assert.equal(estadoDe("programado", "2026-12-04T13:00:00Z", ahora), "abierto");
  assert.equal(estadoDe("programado", "2026-12-04T11:00:00Z", ahora), "cerrado");
  assert.equal(estadoDe("en_curso", "2026-12-04T11:00:00Z", ahora), "vivo");
  assert.equal(estadoDe("final", "2026-12-04T09:00:00Z", ahora), "final");
});
