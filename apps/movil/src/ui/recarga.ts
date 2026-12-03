/**
 * «Jalar para recargar» que solo gira cuando el dedo jaló.
 *
 * Antes cada pantalla pasaba `refreshing={consulta.isRefetching}`. Pero react-query también
 * vuelve a pedir los datos solo, al abrir la pestaña o al volver a la app, y en iOS un
 * RefreshControl que se enciende sin que nadie jale enseña el girador arriba y empuja el
 * contenido medio pantalla hacia abajo (el hueco rosa del 3 de diciembre de 2026). Aquí el
 * girador depende de un estado propio: se enciende al jalar y se apaga cuando termina ESA recarga.
 */
import { useCallback, useState } from "react";

export function useJalar(recargar: () => Promise<unknown> | unknown) {
  const [jalando, setJalando] = useState(false);
  const alJalar = useCallback(() => {
    setJalando(true);
    void Promise.resolve()
      .then(recargar)
      .catch(() => undefined)
      .finally(() => setJalando(false));
  }, [recargar]);
  return { refreshing: jalando, onRefresh: alJalar };
}
