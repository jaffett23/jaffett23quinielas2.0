/** Llama a `alCuadro` en cada cuadro con los segundos que pasaron, mientras esté activo. */
import { useEffect, useEffectEvent } from "react";

export function useCuadros(activo: boolean, alCuadro: (dt: number) => void) {
  const llamar = useEffectEvent(alCuadro);
  useEffect(() => {
    if (!activo) return;
    let antes = 0, id = 0;
    const paso = (ahora: number) => {
      // Tras una pausa larga (la app en segundo plano) la partida sigue donde iba, no salta.
      const dt = antes ? Math.min(0.05, (ahora - antes) / 1000) : 0;
      antes = ahora;
      llamar(dt);
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [activo]);
}
