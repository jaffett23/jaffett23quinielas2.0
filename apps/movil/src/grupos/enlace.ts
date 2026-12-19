/**
 * El enlace de un grupo en la app (docs/etapa-6/76, 18 de diciembre de 2026).
 *   · jaffett23.com/g/<código> (enlace universal, desde la próxima compilación), jaffett23://g/<código>
 *     (el esquema, desde la página) y /app/g/<código> (la web) caen en la ruta g/[codigo].
 *   · Sin sesión, el código espera aquí hasta 24 horas y la hoja de entrar sale al terminar de
 *     entrar o registrarse (lo toma el layout de las pestañas).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { codigoDeGrupo, enlaceDeGrupo, pendienteVigente } from "@jaffett23/reglas";
import { t } from "@/textos";

const LLAVE = "grupo-pendiente";

export async function guardarPendiente(codigo: string): Promise<void> {
  const c = codigoDeGrupo(codigo);
  if (!c) return;
  try { await AsyncStorage.setItem(LLAVE, JSON.stringify({ codigo: c, en: Date.now() })); } catch { /* sin almacenamiento: se pierde y ya */ }
}

/** Lo saca y lo borra: sale una vez. */
export async function tomarPendiente(): Promise<string | null> {
  try {
    const crudo = await AsyncStorage.getItem(LLAVE);
    if (!crudo) return null;
    await AsyncStorage.removeItem(LLAVE);
    return pendienteVigente(JSON.parse(crudo), Date.now());
  } catch { return null; }
}

/** El texto que se comparte: el nombre y el enlace (el código va dentro del enlace). */
export const textoInvitacion = (nombre: string, codigo: string) => `${t.grupos.mensajeInvita} ${nombre}: ${enlaceDeGrupo(codigo)}`;
