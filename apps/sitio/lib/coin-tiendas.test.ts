import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import {
  accionAvisoApple, estadoDeRechazo, jwtCuentaServicio, leerAvisoGoogle, revisarApple, revisarGoogle,
  type CompraGoogle, type TransaccionApple,
} from "./coin-tiendas.ts";

const YO = "c57ca07d-8c2b-44a2-9a77-18188ab4cfe4";
const OTRO = "029dd367-a3ee-4f53-aaf0-53770f6e2285";

const apple = (cambios: Partial<TransaccionApple> = {}): TransaccionApple => ({
  transactionId: "2000000812345678", bundleId: "com.jaffett23.app", productId: "coin_10", type: "Consumable",
  quantity: 1, appAccountToken: YO.toUpperCase(), purchaseDate: Date.UTC(2026, 11, 7, 20), environment: "Production",
  storefront: "MEX", currency: "MXN", price: 100000, ...cambios,
});

test("Apple: una compra buena de esta cuenta se acredita con sus datos", () => {
  const r = revisarApple(apple(), YO);
  assert.deepEqual(r, { ok: true, compra: {
    tienda: "apple", transaccion: "2000000812345678", producto: "coin_10", usuario: YO,
    comprada_en: "2026-12-07T20:00:00.000Z", entorno: "produccion", precio_micros: 100_000_000, moneda: "MXN", pais: "MEX",
  } });
});

test("Apple: Sandbox se acredita marcada de pruebas (App Review compra ahí)", () => {
  const r = revisarApple(apple({ environment: "Sandbox" }), YO);
  assert.equal(r.ok && r.compra.entorno, "pruebas");
});

test("Apple: lo que no se acredita", () => {
  const casos: [Partial<TransaccionApple>, string][] = [
    [{ bundleId: "com.otra.app" }, "app_ajena"],
    [{ environment: "Xcode" }, "entorno"],
    [{ productId: "coin_100" }, "producto"],
    [{ type: "Non-Consumable" }, "tipo"],
    [{ quantity: 3 }, "cantidad"],
    [{ revocationDate: Date.now() }, "revocada"],
    [{ appAccountToken: undefined }, "sin_cuenta"],
    [{ appAccountToken: "no-es-un-uuid" }, "sin_cuenta"],
    [{ appAccountToken: OTRO }, "cuenta_ajena"],
  ];
  for (const [cambio, rechazo] of casos) assert.deepEqual(revisarApple(apple(cambio), YO), { ok: false, rechazo }, rechazo);
});

test("Apple: por aviso del servidor la cuenta sale del appAccountToken", () => {
  const r = revisarApple(apple({ appAccountToken: OTRO }), null);
  assert.equal(r.ok && r.compra.usuario, OTRO);
});

test("Apple: qué hace cada aviso", () => {
  assert.equal(accionAvisoApple("ONE_TIME_CHARGE"), "acreditar");
  assert.equal(accionAvisoApple("REFUND"), "reembolsar");
  assert.equal(accionAvisoApple("REVOKE"), "reembolsar");
  for (const t of ["REFUND_REVERSED", "REFUND_DECLINED", "CONSUMPTION_REQUEST", "TEST", "DID_RENEW", undefined]) assert.equal(accionAvisoApple(t), "ignorar");
});

const google = (cambios: Partial<CompraGoogle> = {}): CompraGoogle => ({
  purchaseTimeMillis: String(Date.UTC(2026, 11, 7, 20)), purchaseState: 0, orderId: "GPA.3333-4444-5555-66666",
  quantity: 1, obfuscatedExternalAccountId: YO, regionCode: "MX", ...cambios,
});

test("Google: una compra buena se acredita con el token como transacción", () => {
  const r = revisarGoogle(google(), "coin_20", "tok-123", YO);
  assert.deepEqual(r, { ok: true, compra: {
    tienda: "google", transaccion: "tok-123", producto: "coin_20", usuario: YO, comprada_en: "2026-12-07T20:00:00.000Z",
    entorno: "produccion", precio_micros: null, moneda: null, pais: "MX",
  } });
});

