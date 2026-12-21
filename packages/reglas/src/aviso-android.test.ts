import assert from "node:assert/strict";
import { test } from "node:test";
import { correoDePrueba, franjaAndroidVisible, gmailSugerido, pasoAvisoAndroid, type AvisoAndroidBase } from "./aviso-android.ts";

const PIXEL = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36";
const TABLETA = "Mozilla/5.0 (Linux; Android 15; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const DIA = 86_400_000;
const base = (b: Partial<AvisoAndroidBase> = {}): AvisoAndroidBase => ({ estado: "prueba", correo: null, agregado: false, cambios_restantes: 3, ...b });
const ve = (o: Partial<Parameters<typeof franjaAndroidVisible>[0]> = {}) =>
  franjaAndroidVisible({ web: true, agente: PIXEL, base: base(), cerradaEn: null, terminadaEn: null, ahora: 100 * DIA, ...o });

test("los pasos salen de la base", () => {
  assert.equal(pasoAvisoAndroid(base()), "gmail");
  assert.equal(pasoAvisoAndroid(base({ correo: "a@gmail.com" })), "en_lista");
  assert.equal(pasoAvisoAndroid(base({ correo: "a@gmail.com", agregado: true })), "aceptar");
  assert.equal(pasoAvisoAndroid(base({ estado: "tienda" })), "tienda");
  assert.equal(pasoAvisoAndroid(base({ estado: "apagado", correo: "a@gmail.com" })), null);
});

test("solo en la app web de un teléfono Android", () => {
  assert.equal(ve(), true);
  assert.equal(ve({ web: false }), false);
  assert.equal(ve({ agente: IPHONE }), false);
  assert.equal(ve({ agente: TABLETA }), false);
  assert.equal(ve({ agente: null }), false);
  assert.equal(ve({ base: null }), false);
  assert.equal(ve({ base: base({ estado: "apagado" }) }), false);
});

test("cerrada vuelve a los 7 días", () => {
  assert.equal(ve({ cerradaEn: 100 * DIA - 6 * DIA }), false);
  assert.equal(ve({ cerradaEn: 100 * DIA - 7 * DIA }), true);
});

test("con los pasos hechos no vuelve, salvo que la app ya esté en Play", () => {
  assert.equal(ve({ terminadaEn: 90 * DIA, base: base({ correo: "a@gmail.com", agregado: true }) }), false);
  assert.equal(ve({ terminadaEn: 90 * DIA, base: base({ estado: "tienda" }) }), true);
});

test("en lista sigue saliendo para decir dónde vas", () => assert.equal(ve({ base: base({ correo: "a@gmail.com" }) }), true));

test("el Gmail que se propone es el de la cuenta, solo si es de Gmail", () => {
  assert.equal(gmailSugerido(" Alguien@Gmail.com "), "alguien@gmail.com");
  assert.equal(gmailSugerido("alguien@googlemail.com"), "alguien@googlemail.com");
  assert.equal(gmailSugerido("alguien@privaterelay.appleid.com"), "");
  assert.equal(gmailSugerido(null), "");
});

test("el correo tiene la forma que pide la 080", () => {
  assert.equal(correoDePrueba("a.b+c@gmail.com"), true);
  assert.equal(correoDePrueba(" A@Gmail.COM "), true);
  assert.equal(correoDePrueba("no es correo"), false);
  assert.equal(correoDePrueba("a@b"), false);
  assert.equal(correoDePrueba(`${"a".repeat(250)}@gmail.com`), false);
});
