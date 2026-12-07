/**
 * Coin · lo que el servidor decide sobre una compra de las tiendas, ya con la firma verificada.
 * Puro: no habla con Apple, con Google ni con la base (eso es coin-servidor.ts). Aquí vive cada
 * «¿esta compra se acredita?» y cada «¿este aviso reembolsa?», con su prueba al lado.
 *
 * Decidido en la Etapa 6, tema 3 (docs/etapa-6/decisiones.md, 7 de diciembre de 2026):
 *   - Los paquetes son coin_10, coin_20 y coin_30, consumibles, con el mismo id en las dos tiendas.
 *   - La compra se ata a la cuenta ANTES de pagar: appAccountToken (Apple) y
 *     obfuscatedAccountIdAndroid (Google) llevan el id de la cuenta. Si no coincide, no se acredita.
 *   - Un reembolso o una revocación quitan lo comprado (coin_reembolsar).
 *   - Las compras de prueba (Sandbox de Apple, cuentas de prueba de Google) se acreditan, marcadas
 *     «pruebas»: App Review compra en Sandbox con la app de producción y tiene que ver su Coin.
 */
import { createSign } from "node:crypto";
import { PAQUETES } from "@jaffett23/reglas";

export const APP_ID = "com.jaffett23.app";

export type Entorno = "produccion" | "pruebas";

/** Lo que coin_acreditar necesita, ya comprobado. */
export type Acreditable = {
  tienda: "apple" | "google";
  transaccion: string;
  producto: string;
  usuario: string;
  comprada_en: string;
  entorno: Entorno;
  precio_micros: number | null;
  moneda: string | null;
  pais: string | null;
};

export type Rechazo =
  | "app_ajena"      // la firma es buena, pero de otra app
  | "producto"       // no es un paquete de Coin
  | "tipo"           // no es un consumible
  | "cantidad"       // más de una unidad: la app nunca la pide
  | "cuenta_ajena"   // la compra se hizo para otra cuenta
  | "sin_cuenta"     // la compra no dice para qué cuenta es
  | "revocada"       // ya fue reembolsada o revocada
  | "pendiente"      // Google: falta que se complete el pago
  | "cancelada"      // Google: el pago no se completó
  | "entorno";       // Apple: Xcode o pruebas locales, que nunca llegan a producción

export type Revision = { ok: true; compra: Acreditable } | { ok: false; rechazo: Rechazo };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function esCuenta(v: unknown): v is string {
  return typeof v === "string" && UUID.test(v.toLowerCase());
}

export function esPaquete(producto: unknown): producto is string {
  return typeof producto === "string" && PAQUETES.some((p) => p.clave === producto);
}

// ── Apple ──────────────────────────────────────────────────────────────────

/** Los campos que se leen de una transacción de StoreKit 2 (JWSTransactionDecodedPayload). */
export type TransaccionApple = {
  transactionId?: string;
  bundleId?: string;
  productId?: string;
  type?: string;
  quantity?: number;
  appAccountToken?: string;
  purchaseDate?: number;
  revocationDate?: number;
  environment?: string;
  storefront?: string;
  currency?: string;
  /** En milésimas de la moneda: 100 pesos llegan como 100000. */
  price?: number;
};

/**
 * ¿Se acredita esta transacción de Apple? `usuario` es la cuenta que pide la acreditación;
 * null cuando la acreditación llega por un aviso del servidor (ONE_TIME_CHARGE) y la cuenta
 * sale solo del appAccountToken.
 */
export function revisarApple(t: TransaccionApple, usuario: string | null): Revision {
  if (t.bundleId !== APP_ID) return { ok: false, rechazo: "app_ajena" };
  if (t.environment !== "Production" && t.environment !== "Sandbox") return { ok: false, rechazo: "entorno" };
  if (!esPaquete(t.productId)) return { ok: false, rechazo: "producto" };
  if (t.type !== "Consumable") return { ok: false, rechazo: "tipo" };
  if ((t.quantity ?? 1) !== 1) return { ok: false, rechazo: "cantidad" };
  if (t.revocationDate) return { ok: false, rechazo: "revocada" };
  const cuenta = t.appAccountToken?.toLowerCase();
  if (!cuenta || !esCuenta(cuenta)) return { ok: false, rechazo: "sin_cuenta" };
  if (usuario !== null && cuenta !== usuario.toLowerCase()) return { ok: false, rechazo: "cuenta_ajena" };
  if (!t.transactionId || !t.purchaseDate) return { ok: false, rechazo: "producto" };
  return {
    ok: true,
    compra: {
      tienda: "apple",
      transaccion: t.transactionId,
      producto: t.productId,
      usuario: cuenta,
      comprada_en: new Date(t.purchaseDate).toISOString(),
      entorno: t.environment === "Production" ? "produccion" : "pruebas",
      precio_micros: typeof t.price === "number" ? t.price * 1000 : null,
      moneda: t.currency ?? null,
      pais: t.storefront ?? null,
    },
  };
}

export type AccionAviso = "acreditar" | "reembolsar" | "ignorar";

/**
 * Qué hacer con un aviso V2 del servidor de Apple.
 *   ONE_TIME_CHARGE → acreditar: la compra se cobró, aunque la app se haya cerrado antes de avisar.
 *   REFUND, REVOKE  → reembolsar.
 *   REFUND_REVERSED → ignorar por ahora: devolver lo retirado necesita una función propia
 *                     (pendiente, anotado en decisiones.md). Se registra en la bitácora.
 *   Lo demás (TEST, CONSUMPTION_REQUEST, de suscripciones…) → ignorar.
 */
