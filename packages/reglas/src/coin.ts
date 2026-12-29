/**
 * Coin · la moneda de pago. Decidido por Braulio el 7 de diciembre de 2026
 * (docs/etapa-6/decisiones.md, tema 3):
 *   · Coin tiene su propio libro (`coin_libro`), aparte de las Chispas. No caduca, no se canjea,
 *     nunca entra a un pozo ni a una cuota.
 *   · El corazón extra de Último en pie vale 10 Coin; con la promoción de lanzamiento, 5.
 *     Dos por temporada en cada liga, de uno en uno. Lo compra cualquiera, también con cero vidas
 *     y siendo espectador, pero nunca mientras se juega su partido.
 *   · Paquetes: 10 Coin a $99, 20 a $179 y 30 a $239 (pesos, IVA incluido; el precio que se
 *     enseña es el que da la tienda).
 *   · Si la tienda reembolsa Coin ya gastada, se pierde lo comprado con ella.
 *
 * Esto es el gemelo de la base (migración 051): `comprar_corazon`, `corazon_estado` y
 * `coin_reembolsar` deciden y cobran; aquí está lo que la app enseña y las pruebas de la regla.
 * Si cambia uno, cambia el otro.
 */
export const COIN = { corazonesPorTemporada: 2 } as const;

export type Paquete = { clave: string; coin: number };

/** Los productos de las tiendas. La clave es el identificador en App Store Connect y en Play Console. */
export const PAQUETES: readonly Paquete[] = [
  { clave: "coin_10", coin: 10 },
  { clave: "coin_20", coin: 20 },
  { clave: "coin_30", coin: 30 },
];

export type Promocion = { precio: number; hasta: string | null } | null;

/** Lo que cuesta un corazón ahora. La promoción vale mientras `ahora` sea anterior a `hasta`. */
export function precioCorazon(normal: number, promo: Promocion, ahora: Date): { precio: number; normal: number; enPromo: boolean } {
  const vigente = promo != null && promo.precio < normal && (promo.hasta == null || ahora.getTime() < new Date(promo.hasta).getTime());
  return { precio: vigente ? promo.precio : normal, normal, enPromo: vigente };
}

export type RazonCorazon = "apagado" | "sin_estado" | "tope" | "en_juego" | null;

export type SituacionCorazon = {
  activo: boolean;             // Coin a la venta (funciones_activas) y el corazón encendido
  tieneEstado: boolean;        // ya juega esta edición (tiene su fila en uep_estado)
  compradasTemporada: number;  // corazones comprados en todas las ediciones de la temporada
  partidoEnJuego: boolean;     // su equipo de esta jornada ya empezó y no ha terminado
};

/**
 * Si se puede comprar un corazón y, si no, por qué. El orden importa: es lo que la base
 * contesta primero. Las vidas no cuentan: con cero también se compra (decidido el 7 dic 2026).
 */
export function razonCorazon(s: SituacionCorazon, tope: number = COIN.corazonesPorTemporada): RazonCorazon {
  if (!s.activo) return "apagado";
  if (!s.tieneEstado) return "sin_estado";
  if (s.compradasTemporada >= tope) return "tope";
  if (s.partidoEnJuego) return "en_juego";
  return null;
}

/** Cuántos le faltan para pagar algo. Cero si le alcanza. */
export const faltaCoin = (saldo: number, precio: number) => Math.max(0, precio - saldo);

/** El paquete que se marca en la hoja: el más chico que cubre lo que falta. Si ninguno alcanza, el más grande. */
export function paqueteQueAlcanza(falta: number, paquetes: readonly Paquete[] = PAQUETES): Paquete | null {
  if (falta <= 0 || paquetes.length === 0) return null;
  const orden = [...paquetes].sort((a, b) => a.coin - b.coin);
  return orden.find((p) => p.coin >= falta) ?? orden[orden.length - 1]!;
}

/**
 * Volver con un corazón cuando ya estabas fuera. Las vidas son 5 + compradas − perdidas + perdón.
 * Mientras estás fuera, cada jornada sin elegir (o cada fallo jugando en un grupo) suma una
 * pérdida más; si no se perdonaran, un corazón comprado se lo comería la deuda y no volverías.
 * Al comprar con cero vidas, se perdona lo perdido de más: vuelves exactamente con uno.
 */
export function perdonAlComprar(v: { vidasIniciales: number; compradas: number; perdidas: number; perdon: number }): number {
  const exceso = v.perdidas - v.perdon - (v.vidasIniciales + v.compradas);
  return v.perdon + Math.max(0, exceso);
}

