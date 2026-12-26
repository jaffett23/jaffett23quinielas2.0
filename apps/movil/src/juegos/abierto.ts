/**
 * ¿Se enseñan los minijuegos? Al revés que las demás funciones, sin fila están APAGADOS: se abren
 * para todos con una fila `minijuegos` encendida en `funciones_activas`. Mientras tanto solo los ve
 * quien los prueba, en la misma app de las tiendas (pedido de Braulio, 26 dic 2026).
 */
import { useSesion } from "@/sesion/Sesion";
import { useFunciones } from "@/ui/funciones";

const EN_PRUEBA: readonly string[] = ["brauliorobles23"];

export function useMinijuegos(): { activa: boolean; cargando: boolean } {
  const usuario = useSesion().perfil?.usuario;
  const q = useFunciones();
  if (usuario && EN_PRUEBA.includes(usuario)) return { activa: true, cargando: false };
  return { activa: q.data?.minijuegos === true, cargando: q.isPending };
}
