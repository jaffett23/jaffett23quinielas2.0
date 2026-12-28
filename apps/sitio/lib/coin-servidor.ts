/**
 * Coin · lo que habla con Apple, con Google y con la base. Solo en el servidor: usa la llave
 * secreta de Supabase (SUPABASE_SECRET_KEY) para coin_acreditar y coin_reembolsar, que en la base
 * solo puede ejecutar service_role. Lo que se decide (acreditar o no) vive en coin-tiendas.ts.
 *
 * Variables en Vercel (las pone Braulio; ninguna va en el repositorio):
 *   SUPABASE_URL, SUPABASE_SECRET_KEY            ya existen (las usa la ingesta)
 *   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_LLAVE   ya existen (la sesión de quien compra)
 *   APPLE_APP_ID          el número de la app en App Store Connect (Información de la app → Apple ID)
 *   GOOGLE_PLAY_CUENTA    el JSON de la cuenta de servicio con permiso de «Ver datos financieros» y
 *                         «Administrar pedidos» en Play Console
 *   GOOGLE_RTDN_TOKEN     una cadena larga al azar; va también en la URL del push de Pub/Sub
 */
import { Environment, SignedDataVerifier, VerificationException, VerificationStatus } from "@apple/app-store-server-library";
import { createClient } from "@supabase/supabase-js";
import { APPLE_RAIZ_G3 } from "./apple-raiz";
import { APP_ID, jwtCuentaServicio, type Acreditable, type CompraGoogle, type TransaccionApple } from "./coin-tiendas";

export class ErrorCoin extends Error {
  constructor(public codigo: string, public estado: number, detalle?: string) { super(detalle ?? codigo); }
}

// ── La base ────────────────────────────────────────────────────────────────

export async function rpcSecreta<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const url = process.env.SUPABASE_URL, llave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !llave) throw new ErrorCoin("configuracion", 503, "Faltan SUPABASE_URL y SUPABASE_SECRET_KEY");
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: llave, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  const texto = await r.text();
  if (!r.ok) {
    let mensaje = texto;
    try { mensaje = (JSON.parse(texto) as { message?: string }).message ?? texto; } catch { /* texto plano */ }
    // Los raise de Postgres que la app entiende: se devuelven con su nombre.
    if (mensaje === "transaccion_ajena") throw new ErrorCoin("cuenta_ajena", 403);
    if (mensaje === "cuenta_no_encontrada") throw new ErrorCoin("sin_cuenta", 403);
    if (mensaje === "producto_desconocido") throw new ErrorCoin("producto", 422);
    throw new ErrorCoin("base", 500, `${fn}: ${r.status} ${mensaje}`);
  }
  return (texto ? JSON.parse(texto) : null) as T;
}

export type Acreditacion = { nueva: boolean; coin?: number; saldo: number; deuda: number; estado?: string };

export function acreditar(c: Acreditable): Promise<Acreditacion> {
  return rpcSecreta("coin_acreditar", {
    p_usuario: c.usuario, p_tienda: c.tienda, p_transaccion: c.transaccion, p_producto: c.producto,
    p_comprada_en: c.comprada_en, p_entorno: c.entorno, p_precio_micros: c.precio_micros,
    p_moneda: c.moneda, p_pais: c.pais,
  });
}

export function reembolsar(tienda: "apple" | "google", transaccion: string): Promise<{ estado: string }> {
  return rpcSecreta("coin_reembolsar", { p_tienda: tienda, p_transaccion: transaccion });
}

