"use server";
/**
 * Lo que el panel HACE. Cada acción llama a su función `admin_*` con la sesión de
 * quien administra: el rol, el segundo factor, el motivo y la bitácora los pone
 * Postgres. Aquí solo se lee el formulario y se vuelve a pintar.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { baseDelEntorno, correr } from "@jaffett23/ingesta";
import { ErrorPanel, llamar } from "../../lib/supabase-servidor";

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** Vuelve a la página de donde vino, con el resultado en la URL: funciona sin JavaScript. */
async function hacer(f: FormData, fn: string, args: Record<string, unknown>, hecho: string) {
  const volver = texto(f, "volver") || "/panel";
  const une = volver.includes("?") ? "&" : "?";
  let destino: string;
  try { await llamar(fn, args); destino = `${volver}${une}hecho=${encodeURIComponent(hecho)}`; }
  catch (e) { destino = `${volver}${une}error=${encodeURIComponent(e instanceof ErrorPanel ? e.codigo : "fallo")}`; }
  revalidatePath("/panel", "layout");
  redirect(destino);
}

export const atender = async (f: FormData) => hacer(f, "admin_atender", { p_id: Number(texto(f, "id")), p_nota: texto(f, "motivo") }, "Caso atendido.");
export const levantarVeto = async (f: FormData) => hacer(f, "admin_levantar_veto", { p_expulsion: Number(texto(f, "expulsion")), p_motivo: texto(f, "motivo") }, "Veto levantado.");
export const quitarAdministracion = async (f: FormData) => hacer(f, "admin_quitar_administracion", { p_grupo: texto(f, "grupo"), p_motivo: texto(f, "motivo") }, "Administración retirada.");
export const archivarGrupo = async (f: FormData) => hacer(f, "admin_grupo_cambiar", { p_grupo: texto(f, "grupo"), p_motivo: texto(f, "motivo"), p_archivar: texto(f, "archivar") !== "no" }, texto(f, "archivar") === "no" ? "Grupo reabierto." : "Grupo archivado.");
export const renombrarGrupo = async (f: FormData) => hacer(f, "admin_grupo_cambiar", { p_grupo: texto(f, "grupo"), p_motivo: texto(f, "motivo"), p_nombre: texto(f, "nombre") }, "Grupo renombrado.");
export const grupoAPrivado = async (f: FormData) => hacer(f, "admin_grupo_cambiar", { p_grupo: texto(f, "grupo"), p_motivo: texto(f, "motivo"), p_privado: true }, "Grupo pasado a privado.");
export const suspender = async (f: FormData) => hacer(f, "admin_suspender", { p_usuario: texto(f, "usuario"), p_dias: texto(f, "dias") === "indefinido" ? null : Number(texto(f, "dias")), p_motivo: texto(f, "motivo") }, "Cuenta suspendida.");
export const reactivar = async (f: FormData) => hacer(f, "admin_reactivar", { p_usuario: texto(f, "usuario"), p_motivo: texto(f, "motivo") }, "Cuenta reactivada.");

// ── Entrega 2: operación ───────────────────────────────────────────────────
const corto = (v: string) => (v === "" ? null : Number(v));
export const corregirMarcador = async (f: FormData) => hacer(f, "admin_corregir_marcador", {
  p_partido: Number(texto(f, "partido")), p_estatus: texto(f, "estatus"), p_local: corto(texto(f, "local")), p_visitante: corto(texto(f, "visitante")),
  p_penales: texto(f, "penales") || null, p_motivo: texto(f, "motivo"),
}, "Marcador corregido y fijado. Su jornada se volvió a calificar.");
export const soltarMarcador = async (f: FormData) => hacer(f, "admin_soltar_marcador", { p_partido: Number(texto(f, "partido")), p_motivo: texto(f, "motivo") }, "Marcador soltado: la siguiente pasada escribe lo que diga el proveedor.");
export const moverPartido = async (f: FormData) => hacer(f, "admin_mover_partido", { p_partido: Number(texto(f, "partido")), p_jornada: Number(texto(f, "jornada")), p_motivo: texto(f, "motivo") }, "Partido movido y fijado en su jornada.");
export const soltarJornada = async (f: FormData) => hacer(f, "admin_soltar_jornada", { p_partido: Number(texto(f, "partido")), p_motivo: texto(f, "motivo") }, "Jornada soltada: la ingesta vuelve a decidirla.");

/**
 * Correr la ingesta de una liga ahora. La base da el permiso (rol, segundo factor
 * y una por liga cada 5 minutos) y lo anota; la corrida la hace este servidor con
 * la llave secreta, que el navegador nunca ve.
 */
export async function correrIngesta(f: FormData) {
  const liga = texto(f, "liga"), volver = texto(f, "volver") || "/panel/salud";
  const une = volver.includes("?") ? "&" : "?";
  let destino: string;
  try {
    await llamar("admin_pedir_ingesta", { p_liga: liga, p_motivo: texto(f, "motivo") });
    const r = await correr(baseDelEntorno(), "manual", [liga]);
    const l = r.ligas[0];
    destino = l?.error ? `${volver}${une}error=ingesta_fallo` : `${volver}${une}hecho=${encodeURIComponent(`Ingesta de ${liga}: ${l?.partidos ?? 0} partidos, ${l?.cambios ?? 0} cambios, ${r.calificados} calificados.`)}`;
  } catch (e) { destino = `${volver}${une}error=${encodeURIComponent(e instanceof ErrorPanel ? e.codigo : "fallo")}`; }
  revalidatePath("/panel", "layout");
  redirect(destino);
}
