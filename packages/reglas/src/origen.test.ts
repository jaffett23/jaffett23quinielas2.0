import assert from "node:assert/strict";
import { test } from "node:test";
import { diaDeMexico, esRastreador, fichaConCampana, leerCookieOrigen, origenDe, origenVigente, redDe, detalleDeVisita, viaDeAlta, visitaConOrigen } from "./origen.ts";

const PIXEL = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36";
const TIKTOK_APP = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 trill_370504 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/37.5.4 ByteLocale/es BytedanceWebview/d8a21c6";
const INSTAGRAM_APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.30.109 (iPhone15,3; iOS 18_5; es_MX)";
const FACEBOOK_APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.40.108;FBBV/1;FBDV/iPhone15,3;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBLC/es_LA]";

test("el origen se limpia y respeta la forma de la 080", () => {
  assert.equal(origenDe(" TT "), "tt");
  assert.equal(origenDe("igh-personal"), "igh-personal");
  assert.equal(origenDe("pauta-ligamx-1"), "pauta-ligamx-1");
  assert.equal(origenDe("-tt"), null);
  assert.equal(origenDe("tik tok"), null);
  assert.equal(origenDe("a".repeat(33)), null);
  assert.equal(origenDe("a".repeat(32)), "a".repeat(32));
  assert.equal(origenDe(""), null);
  assert.equal(origenDe(null), null);
});

test("los rastreadores de tarjetas no cuentan; los navegadores dentro de las redes sí", () => {
  for (const r of ["facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "WhatsApp/2.24.10.75 A", "Twitterbot/1.0", "TelegramBot (like TwitterBot)", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)", "curl/8.5.0", "", null])
    assert.equal(esRastreador(r), true, String(r));
  for (const p of [PIXEL, TIKTOK_APP, INSTAGRAM_APP, FACEBOOK_APP]) assert.equal(esRastreador(p), false, p);
});

test("una visita por origen y por día; el último enlace gana", () => {
  const hoy = "2026-12-23";
  assert.deepEqual(visitaConOrigen("tt", null, hoy, TIKTOK_APP), { cuenta: true, cookie: "tt.2026-12-23", origen: "tt" });
  assert.deepEqual(visitaConOrigen("tt", "tt.2026-12-23", hoy, TIKTOK_APP), { cuenta: false, cookie: "tt.2026-12-23", origen: "tt" });
  assert.deepEqual(visitaConOrigen("tt", "tt.2026-12-22", hoy, TIKTOK_APP), { cuenta: true, cookie: "tt.2026-12-23", origen: "tt" });
  assert.deepEqual(visitaConOrigen("ig", "tt.2026-12-23", hoy, INSTAGRAM_APP), { cuenta: true, cookie: "ig.2026-12-23", origen: "ig" });
  assert.deepEqual(visitaConOrigen("tt", null, hoy, "WhatsApp/2.24"), { cuenta: false, cookie: null, origen: null });
  assert.deepEqual(visitaConOrigen("TikTok!", "ig.2026-12-20", hoy, PIXEL), { cuenta: false, cookie: null, origen: null });
});

test("la cookie mal formada no se toma en cuenta", () => {
  assert.equal(leerCookieOrigen("tt"), null);
  assert.equal(leerCookieOrigen("tt.ayer"), null);
  assert.deepEqual(leerCookieOrigen("fb-personal.2026-12-21"), { origen: "fb-personal", dia: "2026-12-21" });
  assert.equal(origenVigente(null, "fb.2026-12-01"), "fb");
  assert.equal(origenVigente("ig", "fb.2026-12-01"), "ig");
  assert.equal(origenVigente(null, "basura"), null);
});

test("la ficha de la App Store lleva la campaña solo con número de proveedor", () => {
  const apple = "https://apps.apple.com/mx/app/jaffett23-quinielas/id6808300755";
  assert.equal(fichaConCampana("apple", apple, "tt", "123456"), `${apple}?pt=123456&ct=tt&mt=8`);
  assert.equal(fichaConCampana("apple", apple, "tt", undefined), apple);
  assert.equal(fichaConCampana("apple", apple, "tt", "abc"), apple);
  assert.equal(fichaConCampana("apple", apple, null, "123456"), apple);
  const play = "https://play.google.com/store/apps/details?id=com.jaffett23.app";
  const conCampana = new URL(fichaConCampana("google", play, "fb"));
  assert.equal(conCampana.searchParams.get("id"), "com.jaffett23.app");
  assert.equal(conCampana.searchParams.get("referrer"), "utm_source=fb&utm_medium=social");
});

test("el día es el de México, no el de UTC", () => {
  assert.equal(diaDeMexico(new Date("2026-12-22T05:30:00Z")), "2026-12-21");
  assert.equal(diaDeMexico(new Date("2026-12-22T06:30:00Z")), "2026-12-22");
});

test("la vía del alta sale de la plataforma", () => {
  assert.equal(viaDeAlta("ios"), "app_ios");
  assert.equal(viaDeAlta("android"), "app_android");
  assert.equal(viaDeAlta("web"), "web");
  assert.equal(viaDeAlta("web", true), "web_android");
  assert.equal(viaDeAlta("android", true), "app_android");
});

test("un teléfono Android que abre la web se cuenta aparte; quien va a una tienda, no (091)", () => {
  assert.equal(detalleDeVisita("app_web", true), "web_android");
  assert.equal(detalleDeVisita("pagina", true), "pagina_android");
  assert.equal(detalleDeVisita("tienda_google", true), "tienda_google");
  assert.equal(detalleDeVisita("app_web", false), "app_web");
});

test("los enlaces de una misma red van juntos (100)", () => {
  assert.deepEqual(["ig", "igh", "igh-personal", "fb", "fbg", "fb-personal", "wac", "tt", "pauta-ligamx-1"].map(redDe), ["ig", "ig", "ig", "fb", "fb", "fb", "wa", "tt", "pauta"]);
  assert.deepEqual(["directo", "inv", "version-anterior", "igual", "tester"].map(redDe), ["directo", "inv", "version-anterior", "igual", "tester"]);
});
