import assert from "node:assert/strict";
import { test } from "node:test";
import { destinoDeApp } from "./app-destino.ts";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const PIXEL = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36";
const TABLETA = "Mozilla/5.0 (Linux; Android 15; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36";

test("un iPhone va a la App Store", () => assert.deepEqual(destinoDeApp(IPHONE), { tipo: "tienda", tienda: "apple" }));
test("mientras la 2.0.0 no esté en producción de Play, un teléfono Android abre la app web", () => assert.deepEqual(destinoDeApp(PIXEL), { tipo: "web" }));
test("con Play encendido, un teléfono Android va a Google Play", () => assert.deepEqual(destinoDeApp(PIXEL, true), { tipo: "tienda", tienda: "google" }));
test("con Play encendido, una tableta Android sigue en la app web", () => assert.deepEqual(destinoDeApp(TABLETA, true), { tipo: "web" }));
test("una tableta Android abre la app web", () => assert.deepEqual(destinoDeApp(TABLETA), { tipo: "web" }));
test("una computadora abre la app web", () => { assert.deepEqual(destinoDeApp(MAC), { tipo: "web" }); assert.deepEqual(destinoDeApp(WINDOWS), { tipo: "web" }); });
test("sin agente abre la app web: un rastreador no se manda a una tienda", () => { assert.deepEqual(destinoDeApp(null), { tipo: "web" }); assert.deepEqual(destinoDeApp(""), { tipo: "web" }); });
