/**
 * Interruptores de funciones (`funciones_activas`, 036): una fila con activa = false apaga la
 * función para todos; sin fila, está encendida. Se lee sin sesión y se guarda 10 minutos.
 * La base aplica el mismo interruptor por su lado: esto solo decide qué se enseña.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/datos";

export type Funcion = "ultimo_en_pie" | "coin" | "fantasy" | "simulador";

export function useFunciones() {
  return useQuery({
    queryKey: ["funciones"], staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("funciones_activas").select("clave, activa").is("pais_codigo", null);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((f) => [f.clave, f.activa])) as Record<string, boolean>;
    },
  });
}

export function useFuncion(clave: Funcion) {
  const q = useFunciones();
  // Mientras no se sabe, apagada: es peor enseñar algo y quitarlo que tardar en enseñarlo.
  return { activa: q.data ? q.data[clave] !== false : false, cargando: q.isPending };
}
