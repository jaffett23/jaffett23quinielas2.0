/**
 * JAFFETT23 · Las reglas del registro
 * ---------------------------------------------------------------------------
 * Lo que la app comprueba antes de molestar al servidor. Postgres vuelve a
 * comprobar lo que importa (la edad, el usuario único): esto es para contestar
 * al instante, no para decidir.
 *
 * La mayoría de edad sale de la fecha de nacimiento: no hay casilla que marcar.
 */

export const EDAD_MINIMA = 18;
export const CONTRASENA_MINIMA = 8;

export function correoValido(correo: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.trim());
}

export function contrasenaValida(contrasena: string): boolean {
  return contrasena.length >= CONTRASENA_MINIMA;
}

/** La misma forma que exige la base: de 3 a 20 letras, números o guion bajo. */
export function usuarioValido(usuario: string): boolean {
  return /^[a-zA-Z0-9_]{3,20}$/.test(usuario);
}

/** Un usuario propuesto a partir del correo, o vacío si no sale uno válido. */
export function usuarioSugerido(correo: string): string {
  const base = (correo.split("@")[0] ?? "").replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20);
  return usuarioValido(base) ? base : "";
}

export type PartesFecha = { dia: string; mes: string; anio: string };

/** De día, mes y año a AAAA-MM-DD; null si esa fecha no existe (31 de febrero). */
export function componerFecha({ dia, mes, anio }: PartesFecha): string | null {
  if (!/^\d{1,2}$/.test(dia) || !/^\d{1,2}$/.test(mes) || !/^\d{4}$/.test(anio)) return null;
  const d = Number(dia), m = Number(mes), a = Number(anio);
  if (a < 1900 || m < 1 || m > 12 || d < 1) return null;
  const fecha = new Date(Date.UTC(a, m - 1, d));
  if (fecha.getUTCFullYear() !== a || fecha.getUTCMonth() !== m - 1 || fecha.getUTCDate() !== d) return null;
  return `${anio}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Años cumplidos en `hoy` (AAAA-MM-DD), contando el cumpleaños como cumplido. */
export function edadEn(nacimiento: string, hoy: string): number {
  const [an, mn, dn] = nacimiento.split("-").map(Number) as [number, number, number];
  const [ah, mh, dh] = hoy.split("-").map(Number) as [number, number, number];
  return ah - an - (mh < mn || (mh === mn && dh < dn) ? 1 : 0);
}

export function esMayorDeEdad(nacimiento: string, hoy: string): boolean {
  return nacimiento <= hoy && edadEn(nacimiento, hoy) >= EDAD_MINIMA;
}

export type ErrorFecha = "fechaInvalida" | "menorDeEdad";

/** La fecha lista para enviar, o por qué no vale. */
export function validarNacimiento(partes: PartesFecha, hoy: string): { fecha: string } | { error: ErrorFecha } {
  const fecha = componerFecha(partes);
  if (!fecha || fecha > hoy) return { error: "fechaInvalida" };
  return esMayorDeEdad(fecha, hoy) ? { fecha } : { error: "menorDeEdad" };
}
