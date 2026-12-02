/**
 * Las actualizaciones sin compilar (EAS Update). Una actualización solo trae
 * JavaScript, textos e imágenes: lo nativo pide una compilación nueva y otra
 * versión en app.json (runtimeVersion = appVersion).
 *   · Al abrir la app y al volver de otra: si hay una nueva, se baja callada y se
 *     aplica en la SIGUIENTE apertura. Nunca se recarga en el acto: sería un segundo
 *     arranque visible, o recargar a media jugada (decidido el 2 de diciembre de 2026,
 *     docs/etapa-5/31-pantalla-de-arranque.html).
 * En desarrollo y en la web no hace nada.
 */
import * as Updates from "expo-updates";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

const activas = () => Platform.OS !== "web" && !__DEV__ && Updates.isEnabled;

async function buscar(): Promise<void> {
  try {
    const hay = await Updates.checkForUpdateAsync();
    if (!hay.isAvailable) return;
    await Updates.fetchUpdateAsync();
  } catch { /* sin red o sin servidor: se intenta en la próxima apertura */ }
}

export function useActualizaciones(): void {
  useEffect(() => {
    if (!activas()) return;
    void buscar();
    let ultima = Date.now();
    const sub = AppState.addEventListener("change", (estado) => {
      // Como mucho una búsqueda cada 10 minutos al volver a la app.
      if (estado === "active" && Date.now() - ultima > 10 * 60_000) { ultima = Date.now(); void buscar(); }
    });
    return () => sub.remove();
  }, []);
}