test("Google: la cuenta de prueba se acredita de pruebas; el código promocional, de producción", () => {
  const prueba = revisarGoogle(google({ purchaseType: 0 }), "coin_10", "t", YO);
  const promo = revisarGoogle(google({ purchaseType: 1 }), "coin_10", "t", YO);
  assert.equal(prueba.ok && prueba.compra.entorno, "pruebas");
  assert.equal(promo.ok && promo.compra.entorno, "produccion");
});

test("Google: lo que no se acredita", () => {
  const casos: [Partial<CompraGoogle>, string][] = [
    [{ purchaseState: 2 }, "pendiente"],
    [{ purchaseState: 1 }, "cancelada"],
    [{ quantity: 2 }, "cantidad"],
    [{ purchaseType: 2 }, "tipo"],
    [{ obfuscatedExternalAccountId: undefined }, "sin_cuenta"],
    [{ obfuscatedExternalAccountId: OTRO }, "cuenta_ajena"],
  ];
  for (const [cambio, rechazo] of casos) assert.deepEqual(revisarGoogle(google(cambio), "coin_10", "t", YO), { ok: false, rechazo }, rechazo);
  assert.deepEqual(revisarGoogle(google(), "vida_extra", "t", YO), { ok: false, rechazo: "producto" });
});

const pubsub = (aviso: unknown) => ({ message: { data: Buffer.from(JSON.stringify(aviso)).toString("base64"), messageId: "1" }, subscription: "s" });

test("Google: los avisos de Pub/Sub", () => {
  const base = { version: "1.0", packageName: "com.jaffett23.app", eventTimeMillis: "1" };
  assert.deepEqual(leerAvisoGoogle(pubsub({ ...base, voidedPurchaseNotification: { purchaseToken: "tok", orderId: "GPA.1", productType: 2, refundType: 1 } })),
    { accion: "reembolsar", token: "tok" });
  assert.deepEqual(leerAvisoGoogle(pubsub({ ...base, oneTimeProductNotification: { version: "1.0", notificationType: 1, purchaseToken: "tok", sku: "coin_30" } })),
    { accion: "acreditar", producto: "coin_30", token: "tok" });
  assert.equal(leerAvisoGoogle(pubsub({ ...base, oneTimeProductNotification: { notificationType: 2, purchaseToken: "tok", sku: "coin_30" } })).accion, "ignorar");
  assert.equal(leerAvisoGoogle(pubsub({ ...base, voidedPurchaseNotification: { purchaseToken: "tok", productType: 1 } })).accion, "ignorar");
  assert.equal(leerAvisoGoogle(pubsub({ ...base, packageName: "com.otra.app", voidedPurchaseNotification: { purchaseToken: "tok", productType: 2 } })).accion, "ignorar");
  assert.equal(leerAvisoGoogle(pubsub({ ...base, testNotification: { version: "1.0" } })).accion, "ignorar");
  assert.equal(leerAvisoGoogle({ message: { data: "%%%" } }).accion, "ignorar");
  assert.equal(leerAvisoGoogle(null).accion, "ignorar");
});

test("Google: el JWT de la cuenta de servicio va firmado y con el permiso de Play", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const jwt = jwtCuentaServicio("coin@proyecto.iam.gserviceaccount.com", pem, Date.UTC(2026, 11, 7));
  const [cabeza, cuerpo, firma] = jwt.split(".");
  assert.ok(createVerify("RSA-SHA256").update(`${cabeza}.${cuerpo}`).verify(publicKey, Buffer.from(firma!, "base64url")));
  const claims = JSON.parse(Buffer.from(cuerpo!, "base64url").toString());
  assert.equal(claims.scope, "https://www.googleapis.com/auth/androidpublisher");
  assert.equal(claims.exp - claims.iat, 3600);
});

test("el estado HTTP de cada rechazo", () => {
  assert.equal(estadoDeRechazo("pendiente"), 202);
  assert.equal(estadoDeRechazo("cuenta_ajena"), 403);
  assert.equal(estadoDeRechazo("revocada"), 409);
  assert.equal(estadoDeRechazo("producto"), 422);
});
