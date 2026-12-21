/**
 * El aviso de la prueba de Android en la app web (marketing, docs/etapa-6/74, variante A «Franja en
 * Inicio», validada el 21 de diciembre de 2026). Decide si la franja sale y en qué paso va la hoja.
 * Puro: el aparato, el reloj y lo que contestó la base (080, `aviso_android()`) llegan como argumentos.
 *
 *   · Solo en la app web abierta desde un TELÉFONO Android (el criterio de app-destino.ts: «Android»
 *     y «Mobile»). Nunca en la app instalada, en un iPhone ni en la computadora (D3).
 *   · Cerrada con la ✕: vuelve a los 7 días (D4).
 *   · Pasos: 1 «Deja tu Gmail» → (Braulio te agrega) → 2 «Acepta la prueba» → 3 «Instala y entra».
 *     La base no sabe si ya instalaste: el paso 3 se da por hecho cuando tocas «Instalar», y ahí la
 *     franja ya no vuelve.
 *   · Con `tienda`, la misma pieza dice «Ya está en Google Play» con un solo paso.
 */

export type EstadoAvisoAndroid = "prueba" | "tienda" | "apagado";

export type AvisoAndroidBase = {
  estado: EstadoAvisoAndroid;
  correo: string | null;
  agregado: boolean;
  cambios_restantes: number;
};

export type PasoAvisoAndroid = "gmail" | "en_lista" | "aceptar" | "tienda";

export const DIAS_AVISO_ANDROID_CERRADO = 7;

export const esTelefonoAndroid = (agente: string | null | undefined): boolean => /Android/.test(agente ?? "") && /Mobile/.test(agente ?? "");

/** En qué paso va la persona según la base. */
export function pasoAvisoAndroid(base: AvisoAndroidBase): PasoAvisoAndroid | null {
  if (base.estado === "apagado") return null;
  if (base.estado === "tienda") return "tienda";
  if (!base.correo) return "gmail";
  return base.agregado ? "aceptar" : "en_lista";
}

/** Si la franja sale ahora. */
export function franjaAndroidVisible(p: {
  web: boolean;
  agente: string | null | undefined;
  base: AvisoAndroidBase | null;
  cerradaEn: number | null;
  terminadaEn: number | null;
  ahora: number;
}): boolean {
  if (!p.web || !esTelefonoAndroid(p.agente) || !p.base) return false;
  const paso = pasoAvisoAndroid(p.base);
  if (!paso) return false;
  // Con los pasos hechos no vuelve. Si el estado cambia a «tienda», sí: es otra noticia.
  if (p.terminadaEn !== null && paso !== "tienda") return false;
  if (p.cerradaEn !== null && p.ahora - p.cerradaEn < DIAS_AVISO_ANDROID_CERRADO * 86_400_000) return false;
  return true;
}

/** El Gmail que se propone: el correo de la cuenta, si ya es de Gmail. */
export function gmailSugerido(correoCuenta: string | null | undefined): string {
  const c = (correoCuenta ?? "").trim().toLowerCase();
  return /^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/.test(c) ? c : "";
}

/** La misma forma que el `check` de la 080. */
export const correoDePrueba = (correo: string): boolean => {
  const c = correo.trim().toLowerCase();
  return c.length <= 254 && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(c);
};
