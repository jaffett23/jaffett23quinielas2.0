import assert from "node:assert/strict";
import { test } from "node:test";
import { enTandas, leerRecibos, leerTickets, mensajesExpo, ticketsPorGuardar, type PorEnviar } from "./avisos.ts";

const a: PorEnviar = { ids: [1, 2], tokens: ["T1", "T2"], titulo: "Amigos y grupos", cuerpo: "ana quiere ser tu amiga. Y 1 más.", destino: "/yo?pestana=amigos" };
const b: PorEnviar = { ids: [3], tokens: ["T3"], titulo: "Última llamada", cuerpo: "x", destino: null };

test("un mensaje por teléfono, con el destino en data y el canal de Android", () => {
  const m = mensajesExpo([a, b]);
  assert.equal(m.length, 3);
  assert.deepEqual(m[0]!.mensaje, { to: "T1", title: "Amigos y grupos", body: "ana quiere ser tu amiga. Y 1 más.", data: { destino: "/yo?pestana=amigos" }, sound: "default", channelId: "avisos", priority: "high" });
  assert.deepEqual(m[2]!.ids, [3]);
});

test("tandas de 100", () => {
  assert.deepEqual(enTandas(Array.from({ length: 250 }, (_, i) => i)).map((t) => t.length), [100, 100, 50]);
  assert.deepEqual(enTandas([]), []);
});

test("un aviso que llegó a uno de sus teléfonos no es error; DeviceNotRegistered da de baja", () => {
  const m = mensajesExpo([a, b]);
  const r = leerTickets(m, [{ status: "ok", id: "x" }, { status: "error", details: { error: "DeviceNotRegistered" } }, { status: "error", details: { error: "MessageRateExceeded" } }]);
  assert.deepEqual(r, { bajas: ["T2"], fallas: ["T3"], errores: [3] });
});

test("sin respuesta de Expo, todo es error y ningún teléfono se da de baja", () => {
  const r = leerTickets(mensajesExpo([b]), []);
  assert.deepEqual(r, { bajas: [], fallas: ["T3"], errores: [3] });
});

test("solo se apunta el ticket que Expo aceptó, con su teléfono y sus avisos", () => {
  const m = mensajesExpo([a, b]);
  const g = ticketsPorGuardar(m, [{ status: "ok", id: "k1" }, { status: "error", details: { error: "DeviceNotRegistered" } }, undefined]);
  assert.deepEqual(g, [{ ticket: "k1", token: "T1", ids: [1, 2] }]);
});

test("recibos: el que no viene sigue pendiente, DeviceNotRegistered es baja y lo demás es falla con su motivo", () => {
  const r = leerRecibos(["k1", "k2", "k3", "k4", "k5"], {
    k1: { status: "ok" },
    k2: { status: "error", details: { error: "DeviceNotRegistered" } },
    k3: { status: "error", message: "The FCM server key is invalid", details: { error: "InvalidCredentials" } },
    k5: { status: "error", message: "algo raro" },
  });
  assert.deepEqual(r, { ok: ["k1"], bajas: ["k2"], fallas: [{ ticket: "k3", motivo: "InvalidCredentials" }, { ticket: "k5", motivo: "algo raro" }] });
});
