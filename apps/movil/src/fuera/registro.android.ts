/**
 * Android: registra el teléfono con su token de Expo para la notificación fija del partido (D8)
 * y escribe el widget. La notificación la redibuja la tarea de fuera/tarea.android.ts cuando
 * llega el push de datos. Todo se pide con `require` después de `fueraDisponible` (ver base.ts).
 */
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import type { PropsWidgets } from "@jaffett23/reglas";
import { idioma, t } from "@/textos";
import { fueraDisponible, instalacion, registrarAparato } from "./base";
import { CANAL, TAREA } from "./tarea";

const projectId = (): string | undefined => (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

type WidgetAndroid = import("expo-widgets").Widget<import("./android/Jornada").PropsWidgetAndroid>;
let widget: WidgetAndroid | null = null;

export function arrancarFuera(): () => void {
  if (!fueraDisponible) return () => {};
  void (async () => {
    // Sin permiso de notificaciones no hay notificación fija: se espera a que lo den (al guardar la primera quiniela).
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    // Un canal propio, callado: las actualizaciones del marcador no suenan (D5).
    await Notifications.setNotificationChannelAsync(CANAL, { name: t.fuera.partido.canal, importance: Notifications.AndroidImportance.LOW, sound: null, vibrationPattern: null, showBadge: false });
    await Notifications.registerTaskAsync(TAREA);
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
    await registrarAparato(await instalacion(), token);
  })().catch(() => {});
  return () => {};
}

/** «sáb 13:00» en la zona y el idioma del teléfono: Android no tiene cuenta atrás en el widget. */
const hora = (ms: number) => new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-MX", { weekday: "short", hour: "2-digit", minute: "2-digit" }).format(ms);

export function escribirWidgets(props: PropsWidgets): void {
  if (!fueraDisponible) return;
  widget ??= (require("./android/Jornada") as typeof import("./android/Jornada")).default;
  const horas = Object.fromEntries(props.ligas.flatMap((l) => (l.cierre != null ? [[l.clave, hora(l.cierre)]] : [])));
  widget.updateSnapshot({ ...props, hora: horas });
}

/** Para «Enviar diagnóstico». */
export async function diagnosticoFuera(): Promise<object> {
  return { disponible: fueraDisponible };
}

/** Solo iOS: las tarjetas de prueba de registro.ios.ts. */
export async function probarTarjetas(): Promise<object> {
  return {};
}
