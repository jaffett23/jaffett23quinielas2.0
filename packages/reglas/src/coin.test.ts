import { test } from "node:test";
import assert from "node:assert/strict";
import { acreditar, alcanzaOCompra, ensenaCoin, faltaCoin, finDeCompra, ganaLogroCorazon, leerValidacion, paqueteQueAlcanza, PAQUETES, perdonAlComprar, pierdeAlBorrar, planReembolso, precioCorazon, razonCorazon, vidasDe } from "./coin.ts";

const promo = { precio: 5, hasta: "2027-01-17T16:00:00Z" };

test("el corazón cuesta 5 con la promoción y 10 cuando termina", () => {
  assert.deepEqual(precioCorazon(10, promo, new Date("2026-12-20T00:00:00Z")), { precio: 5, normal: 10, enPromo: true });
  assert.deepEqual(precioCorazon(10, promo, new Date("2027-01-17T16:00:00Z")), { precio: 10, normal: 10, enPromo: false });
  assert.deepEqual(precioCorazon(10, null, new Date()), { precio: 10, normal: 10, enPromo: false });
});

test("una promoción que no baja el precio no cuenta", () => {
  assert.equal(precioCorazon(10, { precio: 12, hasta: null }, new Date()).enPromo, false);
});

const base = { activo: true, tieneEstado: true, compradasTemporada: 0, partidoEnJuego: false };

test("se compra con cero vidas: las vidas no son una razón para no vender", () => {
  assert.equal(razonCorazon(base), null);
});

test("el orden de las razones: apagado, sin jugar, tope y partido en juego", () => {
  assert.equal(razonCorazon({ ...base, activo: false, compradasTemporada: 2, partidoEnJuego: true }), "apagado");
  assert.equal(razonCorazon({ ...base, tieneEstado: false, partidoEnJuego: true }), "sin_estado");
  assert.equal(razonCorazon({ ...base, compradasTemporada: 2, partidoEnJuego: true }), "tope");
  assert.equal(razonCorazon({ ...base, compradasTemporada: 1, partidoEnJuego: true }), "en_juego");
  assert.equal(razonCorazon({ ...base, compradasTemporada: 1 }), null);
});

test("el tope es por temporada: dos en total aunque haya dos ediciones", () => {
  assert.equal(razonCorazon({ ...base, compradasTemporada: 2 }), "tope");
});

test("lo que falta y el paquete marcado", () => {
  assert.equal(faltaCoin(40, 100), 60);
  assert.equal(faltaCoin(140, 100), 0);
  assert.equal(paqueteQueAlcanza(0), null);
  assert.equal(paqueteQueAlcanza(5)?.clave, "coin_10");
  assert.equal(paqueteQueAlcanza(10)?.clave, "coin_10");
  assert.equal(paqueteQueAlcanza(11)?.clave, "coin_20");
  assert.equal(paqueteQueAlcanza(25)?.clave, "coin_30");
  assert.equal(paqueteQueAlcanza(99)?.clave, "coin_30");
  assert.deepEqual(PAQUETES.map((p) => p.coin), [10, 20, 30]);
});

test("volver desde fuera: el corazón deja exactamente una vida aunque hayan pasado jornadas sin elegir", () => {
  // Cayó en la J10 con 5 vidas y luego pasaron tres jornadas cerradas sin elegir: 8 perdidas.
  const antes = { vidasIniciales: 5, compradas: 0, perdidas: 8, perdon: 0 };
  assert.equal(vidasDe(antes), 0);
  const perdon = perdonAlComprar(antes);
  assert.equal(perdon, 3);
  assert.equal(vidasDe({ ...antes, compradas: 1, perdon }), 1);
});

test("con vidas, comprar no perdona nada", () => {
  const v = { vidasIniciales: 5, compradas: 0, perdidas: 3, perdon: 0 };
  assert.equal(perdonAlComprar(v), 0);
  assert.equal(vidasDe({ ...v, compradas: 1 }), 3);
});

test("justo en cero (sin jornadas de más) tampoco hay nada que perdonar", () => {
  const v = { vidasIniciales: 5, compradas: 1, perdidas: 6, perdon: 0 };
  assert.equal(perdonAlComprar(v), 0);
  assert.equal(vidasDe({ ...v, compradas: 2 }), 1);
});

