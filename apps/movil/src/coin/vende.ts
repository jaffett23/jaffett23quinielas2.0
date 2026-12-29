/**
 * ¿Este aparato puede vender Coin ahora? En la web nunca, en la 2.0.0 tampoco (no trae el módulo) y
 * en Android solo cuando Google Play devuelva los paquetes con precio. Donde no se vende y la cuenta
 * no tiene Coin, no se enseña: nadie llega a un botón de comprar que no lleva a ningún lado.
 */
import { alcanzaOCompra, ensenaCoin, PAQUETES } from "@jaffett23/reglas";
import { Platform } from "react-native";
import { useFuncion } from "@/ui/funciones";
import { useMonedero } from "./datos";
import { tiendaDisponible, usePrecios } from "./tienda";

const CLAVES = PAQUETES.map((p) => p.clave);

/** En el iPhone basta con el módulo: sin red, los paquetes ofrecen «Reintentar». */
export function useVendeCoin(activa: boolean): boolean {
  const { precios } = usePrecios(activa && Platform.OS === "android" ? CLAVES : []);
  return activa && tiendaDisponible && (Platform.OS === "ios" || Object.keys(precios ?? {}).length > 0);
}

/** Lo que cada pantalla necesita saber de Coin. */
export function useCoin() {
  const activa = useFuncion("coin").activa;
  const vende = useVendeCoin(activa);
  const consulta = useMonedero(activa);
  const m = activa && consulta.data?.activa ? consulta.data : null;
  return {
    activa, vende, consulta,
    /** El monedero, o null si no hay nada que enseñar aquí. */
    monedero: m && ensenaCoin(vende, m) ? m : null,
    puedePagar: (precio: number) => activa && alcanzaOCompra(vende, m?.saldo ?? 0, precio),
  };
}
