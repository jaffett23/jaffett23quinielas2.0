import { test } from "node:test";
import assert from "node:assert/strict";
import { componerFecha, contrasenaValida, correoValido, edadEn, esMayorDeEdad, usuarioSugerido, usuarioValido, validarNacimiento } from "./registro.ts";

test("correo: forma mínima, sin espacios", () => {
  assert.equal(correoValido("brau@jaffett23.com"), true);
  assert.equal(correoValido("  brau@jaffett23.com "), true);
  assert.equal(correoValido("brau@jaffett23"), false);
  assert.equal(correoValido("brau jaffett23.com"), false);
  assert.equal(correoValido(""), false);
});

test("contraseña: ocho como mínimo", () => {
  assert.equal(contrasenaValida("1234567"), false);
  assert.equal(contrasenaValida("12345678"), true);
});

test("usuario: la misma forma que exige la base", () => {
  assert.equal(usuarioValido("brau_23"), true);
  assert.equal(usuarioValido("br"), false);
  assert.equal(usuarioValido("brau 23"), false);
  assert.equal(usuarioValido("a".repeat(21)), false);
  assert.equal(usuarioValido("señor"), false);
});

test("usuario sugerido: sale del correo o no sale", () => {
  assert.equal(usuarioSugerido("brau.robles+x@correo.com"), "brauroblesx");
  assert.equal(usuarioSugerido("brau.robles@correo.com"), "braurobles");
  assert.equal(usuarioSugerido("a@correo.com"), "");
  assert.equal(usuarioValido(usuarioSugerido("un.nombre.larguisimo.de.verdad@correo.com")), true);
});

test("fecha: se compone con ceros y rechaza la que no existe", () => {
  assert.equal(componerFecha({ dia: "5", mes: "3", anio: "1990" }), "1990-03-05");
  assert.equal(componerFecha({ dia: "29", mes: "2", anio: "2024" }), "2024-02-29");
  assert.equal(componerFecha({ dia: "29", mes: "2", anio: "2023" }), null);
  assert.equal(componerFecha({ dia: "31", mes: "4", anio: "2000" }), null);
  assert.equal(componerFecha({ dia: "", mes: "4", anio: "2000" }), null);
  assert.equal(componerFecha({ dia: "1", mes: "13", anio: "2000" }), null);
  assert.equal(componerFecha({ dia: "1", mes: "1", anio: "90" }), null);
});

test("edad: el cumpleaños cuenta como cumplido", () => {
  assert.equal(edadEn("2008-11-28", "2026-11-28"), 18);
  assert.equal(edadEn("2008-11-29", "2026-11-28"), 17);
  assert.equal(edadEn("2008-12-01", "2026-11-28"), 17);
  assert.equal(esMayorDeEdad("2008-11-28", "2026-11-28"), true);
  assert.equal(esMayorDeEdad("2008-11-29", "2026-11-28"), false);
  assert.equal(esMayorDeEdad("2030-01-01", "2026-11-28"), false);
});

test("validar nacimiento: la fecha, o por qué no vale", () => {
  const hoy = "2026-11-28";
  assert.deepEqual(validarNacimiento({ dia: "12", mes: "8", anio: "1990" }, hoy), { fecha: "1990-08-12" });
  assert.deepEqual(validarNacimiento({ dia: "31", mes: "2", anio: "1990" }, hoy), { error: "fechaInvalida" });
  assert.deepEqual(validarNacimiento({ dia: "1", mes: "1", anio: "2027" }, hoy), { error: "fechaInvalida" });
  assert.deepEqual(validarNacimiento({ dia: "1", mes: "1", anio: "2012" }, hoy), { error: "menorDeEdad" });
});
