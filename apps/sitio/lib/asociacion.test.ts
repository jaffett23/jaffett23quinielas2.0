import assert from "node:assert/strict";
import { test } from "node:test";
import { aasa, assetlinks } from "./asociacion.ts";

test("iOS: solo /g/* abre la app, con el Team ID y el identificador", () => {
  assert.deepEqual(aasa(), { applinks: { details: [{ appIDs: ["7Q4P7USD7V.com.jaffett23.app"], components: [{ "/": "/g/*" }] }] } });
});

test("Android: sin huellas no se declara nada; una huella mala se descarta", () => {
  assert.deepEqual(assetlinks([]), []);
  assert.deepEqual(assetlinks(["no es huella"]), []);
});

test("Android: la huella se normaliza a mayúsculas", () => {
  const h = Array.from({ length: 32 }, (_, i) => (i * 7 % 256).toString(16).padStart(2, "0")).join(":");
  const r = assetlinks([h]);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0]!.target.sha256_cert_fingerprints, [h.toUpperCase()]);
  assert.equal(r[0]!.target.package_name, "com.jaffett23.app");
});

import { HUELLAS_ANDROID } from "./asociacion.ts";
test("la huella de firma de apps de Play es válida y sale en el archivo", () => {
  const r = assetlinks();
  assert.equal(r.length, 1);
  assert.deepEqual(r[0]!.target.sha256_cert_fingerprints, [...HUELLAS_ANDROID]);
});