test("el logro no cuenta si sin los comprados habrías caído", () => {
  assert.equal(ganaLogroCorazon(2, 0, 0), true);
  assert.equal(ganaLogroCorazon(2, 1, 0), true);
  assert.equal(ganaLogroCorazon(1, 1, 0), false);
  assert.equal(ganaLogroCorazon(1, 1, 3), false);
});

test("reembolso con saldo suficiente: solo se descuenta", () => {
  assert.deepEqual(planReembolso(30, 10, [{ id: 1, coin: 5, creado: "2026-12-08" }]), { retirar: [], debito: 10, deuda: 0, saldoFinal: 20 });
});

test("reembolso de Coin ya gastada: se retira lo comprado, del más nuevo al más viejo", () => {
  const gastos = [
    { id: 7, coin: 5, creado: "2026-12-08T10:00:00Z" },
    { id: 9, coin: 5, creado: "2026-12-09T10:00:00Z" },
  ];
  assert.deepEqual(planReembolso(0, 10, gastos), { retirar: [9, 7], debito: 10, deuda: 0, saldoFinal: 0 });
  assert.deepEqual(planReembolso(5, 10, gastos), { retirar: [9], debito: 10, deuda: 0, saldoFinal: 0 });
});

test("si retirar no alcanza, lo que falta queda como deuda y el saldo no baja de cero", () => {
  assert.deepEqual(planReembolso(2, 20, [{ id: 1, coin: 10, creado: "2026-12-08" }]), { retirar: [1], debito: 12, deuda: 8, saldoFinal: 0 });
});

test("la deuda se cobra de la siguiente compra", () => {
  assert.deepEqual(acreditar(0, 8, 10), { saldo: 2, deuda: 0, cobrado: 8 });
  assert.deepEqual(acreditar(0, 0, 10), { saldo: 10, deuda: 0, cobrado: 0 });
  assert.deepEqual(acreditar(0, 25, 10), { saldo: 0, deuda: 15, cobrado: 10 });
});

test("solo un 200 cierra la compra; lo que no se sabe, espera", () => {
  assert.equal(leerValidacion(200), "acreditada");
  assert.equal(leerValidacion(202), "pendiente");
  assert.equal(leerValidacion(403), "otra_cuenta");
  assert.equal(leerValidacion(409), "anulada");
  for (const e of [400, 401, 422, 429, 500, 502, 503]) assert.equal(leerValidacion(e), "espera", String(e));
});

test("cancelar no es un fallo, y con un pago posible se revisa antes de hablar", () => {
  assert.equal(finDeCompra("user-cancelled"), "cancelada");
  assert.equal(finDeCompra("deferred-payment"), "pendiente");
  assert.equal(finDeCompra("already-owned"), "revisar");
  assert.equal(finDeCompra("transaction-validation-failed"), "revisar");
  assert.equal(finDeCompra("purchase-in-progress"), "sigue");
  assert.equal(finDeCompra("network-error"), "fallo");
  assert.equal(finDeCompra(undefined), "fallo");
});

test("antes de borrar la cuenta se avisa a quien tiene Coin y a quien ya la gastó", () => {
  assert.deepEqual(pierdeAlBorrar({ saldo: 10, libro: [{}] }), { coin: 10 });
  assert.deepEqual(pierdeAlBorrar({ saldo: 0, libro: [{}, {}] }), { coin: 0 });
  assert.equal(pierdeAlBorrar({ saldo: 0, libro: [] }), null);
  assert.equal(pierdeAlBorrar(null), null);
});

test("donde no se vende, Coin no se ofrece a quien no la tiene", () => {
  assert.equal(ensenaCoin(true, { saldo: 0, libro: [] }), true);
  assert.equal(ensenaCoin(false, { saldo: 0, libro: [] }), false);
  assert.equal(ensenaCoin(false, { saldo: 0, libro: [{}] }), true);
  assert.equal(ensenaCoin(false, { saldo: 5, libro: [{}] }), true);
  assert.equal(alcanzaOCompra(false, 4, 5), false);
  assert.equal(alcanzaOCompra(false, 5, 5), true);
  assert.equal(alcanzaOCompra(true, 0, 5), true);
});
