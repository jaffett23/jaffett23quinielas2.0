/**
 * Comprar paquetes de Coin con la tienda del teléfono (App Store o Google Play).
 *
 * Llega con expo-iap en la compilación nativa 2.1.0 (Etapa 6, tema 3, paso 6): es un módulo
 * nativo y no viaja por OTA. Hasta entonces ningún aparato enseña paquetes, y la web nunca los
 * enseñará (decidido el 7 de diciembre de 2026: en la web se ve el saldo y se gasta, sin
 * paquetes). Los precios los da la tienda, en la moneda de quien compra: la app no los escribe.
 */
export const tiendaDisponible = false;
