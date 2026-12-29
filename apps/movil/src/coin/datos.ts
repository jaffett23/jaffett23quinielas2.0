/**
 * Lo que lee y escribe Coin (migración 051): el monedero, el corazón extra de Último en pie y
 * las piezas de Coin. Todo lo decide Postgres: la app enseña y pregunta. Si Coin está apagado
 * (`funciones_activas`, clave `coin`), nada de esto se consulta.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/datos";

export type Precio = { normal: number; precio: number; promo_hasta: string | null };
export type ArticuloCoin = { id: number; clave: string; ranura: string; rareza: string; precio: number; tengo: boolean; puesto: boolean };
export type AsientoCoin = { monto: number; motivo: "compra_tienda" | "corazon" | "articulo" | "fantasy_cambio" | "reembolso" | "retiro" | "deuda" | "ajuste_admin"; fecha: string; detalle: string | null };
export type Monedero = {
  activa: boolean; saldo: number; deuda: number;
  paquetes: { clave: string; coin: number }[];
  corazon: Precio; articulos: ArticuloCoin[]; libro: AsientoCoin[];
};
export type RazonCorazon = "apagado" | "sin_estado" | "tope" | "en_juego";
export type EstadoCorazon = Precio & {
  puede: boolean; razon: RazonCorazon | null; compradas: number; tope: number; quedan: number;
  vidas: number | null; saldo: number; deuda: number;
};

export const LLAVE_COIN = ["coin"];

const llamar = async <R,>(fn: string, args?: Record<string, unknown>): Promise<R> => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as R;
};

export function useMonedero(activa: boolean) {
  return useQuery({ queryKey: LLAVE_COIN, enabled: activa, queryFn: () => llamar<Monedero>("coin_abierto") });
}

export function useCorazon(liga: string, activa: boolean) {
  return useQuery({ queryKey: [...LLAVE_COIN, "corazon", liga], enabled: activa, refetchInterval: 60_000, queryFn: () => llamar<EstadoCorazon>("corazon_estado", { p_liga: liga }) });
}

/** Comprar un corazón con el precio que se enseñó: si cambió, Postgres no cobra (precio_cambio). */
export function useComprarCorazon(liga: string) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: (precio: number) => llamar<EstadoCorazon>("comprar_corazon", { p_liga: liga, p_precio: precio }),
    onSuccess: (estado) => { consultas.setQueryData([...LLAVE_COIN, "corazon", liga], estado); },
    onSettled: () => {
      for (const k of [LLAVE_COIN, ["uep", liga], ["home"], ["yo"]]) void consultas.invalidateQueries({ queryKey: k });
    },
  });
}

export function useComprarConCoin() {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: (v: { articulo: number; precio: number }) => llamar<{ saldo: number }>("comprar_con_coin", { p_articulo: v.articulo, p_precio: v.precio }),
    onSettled: () => { for (const k of [LLAVE_COIN, ["yo"]]) void consultas.invalidateQueries({ queryKey: k }); },
  });
}

/** El código que levantó Postgres (corazon_tope, precio_cambio…), para traducirlo. */
export const codigoCoin = (err: unknown) => String((err as { message?: string })?.message ?? "");
