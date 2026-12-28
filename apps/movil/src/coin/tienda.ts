/**
 * Comprar paquetes de Coin con la tienda del teléfono (App Store o Google Play), con expo-iap
 * (Etapa 6, tema 3, paso 6; compra B del artefacto 44).
 *
 * El orden, que es lo que cuida el dinero de la gente:
 *   1. La compra sale con el id de la cuenta dentro (appAccountToken / obfuscatedAccountId).
 *   2. La tienda cobra y entrega un comprobante firmado; aquí no se le cree a la app: va a
 *      jaffett23.com/api/coin/validar, que lo verifica con la tienda y acredita una sola vez.
 *   3. Solo si contestó 200 se cierra la compra en la tienda. Si no hubo red o la app se cerró a la
 *      mitad, la compra sigue abierta y se recupera al volver a abrir.
 *
 * El módulo es nativo: en un teléfono sin él (la 2.0.0) no se carga nada y no se enseñan paquetes.
 * En la web manda tienda.web.ts. Los precios los da la tienda, en la moneda de quien compra.
 */
import { finDeCompra, leerValidacion, PAQUETES } from "@jaffett23/reglas";
import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { requireOptionalNativeModule } from "expo";
import type { Purchase, PurchaseFlow } from "expo-iap";
import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { supabase } from "@/datos";
import { SITIO } from "@/simulador/compartir";
import { LLAVE_COIN } from "./datos";

export const tiendaDisponible: boolean = requireOptionalNativeModule("ExpoIap") != null;
const iap = tiendaDisponible ? (require("expo-iap") as typeof import("expo-iap")) : null;

/** El precio de cada paquete ya escrito por la tienda («$100.00»), por su clave. */
export type PrecioTienda = Record<string, string>;
/** «pendiente»: ya se pagó o falta que se acredite; nunca se pide pagar otra vez. */
export type Compra =
  | { paso: "libre" }
  | { paso: "cobrando" | "pendiente"; clave: string }
  | { paso: "listo"; coin: number }
  | { paso: "fallo" };

// ── En qué va la compra (una a la vez, en toda la app) ─────────────────────

let compra: Compra = { paso: "libre" };
const oyentes = new Set<() => void>();
const pon = (nueva: Compra) => { compra = nueva; oyentes.forEach((o) => o()); };
const oye = (o: () => void) => { oyentes.add(o); return () => { oyentes.delete(o); }; };

export const useCompra = (): Compra => useSyncExternalStore(oye, () => compra);
/** Al cerrar la hoja o tocar «Entendido». Mientras la tienda cobra, no se toca. */
export function limpiaCompra() { if (compra.paso !== "libre" && compra.paso !== "cobrando") pon({ paso: "libre" }); }

// ── La conexión ────────────────────────────────────────────────────────────

let conexion: Promise<unknown> | null = null;
/** Al cambiar de cuenta se cierra y se abre: abrir espera a que termine de cerrar. */
let cierre: Promise<unknown> = Promise.resolve();
function conecta() {
  conexion ??= cierre.then(() => iap!.initConnection()).catch((err: unknown) => { conexion = null; throw err; });
  return conexion;
}

export function usePrecios(claves: string[]) {
  const q = useQuery({
    // Fuera de LLAVE_COIN a propósito: acreditar una compra no obliga a volver a pedir los precios.
    queryKey: ["coin-precios", ...claves], enabled: tiendaDisponible && claves.length > 0, staleTime: 30 * 60_000, retry: 1,
    queryFn: async (): Promise<PrecioTienda> => {
      await conecta();
      const productos = (await iap!.fetchProducts({ skus: claves, type: "in-app" })) ?? [];
      return Object.fromEntries(productos.map((p) => [p.id, p.displayPrice]));
    },
  });
  return { precios: q.data ?? null, cargando: q.isFetching && !q.data, fallo: q.isError && !q.isFetching, reintentar: () => { void q.refetch(); } };
}

// ── Validar, acreditar y cerrar ────────────────────────────────────────────

let flujo: PurchaseFlow<Purchase> | null = null;

