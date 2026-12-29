/** En la web nunca hay paquetes (decidido el 7 de diciembre de 2026): se ve el saldo y se gasta. */
import type { Compra, PrecioTienda } from "./tienda";

export const tiendaDisponible = false;
export const usePrecios = (_claves: string[]) => ({ precios: null as PrecioTienda | null, cargando: false, fallo: false, reintentar: () => {} });
export const useCompra = (): Compra => ({ paso: "libre" });
export const comprarPaquete = (_clave: string, _cuenta: string): void => {};
export const limpiaCompra = (): void => {};
export const TiendaDelTelefono = (_: { cuenta: string }) => null;
