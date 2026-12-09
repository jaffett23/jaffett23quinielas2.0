/**
 * El partido fuera de la app: Live Activities, widgets y la notificación fija de Android
 * (Etapa 6, paso 4 · docs/etapa-6/decisiones.md §4).
 *
 * CUIDADO con las OTA: esta carpeta viaja en la misma actualización a la 2.0.0, que NO trae los
 * módulos nativos (expo-widgets, @expo/ui, expo-task-manager). Importarlos ahí revienta la app al
 * abrir. Por eso nada de fuera/ios ni fuera/android se importa arriba de un archivo: se piden con
 * `require` solo después de comprobar `fueraDisponible`.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule, uuid } from "expo";
import { Platform } from "react-native";
import { supabase } from "@/datos";
import type { PartidoActividad, Tipo, Turno } from "@jaffett23/reglas";

/** La compilación trae los módulos nativos (2.1.0 en adelante). En la web y en la 2.0.0, no. */
export const fueraDisponible: boolean = Platform.OS !== "web" && requireOptionalNativeModule("ExpoWidgets") != null;

/** Una sola compilación de desarrollo usa el APNs de pruebas; las internas (ad hoc) y las de tienda, el de producción. */
export const entorno = (): "produccion" | "desarrollo" => (__DEV__ ? "desarrollo" : "produccion");

const LLAVE_INSTALACION = "fuera:instalacion";
let instalacionLeida: string | null = null;

/** Un id por instalación de la app: lo que el servidor usa para saber a qué teléfono mandar. */
export async function instalacion(): Promise<string> {
  if (instalacionLeida) return instalacionLeida;
  const guardada = await AsyncStorage.getItem(LLAVE_INSTALACION);
  instalacionLeida = guardada ?? uuid.v4();
  if (!guardada) await AsyncStorage.setItem(LLAVE_INSTALACION, instalacionLeida);
  return instalacionLeida;
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const registrarAparato = (inst: string, token: string | null) =>
  rpc<null>("actividad_aparato", { p_instalacion: inst, p_plataforma: Platform.OS, p_token: token, p_entorno: entorno() });
export const tokenDeActividad = (inst: string, partido: number, tipo: Tipo, token: string) =>
  rpc<null>("actividad_token", { p_instalacion: inst, p_partido: partido, p_tipo: tipo, p_token: token });
export const tokenDeLaActual = (inst: string, tipo: Tipo, token: string) =>
  rpc<boolean>("actividad_token_actual", { p_instalacion: inst, p_tipo: tipo, p_token: token });
export const olvidarAparato = async () => {
  if (!fueraDisponible) return;
  await rpc<null>("actividad_olvidar", { p_instalacion: await instalacion() }).catch(() => {});
};

export type ActividadMia = { encendido: boolean; idioma: "es" | "en"; cerradas: Turno[]; partidos: PartidoActividad[] };
export const actividadMia = (inst: string) => rpc<ActividadMia | null>("actividad_mia", { p_instalacion: inst });

export type Duelo = { clave: string; mios: number; pronos: number };
export const duelosJornada = () => rpc<Duelo[] | null>("duelos_jornada", {}).then((d) => d ?? []);

/** El enlace de la tarjeta: abre la liga en ese partido. El servidor arma el mismo (actividades.ts). */
export const enlaceDe = (liga: string, partido: number, tipo: Tipo) => tipo === "fantasy"
  ? `jaffett23://fantasy/${liga}`
  : `jaffett23://liga/${liga}?partido=${partido}&actividad=${tipo}`;
