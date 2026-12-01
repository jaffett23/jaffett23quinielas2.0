/** Los textos del panel. Español de México; el panel no se traduce. */
export const MOTIVO: Record<string, string> = {
  expulsion_injusta: "Reclamo de expulsión", nombre_ofensivo: "Nombre ofensivo", conducta: "Conducta ofensiva", cuenta_falsa: "Cuenta falsa o duplicada",
  sin_invitacion: "Entró sin invitación", inactivo: "Inactivo", trampa: "Trampa", otro: "Otro",
};
export const ACCION: Record<string, string> = {
  reporte_atendido: "Atendió un caso", veto_levantado: "Levantó un veto", administracion_retirada: "Retiró la administración de un grupo",
  grupo_archivado: "Archivó un grupo", grupo_reabierto: "Reabrió un grupo", grupo_renombrado: "Renombró un grupo", grupo_a_privado: "Pasó un grupo a privado",
  cuenta_suspendida: "Suspendió una cuenta", cuenta_reactivada: "Reactivó una cuenta",
  ingesta_manual: "Corrió la ingesta a mano", marcador_corregido: "Corrigió un marcador", marcador_soltado: "Soltó un marcador fijado",
  partido_movido: "Movió un partido de jornada", jornada_soltada: "Soltó la jornada de un partido",
};
export const ERROR: Record<string, string> = {
  falta_motivo: "Escribe el motivo: al menos 10 caracteres.", ya_atendido: "Ese caso ya estaba atendido.", sin_veto: "Ese veto ya estaba levantado.",
  sin_quien_la_reciba: "No hay otro miembro que reciba la administración. Archiva el grupo.", es_admin: "A una cuenta que administra no se le suspende desde aquí.",
  es_ia: "La cuenta de Pronos no se suspende.", plazo_invalido: "El plazo es de 7 días, 30 días o indefinido.", nombre_invalido: "El nombre va de 3 a 40 letras.",
  no_suspendida: "Esa cuenta no está suspendida.", grupo_no_encontrado: "Ese grupo ya no existe.", cuenta_no_encontrada: "Esa cuenta ya no existe.",
  muy_pronto: "Esa liga ya se corrió hace menos de 5 minutos.", liga_no_encontrada: "Esa liga no existe.", partido_no_encontrado: "Ese partido ya no existe.",
  marcador_fuera_de_rango: "El marcador está fuera de rango para esa liga.", falta_marcador: "Un partido en juego o terminado lleva marcador.", penales_sin_empate: "Penales solo con un empate terminado.",
  estatus_invalido: "Ese estatus no existe.", no_fijado: "No estaba fijado.", misma_jornada: "Ya está en esa jornada.", otra_temporada: "Solo se mueve dentro de su temporada.",
  ingesta_fallo: "La ingesta corrió con errores: revisa la liga en Salud.",
  no_admin: "Tu cuenta no administra.", falta_segundo_factor: "Falta el código de tu app de autenticación. Vuelve a entrar.",
};
export const errorDe = (codigo: string) => Object.entries(ERROR).find(([k]) => codigo.includes(k))?.[1] ?? "No se pudo. Inténtalo de nuevo.";

const fecha = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Mexico_City" });
const dia = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" });
export const cuando = (iso: string | null | undefined) => (iso ? fecha.format(new Date(iso)).replace(/[.,]/g, "") : "—");
export const elDia = (iso: string | null | undefined) => (iso ? dia.format(new Date(iso)).replace(/\./g, "") : "—");
/** «hace 3 h», «hace 2 d»: cuánto lleva esperando un caso. */
export function espera(iso: string, ahora = Date.now()): string {
  const h = Math.max(0, Math.floor((ahora - new Date(iso).getTime()) / 3_600_000));
  return h < 1 ? "hace menos de 1 h" : h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}
export const hasta = (iso: string | null | undefined) => (!iso ? null : iso.startsWith("infinity") || new Date(iso).getFullYear() > 2100 ? "indefinida" : `hasta el ${elDia(iso)}`);

export const ESTATUS: Record<string, string> = { programado: "Programado", en_curso: "En juego", final: "Final", pospuesto: "Pospuesto", cancelado: "Cancelado" };
export const INCIDENCIA: Record<string, string> = { sin_ingesta: "Sin ingesta", error_repetido: "Error repetido", cupo: "Cupo", atorado: "Atorado", lejano: "Lejos de su jornada", sin_linea: "Pronos sin línea" };
/** «hace 3 min», «hace 2 h»: para la última corrida. */
export function haceMin(iso: string | null | undefined, ahora = Date.now()): string {
  if (!iso) return "nunca";
  const m = Math.max(0, Math.floor((ahora - new Date(iso).getTime()) / 60_000));
  return m < 1 ? "hace menos de 1 min" : m < 60 ? `hace ${m} min` : m < 60 * 48 ? `hace ${Math.floor(m / 60)} h` : `hace ${Math.floor(m / 1440)} d`;
}
