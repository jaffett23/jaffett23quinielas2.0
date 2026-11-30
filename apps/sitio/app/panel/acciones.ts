"use server";
/**
 * Lo que el panel HACE. Cada acción llama a su función `admin_*` con la sesión de
 * quien administra: el rol, el segundo factor, el motivo y la bitácora los pone
 * Postgres. Aquí solo se lee el formulario y se vuelve a pintar.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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
