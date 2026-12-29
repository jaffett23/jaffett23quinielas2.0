/** Lo que el acceso le pide a Supabase. Cada función devuelve la clave del aviso si falla, o null. */
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { COOKIE_ORIGEN, leerCookieOrigen, ORIGEN_DIRECTO, viaDeAlta } from "@jaffett23/reglas";
import { supabase } from "@/datos";
import { contarPaso, webEnAndroid } from "@/ritmo/contar";
import { idioma, type ClaveAviso } from "@/textos";
import { avisoDeAuth, avisoDePerfil } from "./errores";

export type DatosPerfil = { usuario: string; pais: string; fechaNacimiento: string; aceptaCorreos: boolean; aceptaAvisos: boolean };

export async function entrar(correo: string, contrasena: string): Promise<ClaveAviso | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: contrasena });
  return error ? avisoDeAuth(error) : null;
}

/** Devuelve si hace falta confirmar el correo con un código antes de seguir. */
export async function registrar(correo: string, contrasena: string): Promise<{ aviso: ClaveAviso } | { faltaCodigo: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email: correo.trim(), password: contrasena });
  if (error) return { aviso: avisoDeAuth(error) };
  // Con la confirmación de correo encendida, un correo ya registrado contesta sin error y sin identidades.
  if (data.user && data.user.identities?.length === 0) return { aviso: "yaRegistrado" };
  contarPaso("correo_enviado");
  return { faltaCodigo: !data.session };
}

export async function confirmarCodigo(correo: string, codigo: string): Promise<ClaveAviso | null> {
  const { error } = await supabase.auth.verifyOtp({ email: correo.trim(), token: codigo.trim(), type: "signup" });
  if (!error) contarPaso("codigo_confirmado");
  return error ? avisoDeAuth(error) : null;
}

export async function reenviarCodigo(correo: string): Promise<ClaveAviso | null> {
  const { error } = await supabase.auth.resend({ type: "signup", email: correo.trim() });
  return error ? avisoDeAuth(error) : null;
}

export async function crearPerfil(d: DatosPerfil): Promise<ClaveAviso | null> {
  const { error } = await supabase.rpc("crear_perfil", {
    p_usuario: d.usuario,
    p_pais: d.pais,
    p_fecha_nacimiento: d.fechaNacimiento,
    p_zona_horaria: Intl.DateTimeFormat().resolvedOptions().timeZone,
    p_idioma: idioma,
    p_acepta_email: d.aceptaCorreos,
    p_acepta_push: d.aceptaAvisos,
  });
  if (error) return avisoDePerfil(error);
  contarPaso("perfil_creado");
  void contarAlta();
  // Los pasos de quien llega (085). Se espera la respuesta para que Inicio salga ya con ellos; si falla o están apagados, sale completo.
  try { await supabase.rpc("ritmo_empezar"); } catch { /* sin pasos, la app de siempre */ }
  return null;
}

/**
 * El alta en el conteo de origen (080, docs/etapa-6/73 · D6): de qué red llegó, sin quién. Si la
 * cuenta nace en la web, su red también se guarda con ella (099, aviso de privacidad v11). En la
 * web lo dice la cookie `jf_origen` que dejó el sitio; en la app instalada la cookie no cruza y va
 * como «directo» (eso lo cuentan las tiendas por campaña). La base solo lo acepta una vez por
 * cuenta y con el perfil recién creado. Nunca rompe el registro.
 */
async function contarAlta(): Promise<void> {
  let origen = ORIGEN_DIRECTO;
  if (Platform.OS === "web" && typeof document !== "undefined") {
    const crudo = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE_ORIGEN}=`))?.slice(COOKIE_ORIGEN.length + 1);
    origen = leerCookieOrigen(crudo ? decodeURIComponent(crudo) : null)?.origen ?? ORIGEN_DIRECTO;
  }
  try { await supabase.rpc("contar_origen", { p_origen: origen, p_evento: "alta", p_detalle: viaDeAlta(Platform.OS, webEnAndroid()) }); } catch { /* contar no rompe nada */ }
  if (Platform.OS !== "web") return;
  try { await supabase.rpc("guardar_origen", { p_origen: origen }); } catch { /* tampoco */ }
}

export async function recuperar(correo: string): Promise<ClaveAviso | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(correo.trim());
  return error ? avisoDeAuth(error) : null;
}

/** Cambia la contraseña con el código que llegó por correo. Al terminar, la sesión queda abierta. */
export async function cambiarContrasena(correo: string, codigo: string, nueva: string): Promise<ClaveAviso | null> {
  const { error } = await supabase.auth.verifyOtp({ email: correo.trim(), token: codigo.trim(), type: "recovery" });
  if (error) return avisoDeAuth(error);
  const { error: fallo } = await supabase.auth.updateUser({ password: nueva });
  return fallo ? avisoDeAuth(fallo) : null;
}

/** Entrar con Google o Apple. En el teléfono abre el navegador del sistema y recoge la sesión al volver. */
export async function entrarCon(proveedor: "google" | "apple"): Promise<ClaveAviso | null> {
  if (Platform.OS === "web") {
    const { error } = await supabase.auth.signInWithOAuth({ provider: proveedor, options: { redirectTo: `${window.location.origin}${process.env.EXPO_BASE_URL ?? ""}/` } });
    return error ? avisoDeAuth(error) : null;
  }
  const vuelta = Linking.createURL("/");
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: proveedor, options: { redirectTo: vuelta, skipBrowserRedirect: true } });
  if (error || !data.url) return avisoDeAuth(error);
  const resultado = await WebBrowser.openAuthSessionAsync(data.url, vuelta);
  if (resultado.type !== "success") return null;
  const parametros = new URLSearchParams(resultado.url.split("#")[1] ?? "");
  const access_token = parametros.get("access_token");
  const refresh_token = parametros.get("refresh_token");
  if (!access_token || !refresh_token) return "algoFallo";
  const { error: fallo } = await supabase.auth.setSession({ access_token, refresh_token });
  return fallo ? avisoDeAuth(fallo) : null;
}

export const hoyLocal = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
