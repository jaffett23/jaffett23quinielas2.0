/**
 * El teléfono y el sistema: el permiso, el token de Expo y el canal de Android.
 * El token se pide con el projectId del proyecto de EAS (app.json › extra.eas);
 * sin él, o en la web, no hay notificaciones del sistema y la bandeja sigue sirviendo.
 */
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "@/datos";
import { t } from "@/textos";

export type Permiso = "concedido" | "negado" | "sin_preguntar" | "no_disponible";

const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId;

/** En la web, en un simulador sin servicios o sin proyecto de EAS no se puede. */
export const pushPosible = () => Platform.OS !== "web" && Device.isDevice && !!projectId();

// Con la app abierta, el aviso también se enseña arriba.
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function permiso(): Promise<Permiso> {
  if (!pushPosible()) return "no_disponible";
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return "concedido";
  return p.canAskAgain ? "sin_preguntar" : "negado";
}

/** Dar de alta ESTE teléfono. El canal de Android va antes del token: sin canal, Android 13 no pregunta. */
async function darDeAlta(): Promise<void> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("avisos", { name: t.avisos.canal, importance: Notifications.AndroidImportance.HIGH, lightColor: "#EF3093" });
  }
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
  const { error } = await supabase.rpc("registrar_aparato", { p_token: token, p_plataforma: Platform.OS });
  if (error) throw error;
}

/** El diálogo del sistema; solo después de la hoja propia, porque iOS deja preguntar UNA vez. */
export async function pedirPermiso(): Promise<Permiso> {
  if (!pushPosible()) return "no_disponible";
  if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("avisos", { name: t.avisos.canal, importance: Notifications.AndroidImportance.HIGH, lightColor: "#EF3093" });
  const p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return p.canAskAgain ? "sin_preguntar" : "negado";
  await darDeAlta();
  return "concedido";
}

/** Al abrir la app: si el sistema ya dio permiso, el teléfono queda dado de alta (el token puede cambiar). */
export async function engancharSiHayPermiso(): Promise<void> {
  if ((await permiso()) === "concedido") await darDeAlta();
}
