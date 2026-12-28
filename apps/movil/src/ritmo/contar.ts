/**
 * El contador sin nombres (085): cada teléfono suma una vez por paso y la base solo guarda día,
 * paso, plataforma y número. La web de un teléfono Android va aparte (091). Un fallo se calla: contar nunca rompe nada.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { esTelefonoAndroid } from "@jaffett23/reglas";
import { supabase } from "@/datos";

export type PasoContado =
  | "acceso_visto" | "registro_abierto" | "correo_enviado" | "codigo_confirmado" | "perfil_creado"
  | "puerta_quiniela" | "puerta_uep" | "puerta_fantasy" | "primeros_tres"
  | "avisos_abrir_si" | "avisos_abrir_no" | "avisos_jornada_si" | "avisos_jornada_no" | "ver_todo" | "recibo";

/** La app web abierta en un teléfono Android. */
export const webEnAndroid = (): boolean => Platform.OS === "web" && typeof navigator !== "undefined" && esTelefonoAndroid(navigator.userAgent);

export function contarPaso(paso: PasoContado): void {
  void (async () => {
    const llave = `paso-contado-${paso}`;
    if (await AsyncStorage.getItem(llave)) return;
    const plataforma = Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : webEnAndroid() ? "web_android" : "web";
    const { error } = await supabase.rpc("contar_paso", { p_paso: paso, p_plataforma: plataforma });
    if (!error) await AsyncStorage.setItem(llave, "1");
  })().catch(() => {});
}
