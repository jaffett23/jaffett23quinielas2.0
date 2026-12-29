import assert from "node:assert/strict";
import { test } from "node:test";
import { codigoALaVista, codigoDeGrupo, enlaceDeGrupo, esquemaDeGrupo, pendienteVigente } from "./enlace-grupo.ts";

test("el código se limpia como lo pega una persona", () => {
  assert.equal(codigoDeGrupo("ab12cd34"), "AB12CD34");
  assert.equal(codigoDeGrupo(" AB12-CD34 "), "AB12CD34");
  assert.equal(codigoDeGrupo("AB12 CD34"), "AB12CD34");
});

test("sin 8 letras o números no hay código", () => {
  assert.equal(codigoDeGrupo("AB12CD3"), null);
  assert.equal(codigoDeGrupo("AB12CD345"), null);
  assert.equal(codigoDeGrupo(""), null);
  assert.equal(codigoDeGrupo(null), null);
  assert.equal(codigoDeGrupo(undefined), null);
  assert.equal(codigoDeGrupo("ÁB12CD34"), null); // la Á no es del alfabeto del código
});

test("el enlace, el esquema y el código a la vista", () => {
  assert.equal(enlaceDeGrupo("ab12cd34"), "https://jaffett23.com/g/AB12CD34");
  assert.equal(enlaceDeGrupo("AB12CD34", "http://localhost:3000"), "http://localhost:3000/g/AB12CD34");
  assert.throws(() => enlaceDeGrupo("corto"));
  assert.equal(esquemaDeGrupo("AB12CD34"), "jaffett23://g/AB12CD34");
  assert.equal(codigoALaVista("AB12CD34"), "AB12 CD34");
});

test("el código pendiente caduca a las 24 horas", () => {
  const en = Date.parse("2026-12-18T12:00:00Z");
  assert.equal(pendienteVigente({ codigo: "AB12CD34", en }, en + 23 * 3_600_000), "AB12CD34");
  assert.equal(pendienteVigente({ codigo: "AB12CD34", en }, en + 25 * 3_600_000), null);
  assert.equal(pendienteVigente({ codigo: "malo", en }, en), null);
  assert.equal(pendienteVigente(null, en), null);
  assert.equal(pendienteVigente({ codigo: "AB12CD34", en: en + 3_600_000 }, en), null); // reloj movido
});

import { siglaDeGrupo } from "./enlace-grupo.ts";
test("la sigla: primera y última palabra, y el mismo tono siempre", () => {
  assert.equal(siglaDeGrupo("Los Compas").letras, "LC");
  assert.equal(siglaDeGrupo("Oficina").letras, "OF");
  assert.equal(siglaDeGrupo("los de la uni").letras, "LU");
  assert.equal(siglaDeGrupo("Los Compas").tono, siglaDeGrupo("Los Compas").tono);
  assert.equal(siglaDeGrupo("Los 🦅").letras, "L🦅"); // el emoji entero, no media pareja
  assert.equal(siglaDeGrupo("👨‍👩‍👧 familia").letras, "👨‍👩‍👧F");
});

import { intentDeGrupo } from "./enlace-grupo.ts";
test("el intent de Android abre la app o cae al respaldo", () => {
  assert.equal(intentDeGrupo("AB12CD34", "https://jaffett23.com/app/g/AB12CD34"),
    "intent://g/AB12CD34#Intent;scheme=jaffett23;package=com.jaffett23.app;S.browser_fallback_url=https%3A%2F%2Fjaffett23.com%2Fapp%2Fg%2FAB12CD34;end");
});