export function accionAvisoApple(tipo: string | undefined): AccionAviso {
  if (tipo === "ONE_TIME_CHARGE") return "acreditar";
  if (tipo === "REFUND" || tipo === "REVOKE") return "reembolsar";
  return "ignorar";
}

// ── Google ─────────────────────────────────────────────────────────────────

/** Los campos que se leen de purchases.products.get (ProductPurchase) de la Android Publisher API. */
export type CompraGoogle = {
  purchaseTimeMillis?: string;
  /** 0 comprada · 1 cancelada · 2 pendiente */
  purchaseState?: number;
  /** 0 prueba (cuenta de licencia) · 1 código promocional · 2 con anuncio. Sin campo: compra normal. */
  purchaseType?: number;
  orderId?: string;
  quantity?: number;
  obfuscatedExternalAccountId?: string;
  regionCode?: string;
};

/** ¿Se acredita esta compra de Google? `producto` y `token` son los que se le preguntaron a Google. */
export function revisarGoogle(c: CompraGoogle, producto: string, token: string, usuario: string | null): Revision {
  if (!esPaquete(producto)) return { ok: false, rechazo: "producto" };
  if (c.purchaseState === 2) return { ok: false, rechazo: "pendiente" };
  if (c.purchaseState !== 0) return { ok: false, rechazo: "cancelada" };
  if ((c.quantity ?? 1) !== 1) return { ok: false, rechazo: "cantidad" };
  if (c.purchaseType === 2) return { ok: false, rechazo: "tipo" };
  const cuenta = c.obfuscatedExternalAccountId?.toLowerCase();
  if (!cuenta || !esCuenta(cuenta)) return { ok: false, rechazo: "sin_cuenta" };
  if (usuario !== null && cuenta !== usuario.toLowerCase()) return { ok: false, rechazo: "cuenta_ajena" };
  const ms = Number(c.purchaseTimeMillis);
  return {
    ok: true,
    compra: {
      tienda: "google",
      // El token identifica la compra en Google y es lo que trae el aviso de reembolso.
      transaccion: token,
      producto,
      usuario: cuenta,
      comprada_en: new Date(Number.isFinite(ms) && ms > 0 ? ms : Date.now()).toISOString(),
      entorno: c.purchaseType === 0 ? "pruebas" : "produccion",
      precio_micros: null,
      moneda: null,
      pais: c.regionCode ?? null,
    },
  };
}

export type AvisoGoogle =
  | { accion: "acreditar"; producto: string; token: string }
  | { accion: "reembolsar"; token: string }
  | { accion: "ignorar"; motivo: string };

/**
 * Un mensaje de Pub/Sub (Real-time developer notifications de Google Play). El cuerpo es
 * { message: { data: base64(JSON) } }. Se acredita la compra completada (sirve para las que
 * estaban pendientes) y se reembolsa la anulada de un producto único (productType 2).
 */
export function leerAvisoGoogle(cuerpo: unknown): AvisoGoogle {
  const data = (cuerpo as { message?: { data?: unknown } } | null)?.message?.data;
  if (typeof data !== "string") return { accion: "ignorar", motivo: "sin_datos" };
  let aviso: Record<string, any>;
  try { aviso = JSON.parse(Buffer.from(data, "base64").toString("utf8")); } catch { return { accion: "ignorar", motivo: "ilegible" }; }
  if (aviso.packageName !== APP_ID) return { accion: "ignorar", motivo: "app_ajena" };
  if (aviso.testNotification) return { accion: "ignorar", motivo: "prueba" };
  const anulada = aviso.voidedPurchaseNotification;
  if (anulada) {
    if (anulada.productType !== 2 || typeof anulada.purchaseToken !== "string") return { accion: "ignorar", motivo: "no_es_producto" };
    return { accion: "reembolsar", token: anulada.purchaseToken };
  }
  const unica = aviso.oneTimeProductNotification;
  if (unica) {
    // 1 ONE_TIME_PRODUCT_PURCHASED · 2 ONE_TIME_PRODUCT_CANCELED
    if (unica.notificationType === 1 && esPaquete(unica.sku) && typeof unica.purchaseToken === "string") {
      return { accion: "acreditar", producto: unica.sku, token: unica.purchaseToken };
    }
    return { accion: "ignorar", motivo: "no_es_compra" };
  }
  return { accion: "ignorar", motivo: "otro" };
}

/**
 * El JWT con que una cuenta de servicio de Google pide su token de acceso (OAuth 2.0, RS256).
 * Se firma aquí con node:crypto para no cargar la librería de Google entera por una sola llamada.
 */
export function jwtCuentaServicio(correo: string, llavePem: string, ahora = Date.now()): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const iat = Math.floor(ahora / 1000);
  const cuerpo = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: correo,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token",
    iat,
    exp: iat + 3600,
  })}`;
  const firma = createSign("RSA-SHA256").update(cuerpo).sign(llavePem).toString("base64url");
  return `${cuerpo}.${firma}`;
}

// ── La respuesta a la app ──────────────────────────────────────────────────

/** El estado HTTP de cada rechazo: 202 «todavía no», 403 «no es tuya», 409 «ya no vale», 422 «no es de Coin». */
export function estadoDeRechazo(r: Rechazo): number {
  if (r === "pendiente") return 202;
  if (r === "cuenta_ajena" || r === "sin_cuenta") return 403;
  if (r === "revocada" || r === "cancelada") return 409;
  return 422;
}
