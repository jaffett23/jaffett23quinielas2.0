/** Lo que contesta Supabase, traducido a una clave de aviso. */
import type { ClaveAviso } from "@/textos";

type Fallo = { code?: string; message?: string; status?: number } | null | undefined;

export function avisoDeAuth(fallo: Fallo): ClaveAviso {
  const codigo = fallo?.code ?? "";
  const mensaje = (fallo?.message ?? "").toLowerCase();
  if (codigo === "invalid_credentials" || mensaje.includes("invalid login")) return "credenciales";
  if (codigo === "user_already_exists" || mensaje.includes("already registered")) return "yaRegistrado";
  if (codigo === "weak_password") return "contrasenaCorta";
  if (codigo === "otp_expired" || mensaje.includes("token has expired") || mensaje.includes("invalid token")) return "codigoInvalido";
  if (codigo.includes("rate_limit") || fallo?.status === 429) return "demasiados";
  if (codigo === "provider_disabled" || mensaje.includes("provider is not enabled") || mensaje.includes("unsupported provider")) return "proveedorNoDisponible";
  if (codigo === "email_address_invalid" || codigo === "validation_failed") return "correoInvalido";
  if (mensaje.includes("network") || mensaje.includes("fetch")) return "sinConexion";
  return "algoFallo";
}

export function avisoDePerfil(fallo: Fallo): ClaveAviso {
  const mensaje = fallo?.message ?? "";
  // En desarrollo, el detalle va a la consola: «Algo falló» solo no dice qué.
  if (__DEV__) console.warn("crear_perfil", fallo);
  if (mensaje.includes("menor_de_edad")) return "menorDeEdad";
  if (mensaje.includes("pais_no_disponible")) return "faltaPais";
  if (fallo?.code === "23505") return "usuarioOcupado";
  if (fallo?.code === "23514") return "usuarioInvalido";
  if (/fetch|network|lock/i.test(mensaje)) return "sinConexion";
  return "algoFallo";
}