async function valida(p: Purchase) {
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  if (!token || !p.purchaseToken) throw new Error("sin_sesion_o_comprobante");
  const cuerpo = p.store === "apple" ? { tienda: "apple", jws: p.purchaseToken } : { tienda: "google", producto: p.productId, token: p.purchaseToken };
  const r = await fetch(`${SITIO}/api/coin/validar`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(cuerpo),
  });
  switch (leerValidacion(r.status)) {
    case "acreditada": return { status: "entitled", alreadyGranted: !((await r.json()) as { nueva: boolean }).nueva } as const;
    case "pendiente": return { status: "store_pending" } as const;
    // Es de otra cuenta de este teléfono: se queda abierta para cuando esa cuenta entre.
    case "otra_cuenta": return { status: "ownership_conflict", alreadyGranted: false } as const;
    case "anulada": return { status: "invalid" } as const;
    case "espera": return { status: "verification_delayed", retryAfterMs: 15_000 } as const;
  }
}

const recupera = async () => { try { await conecta(); await flujo?.recoverPurchases(); } catch { /* se intenta al volver a la app */ } };

function escucha(consultas: QueryClient) {
  let espera = 0;
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const nuevo = iap!.createPurchaseFlow({ isConsumable: () => true, confirmWithBackend: valida });
  nuevo.subscribe(({ purchase, status }) => { void (async () => {
    const mia = () => (compra.paso === "cobrando" || compra.paso === "pendiente") && compra.clave === purchase.productId;
    if (status.status === "entitled") {
      espera = 0;
      // Primero el saldo nuevo y luego «+20 Coin»: así el corazón ya se puede confirmar.
      await consultas.invalidateQueries({ queryKey: LLAVE_COIN }).catch(() => {});
      if (mia()) pon({ paso: "listo", coin: PAQUETES.find((p) => p.clave === purchase.productId)?.coin ?? 0 });
    } else if (status.status === "invalid") {
      if (mia()) pon({ paso: "fallo" });
    } else {
      if (mia()) pon({ paso: "pendiente", clave: purchase.productId });
      // Pagada y sin confirmar (sin red, el servidor no contestó): se insiste a los 15 s, 30 s, 60 s y 2 min.
      if ((status.status === "failed" || status.status === "verification_delayed") && espera < 4) {
        clearTimeout(reloj);
        reloj = setTimeout(() => void recupera(), 15_000 * 2 ** espera++);
      }
    }
  })(); });
  const errores = iap!.purchaseErrorListener((err) => termina(err.code));
  return { flujo: nuevo, deja: () => { clearTimeout(reloj); errores.remove(); nuevo.dispose(); } };
}

/** La tienda no terminó la compra. Llega por el aviso y por la promesa: la segunda vez ya no hace nada. */
function termina(codigo: string | undefined) {
  if (compra.paso !== "cobrando" && compra.paso !== "pendiente") return;
  const { clave } = compra;
  const fin = finDeCompra(codigo);
  if (fin === "sigue") return;
  if (fin === "cancelada") return pon({ paso: "libre" });
  if (fin !== "fallo") pon({ paso: "pendiente", clave });
  if (fin === "pendiente") return;
  // Antes de decir que no se cobró nada, se busca si la tienda dejó una compra pagada.
  void recupera().then(() => { if (fin === "fallo" && compra.paso === "cobrando" && compra.clave === clave) pon({ paso: "fallo" }); });
}

export function comprarPaquete(clave: string, cuenta: string) {
  if (!iap || !flujo || compra.paso === "cobrando") return;
  pon({ paso: "cobrando", clave });
  void (async () => {
    try {
      await conecta();
      await iap.requestPurchase({
        type: "in-app",
        request: { apple: { sku: clave, appAccountToken: cuenta, quantity: 1 }, google: { skus: [clave], obfuscatedAccountId: cuenta } },
      });
      // La respuesta llega por el flujo. Si nunca llega, no se queda girando para siempre.
      setTimeout(() => { if (compra.paso === "cobrando" && compra.clave === clave) { pon({ paso: "pendiente", clave }); void recupera(); } }, 60_000);
    } catch (err) { termina((err as { code?: string }).code); }
  })();
}

/**
 * Escucha a la tienda mientras hay sesión y Coin está encendido: acredita lo que quedó a medias al
 * abrir la app y cada vez que vuelve al frente. Un flujo por cuenta: al cambiar de cuenta se rehace.
 */
export function TiendaDelTelefono({ cuenta }: { cuenta: string }) {
  const consultas = useQueryClient();
  useEffect(() => {
    if (!iap) return;
    const e = escucha(consultas);
    flujo = e.flujo;
    void recupera();
    const alFrente = AppState.addEventListener("change", (s) => { if (s === "active") void recupera(); });
    return () => {
      alFrente.remove(); e.deja();
      flujo = null; conexion = null; pon({ paso: "libre" });
      cierre = iap.endConnection().catch(() => {});
    };
  }, [cuenta, consultas]);
  return null;
}
