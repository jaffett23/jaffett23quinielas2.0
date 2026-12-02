/**
 * Las actualizaciones sin compilar (EAS Update). Una actualización solo trae
 * JavaScript, textos e imágenes: lo nativo pide una compilación nueva y otra
 * versión en app.json (runtimeVersion = appVersion).
 *   · Al abrir la app: si hay una nueva, se baja y la app se recarga en el acto,
 *     antes de que la persona esté haciendo nada.
 *   · Al volver de otra app: solo se baja; se aplica en la siguiente apertura,
 *     para no recargar a media jugada.
 * En desarrollo y en la web no hace nada.
 */
import * as Updates from "expo-updates";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";

const activas = () => Platform.OS !== "web" && !__DEV__ && Updates.isEnabled;

async function buscar(aplicar: boolean): Promise<void> {
  try {
    const hay = await Updates.checkForUpdateAsync();
    if (!hay.isAvailable) return;
    await Updates.fetchUpdateAsync();
    if (aplicar) await Updates.reloadAsync();
  } catch { /* sin red o sin servidor: se intenta en la próxima apertura */ }
}

export function useActualizaciones(): void {
  useEffect(() => {
    if (!activas()) return;
    void buscar(true);
    let ultima = Date.now();
    const sub = AppState.addEventListener("change", (estado) => {
      // Como mucho una búsqueda cada 10 minutos al volver a la app.
      if (estado === "active" && Date.now() - ultima > 10 * 60_000) { ultima = Date.now(); void buscar(false); }
    });
    return () => sub.remove();
  }, []);
}
