/**
 * Interruptores de funciones (`funciones_activas`, 036): una fila con activa = false apaga la
 * función para todos; sin fila, está encendida. Se lee sin sesión y se guarda 10 minutos.
 * Una función apagada puede estar encendida solo para tu cuenta (`mis_funciones`, 094): así se prueba.
 * La base aplica lo mismo por su lado: esto solo decide qué se enseña.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/datos";
import { useSesion } from "@/sesion/Sesion";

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

/** Las que solo tú tienes encendidas. Si no se pueden leer, ninguna. */
function useMias() {
  const id = useSesion().sesion?.user.id;
  return useQuery({
    queryKey: ["funciones-mias", id], enabled: !!id, staleTime: 10 * 60_000, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("mis_funciones");
      if (error) throw error;
      return (data as string[] | null) ?? [];
    },
  }).data;
}

export function useFuncion(clave: Funcion) {
  const q = useFunciones();
  const mias = useMias();
  // Mientras no se sabe, apagada: es peor enseñar algo y quitarlo que tardar en enseñarlo.
  return { activa: q.data ? q.data[clave] !== false || !!mias?.includes(clave) : false, cargando: q.isPending };
}