export const vidasDe = (v: { vidasIniciales: number; compradas: number; perdidas: number; perdon: number }) =>
  Math.max(0, v.vidasIniciales + v.compradas - v.perdidas + v.perdon);

/** El logro «Corazón en pie»: terminar con vidas sin que te hayan salvado los comprados. */
export const ganaLogroCorazon = (vidas: number, compradas: number, perdon: number) => vidas - compradas > 0 && perdon === 0;

export type Gasto = { id: number; coin: number; creado: string };

/**
 * El reembolso de una compra de Coin. La tienda devuelve el dinero sin preguntarnos; aquí se
 * quita esa Coin del saldo. Si ya se gastó, se retira lo comprado después de esa compra, del
 * más nuevo al más viejo, hasta que alcance (cada retiro devuelve su Coin al saldo). Si aun así
 * no alcanza, lo que falta queda como deuda y se cobra de la siguiente compra.
 * El saldo nunca baja de cero.
 */
export function planReembolso(saldo: number, monto: number, gastosDespues: readonly Gasto[]): { retirar: number[]; debito: number; deuda: number; saldoFinal: number } {
  let s = saldo;
  const retirar: number[] = [];
  const orden = [...gastosDespues].sort((a, b) => b.creado.localeCompare(a.creado) || b.id - a.id);
  for (const g of orden) {
    if (s >= monto) break;
    retirar.push(g.id);
    s += g.coin;
  }
  const debito = Math.min(s, monto);
  return { retirar, debito, deuda: monto - debito, saldoFinal: s - debito };
}

/** Al acreditar una compra nueva, la deuda se cobra primero. */
export function acreditar(saldo: number, deuda: number, coin: number): { saldo: number; deuda: number; cobrado: number } {
  const total = saldo + coin;
  const cobrado = Math.min(deuda, total);
  return { saldo: total - cobrado, deuda: deuda - cobrado, cobrado };
}

/** Donde no se vende (web, 2.0.0, Android sin paquetes), Coin solo se enseña a quien tiene o tuvo. */
export function ensenaCoin(vende: boolean, m: { saldo: number; libro: readonly unknown[] }): boolean {
  return vende || m.saldo > 0 || m.libro.length > 0;
}

/** Ofrecer algo que cuesta Coin: o ya te alcanza, o aquí puedes comprar lo que falta. */
export function alcanzaOCompra(vende: boolean, saldo: number, precio: number): boolean {
  return vende || saldo >= precio;
}

/**
 * Qué se avisa antes de borrar la cuenta (términos de Coin: «la app te lo recuerda»). `null`: nunca
 * tuvo Coin. `coin: 0`: ya la gastó, y lo que compró también se pierde.
 */
export function pierdeAlBorrar(m: { saldo: number; libro: readonly unknown[] } | null | undefined): { coin: number } | null {
  if (!m || (m.saldo <= 0 && !m.libro.length)) return null;
  return { coin: Math.max(0, m.saldo) };
}

// ── La compra en la tienda del teléfono (paso 6, 28 dic 2026) ───────────────

/**
 * Qué se hace con lo que contestó /api/coin/validar. `acreditada` es lo único que cierra la compra
 * en la tienda; `espera` la deja abierta para volver a intentarlo, porque la persona ya pagó.
 * Un 422 también espera: puede ser un error de configuración nuestro, y cerrar ahí perdería su dinero.
 */
export type Validacion = "acreditada" | "pendiente" | "otra_cuenta" | "anulada" | "espera";

export function leerValidacion(estado: number): Validacion {
  if (estado === 200) return "acreditada";
  if (estado === 202) return "pendiente";
  if (estado === 403) return "otra_cuenta";
  if (estado === 409) return "anulada";
  return "espera";
}

/**
 * Qué se enseña cuando la tienda no terminó la compra. `revisar`: puede haber un pago sin acreditar,
 * así que nunca se dice «no se te cobró nada» sin haber buscado antes.
 */
export type FinCompra = "cancelada" | "pendiente" | "revisar" | "sigue" | "fallo";

export function finDeCompra(codigo: string | undefined): FinCompra {
  switch (codigo) {
    case "user-cancelled": return "cancelada";
    case "deferred-payment": case "pending": return "pendiente";
    case "already-owned": case "duplicate-purchase": case "transaction-validation-failed":
    case "purchase-verification-failed": case "purchase-verification-finish-failed": return "revisar";
    case "purchase-in-progress": return "sigue";
    default: return "fallo";
  }
}
