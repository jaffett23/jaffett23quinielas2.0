/** Lo que lee y escribe la pestaña Yo (migración 021). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { JornadaDuelo } from "@jaffett23/reglas";
import { supabase } from "@/datos";
import { olvidarPuestos } from "@/ui/puestos";

export type Aviso = "cierre" | "resultado" | "retos" | "grupos" | "exacto" | "uep" | "pantalla";
/** «pantalla» es el séptimo (052, D4): tu partido en la pantalla de bloqueo o en la notificación fija.
 *  Solo se enseña en una compilación que lo trae (fuera/base.ts › fueraDisponible). */
export const AVISOS: Aviso[] = ["cierre", "resultado", "retos", "grupos", "exacto", "uep"];
export const AVISOS_CON_PANTALLA: Aviso[] = [...AVISOS, "pantalla"];
export type MiLiga = { clave: string; nombre: string; juego: boolean; por_defecto: boolean; puntos: number | null; puesto: number | null; jugadores: number | null; exactos: number | null; grupos: number };
export type Movimiento = { monto: number; motivo: string; fecha: string; reto: string | null; articulo: string | null };
export type Yo = {
  usuario: string; pais: string | null; pais_codigo: string | null; semilla: number | null; equipados: string[]; desde: string;
  chispas: number; movimientos: Movimiento[]; ligas: MiLiga[]; duelo: JornadaDuelo[]; reconocimientos: number;
  ajustes: { idioma: "es" | "en"; zona: string; avisos: Record<Aviso, boolean> | null; es_admin: boolean } | null;
  cuenta: { usuario_desde: string | null; borrado_el: string | null; suspendida_hasta?: string | null } | null;
};
export type Articulo = { id: number; clave: string; tipo: string; ranura: string; rareza: "comun" | "raro" | "epico" | "legendario"; precio: number | null; obtencion: "tienda" | "logro" | "racha"; tengo: boolean; puesto: boolean;
  /** El nombre que le dio el panel (078); sin él, el de los textos de la app. */
  nombre?: { es: string; en: string } | null };
export type Tienda = { chispas: number; articulos: Articulo[] };

const LLAVE = ["yo"];

export function useYo() {
  return useQuery({
    queryKey: LLAVE,
    queryFn: async (): Promise<Yo | null> => {
      const { data, error } = await supabase.rpc("yo_abierto");
      if (error) throw error;
      return (data as Yo | null) ?? null;
    },
  });
}

/** Cada cambio se ve al instante y se deshace si Postgres dice que no. */
function useCambio<V>(hacer: (v: V) => Promise<void>, pintar: (antes: Yo, v: V) => Yo, refresca: string[][] = []) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: hacer,
    onMutate: async (v: V) => {
      await consultas.cancelQueries({ queryKey: LLAVE });
      const antes = consultas.getQueryData<Yo | null>(LLAVE);
      if (antes) consultas.setQueryData<Yo | null>(LLAVE, pintar(antes, v));
      return { antes };
    },
    onError: (_e, _v, contexto) => { if (contexto?.antes !== undefined) consultas.setQueryData(LLAVE, contexto.antes); },
    onSettled: () => { void consultas.invalidateQueries({ queryKey: LLAVE }); for (const k of refresca) void consultas.invalidateQueries({ queryKey: k }); },
  });
}

export const usePonerLiga = () => useCambio(
  async (v: { liga: string; juego: boolean }) => { const { error } = await supabase.rpc("poner_liga", { p_liga: v.liga, p_juego: v.juego }); if (error) throw error; },
  (y, v) => ({ ...y, ligas: y.ligas.map((l) => (l.clave === v.liga ? { ...l, juego: v.juego } : l)) }),
  [["home"], ["vivo"], ["pronos"], ["noticias"]],
);

export const useCambiarAjustes = () => useCambio(
  async (v: { idioma?: "es" | "en"; zona?: string; avisos?: Partial<Record<Aviso, boolean>> }) => {
    const { error } = await supabase.rpc("cambiar_ajustes", { p_idioma: v.idioma ?? null, p_zona: v.zona ?? null, p_avisos: v.avisos ?? null });
    if (error) throw error;
  },
  (y, v) => (y.ajustes ? { ...y, ajustes: { ...y.ajustes, idioma: v.idioma ?? y.ajustes.idioma, zona: v.zona ?? y.ajustes.zona, avisos: { cierre: true, resultado: true, retos: true, grupos: true, exacto: true, uep: true, pantalla: true, ...y.ajustes.avisos, ...v.avisos } } } : y),
);

export const zonaDelAparato = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// ── Tienda y Blobatar (migración 022) ────────────────────────────────────────
const TIENDA = ["yo", "tienda"];
export function useTienda(activa: boolean) {
  return useQuery({
    queryKey: TIENDA, enabled: activa,
    queryFn: async (): Promise<Tienda> => {
      const { data, error } = await supabase.rpc("tienda_abierta");
      if (error) throw error;
      return (data as Tienda | null) ?? { chispas: 0, articulos: [] };
    },
  });
}

/** Escrituras que no se adelantan en pantalla: se espera a Postgres y se vuelve a leer todo «Yo». */
function useEscritura<V, R = void>(hacer: (v: V) => Promise<R>) {
  const consultas = useQueryClient();
  return useMutation({ mutationFn: hacer, onSettled: () => { void consultas.invalidateQueries({ queryKey: LLAVE }); } });
}
const llamar = async <R = null>(fn: string, args?: Record<string, unknown>): Promise<R> => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as R;
};
export const useComprar = () => useEscritura((articulo: number) => llamar("comprar_articulo", { p_articulo: articulo }));
/** `usuario` es el mío: tras cambiarme, lo que las listas sabían de mis accesorios ya no vale. */
export const useEquipar = () => useEscritura(async (v: { clave: string; puesto: boolean; usuario: string }) => { await llamar("equipar", { p_clave: v.clave, p_puesto: v.puesto }); olvidarPuestos(v.usuario); });
export const useCambiarUsuario = () => useEscritura((usuario: string) => llamar("cambiar_usuario", { p_usuario: usuario }));
export const useSolicitarBorrado = () => useEscritura((_: void) => llamar<string>("solicitar_borrado"));
export const useCancelarBorrado = () => useEscritura((_: void) => llamar("cancelar_borrado"));
export const pedirMisDatos = () => llamar<Record<string, unknown>>("mis_datos");
/** El código de error que manda Postgres, para traducirlo. */
export const codigoDe = (err: unknown) => String((err as { message?: string })?.message ?? "");
