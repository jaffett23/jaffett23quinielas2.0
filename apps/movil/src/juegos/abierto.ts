/**
 * ¿Se enseñan los minijuegos? Abiertos para todos desde el 26 de diciembre de 2026 (Braulio). Como las
 * demás funciones, sin fila están encendidos; se apagan con una fila `minijuegos` en falso en
 * `funciones_activas`.
 */
import { useFunciones } from "@/ui/funciones";

export function useMinijuegos(): { activa: boolean; cargando: boolean } {
  const q = useFunciones();
  return { activa: q.data?.minijuegos !== false, cargando: q.isPending };
}