/** La cuenta de quien llama, por su token de sesión de Supabase. null si no es válido. */
export async function cuentaDeToken(autorizacion: string | null): Promise<string | null> {
  const token = autorizacion?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, llave = process.env.NEXT_PUBLIC_SUPABASE_LLAVE;
  if (!token || !url || !llave) return null;
  const base = createClient(url, llave, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await base.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

// ── Apple ──────────────────────────────────────────────────────────────────

const raices = [Buffer.from(APPLE_RAIZ_G3, "base64")];
let verificadores: { produccion: SignedDataVerifier; pruebas: SignedDataVerifier } | null = null;

function verificadoresApple() {
  if (verificadores) return verificadores;
  const appId = Number(process.env.APPLE_APP_ID);
  if (!Number.isInteger(appId) || appId <= 0) throw new ErrorCoin("configuracion", 503, "Falta APPLE_APP_ID");
  // enableOnlineChecks: revisa por OCSP que Apple no haya revocado el certificado que firmó.
  verificadores = {
    produccion: new SignedDataVerifier(raices, true, Environment.PRODUCTION, APP_ID, appId),
    pruebas: new SignedDataVerifier(raices, true, Environment.SANDBOX, APP_ID),
  };
  return verificadores;
}

/**
 * Verifica la firma con el verificador de producción y, si Apple dice que es de otro entorno,
 * con el de Sandbox (lo que recomienda Apple: primero producción, luego pruebas).
 */
async function conAmbos<T>(f: (v: SignedDataVerifier) => Promise<T>): Promise<T> {
  const v = verificadoresApple();
  try {
    return await f(v.produccion);
  } catch (e) {
    if (e instanceof VerificationException && e.status === VerificationStatus.INVALID_ENVIRONMENT) {
      try { return await f(v.pruebas); } catch (e2) { throw errorDeFirma(e2); }
    }
    throw errorDeFirma(e);
  }
}

function errorDeFirma(e: unknown): ErrorCoin {
  if (e instanceof ErrorCoin) return e;
  if (e instanceof VerificationException) {
    // Si Apple no contestó el OCSP, se puede reintentar; lo demás es una firma que no vale.
    if (e.status === VerificationStatus.RETRYABLE_VERIFICATION_FAILURE) return new ErrorCoin("tienda", 502, "OCSP de Apple sin respuesta");
    return new ErrorCoin("firma", 422, `Apple: ${VerificationStatus[e.status]}`);
  }
  return new ErrorCoin("firma", 422, e instanceof Error ? e.message : String(e));
}

export function transaccionApple(jws: string): Promise<TransaccionApple> {
  return conAmbos((v) => v.verifyAndDecodeTransaction(jws)) as Promise<TransaccionApple>;
}

export async function avisoApple(firmado: string): Promise<{ tipo?: string; transaccion: TransaccionApple | null }> {
  const aviso = await conAmbos((v) => v.verifyAndDecodeNotification(firmado));
  const t = aviso.data?.signedTransactionInfo;
  return { tipo: aviso.notificationType, transaccion: t ? await transaccionApple(t) : null };
}

// ── Google ─────────────────────────────────────────────────────────────────

let acceso: { token: string; vence: number } | null = null;

async function tokenGoogle(): Promise<string> {
  if (acceso && acceso.vence > Date.now() + 60_000) return acceso.token;
  let cuenta: { client_email?: string; private_key?: string };
  try { cuenta = JSON.parse(process.env.GOOGLE_PLAY_CUENTA ?? ""); } catch { throw new ErrorCoin("configuracion", 503, "Falta GOOGLE_PLAY_CUENTA"); }
  if (!cuenta.client_email || !cuenta.private_key) throw new ErrorCoin("configuracion", 503, "GOOGLE_PLAY_CUENTA incompleta");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwtCuentaServicio(cuenta.client_email, cuenta.private_key) }),
    cache: "no-store",
  });
  if (!r.ok) throw new ErrorCoin("tienda", 502, `Google OAuth ${r.status}`);
  const j = (await r.json()) as { access_token: string; expires_in: number };
  acceso = { token: j.access_token, vence: Date.now() + j.expires_in * 1000 };
  return acceso.token;
}

const PUBLISHER = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${APP_ID}/purchases/products`;

export async function compraGoogle(producto: string, token: string): Promise<CompraGoogle> {
  const r = await fetch(`${PUBLISHER}/${encodeURIComponent(producto)}/tokens/${encodeURIComponent(token)}`, {
    headers: { Authorization: `Bearer ${await tokenGoogle()}` },
    cache: "no-store",
  });
  // 400/404: el token no es de esta app o de este producto. Lo demás puede reintentarse.
  if (r.status === 400 || r.status === 404 || r.status === 410) throw new ErrorCoin("firma", 422, `Google ${r.status}`);
  if (!r.ok) throw new ErrorCoin("tienda", 502, `Google ${r.status}`);
  return (await r.json()) as CompraGoogle;
}

/**
 * Consumir la compra en Google: la confirma (sin confirmar, Google la reembolsa sola a los tres
 * días) y deja volver a comprar el mismo paquete. La app también lo hace al terminar la compra;
 * si ya estaba consumida, Google contesta error y no importa.
 */
export async function consumirGoogle(producto: string, token: string): Promise<void> {
  try {
    await fetch(`${PUBLISHER}/${encodeURIComponent(producto)}/tokens/${encodeURIComponent(token)}:consume`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await tokenGoogle()}` },
      cache: "no-store",
    });
  } catch { /* la app lo reintenta con finishTransaction */ }
}
