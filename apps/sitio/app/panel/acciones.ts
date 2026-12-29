"use server";
/**
 * Lo que el panel HACE. Cada acción llama a su función `admin_*` con la sesión de
 * quien administra: el rol, el segundo factor, el motivo y la bitácora los pone
 * Postgres. Aquí solo se lee el formulario y se vuelve a pintar.
 */
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { baseDelEntorno, correr, traerFeed } from "@jaffett23/ingesta";
import { claveDesde, resanear, sanearSvg, SVG_SUBIDA_MAXIMA } from "@jaffett23/reglas";
import { correoPruebaAndroid, RESPONDER_A, type Destino } from "../../lib/correo-prueba-android";
import { deCampo } from "../../lib/panel-textos";
import { ErrorPanel, llamar } from "../../lib/supabase-servidor";

const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** Vuelve a la página de donde vino, con el resultado en la URL: funciona sin JavaScript. */
async function hacer(f: FormData, fn: string, args: Record<string, unknown>, hecho: string) {
  const volver = texto(f, "volver") || "/panel/tablero";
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
/** Persona o Tester (098): cuenta igual en las métricas; solo cambia la etiqueta. */
export const marcarTester = async (f: FormData) => hacer(f, "admin_marcar_tester", { p_usuario: texto(f, "usuario"), p_tester: texto(f, "tester") === "si" }, texto(f, "tester") === "si" ? "Marcada como tester." : "Ya no es tester.");

// ── Entrega 2: operación ───────────────────────────────────────────────────
const corto = (v: string) => (v === "" ? null : Number(v));
export const corregirMarcador = async (f: FormData) => hacer(f, "admin_corregir_marcador", {
  p_partido: Number(texto(f, "partido")), p_estatus: texto(f, "estatus"), p_local: corto(texto(f, "local")), p_visitante: corto(texto(f, "visitante")),
  p_penales: texto(f, "penales") || null, p_motivo: texto(f, "motivo"),
}, "Marcador corregido y fijado. Su jornada se volvió a calificar.");
export const soltarMarcador = async (f: FormData) => hacer(f, "admin_soltar_marcador", { p_partido: Number(texto(f, "partido")), p_motivo: texto(f, "motivo") }, "Marcador soltado: la siguiente pasada escribe lo que diga el proveedor.");
export const moverPartido = async (f: FormData) => hacer(f, "admin_mover_partido", { p_partido: Number(texto(f, "partido")), p_jornada: Number(texto(f, "jornada")), p_motivo: texto(f, "motivo") }, "Partido movido y fijado en su jornada.");
export const soltarJornada = async (f: FormData) => hacer(f, "admin_soltar_jornada", { p_partido: Number(texto(f, "partido")), p_motivo: texto(f, "motivo") }, "Jornada soltada: la ingesta vuelve a decidirla.");
/** La hora llega como la de la Ciudad de México y viaja en UTC; si no se entiende, Postgres contesta hora_invalida. */
export const corregirHora = async (f: FormData) => hacer(f, "admin_corregir_hora", { p_partido: Number(texto(f, "partido")), p_hora: deCampo(texto(f, "hora")), p_motivo: texto(f, "motivo") }, "Hora corregida y fijada: la ingesta no la pisa hasta que la sueltes.");
/** Una temporada que todavía no tiene calendario (057): los grupos de Último en pie ya se pueden crear para ella. */
export const coronar = async (f: FormData) => hacer(f, "admin_coronar", { p_liga: texto(f, "liga"), p_motivo: texto(f, "motivo") }, "Temporada coronada. La ceremonia y el aviso salen solos.");
export const anunciarTemporada = async (f: FormData) => hacer(f, "anunciar_temporada", { p_liga: texto(f, "liga"), p_nombre: texto(f, "nombre"), p_inicia: texto(f, "inicia") || null, p_motivo: texto(f, "motivo") },
  "Temporada anunciada: ya se pueden crear grupos de Último en pie para ella. La ingesta la llena cuando el proveedor publique el calendario, si el nombre es el mismo.");
export const soltarHora = async (f: FormData) => hacer(f, "admin_soltar_hora", { p_partido: Number(texto(f, "partido")), p_motivo: texto(f, "motivo") }, "Hora soltada: vuelve a mandar el proveedor.");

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

// ── Entrega 3: contenido y moneda ───────────────────────────────────────────
const siNo = (v: string) => (v === "si" ? true : v === "no" ? false : null);
export const ajustarChispas = async (f: FormData) => {
  const monto = Math.abs(Number(texto(f, "monto"))) * (texto(f, "sentido") === "descontar" ? -1 : 1);
  return hacer(f, "admin_ajustar_chispas", { p_cuenta: texto(f, "cuenta"), p_monto: Number.isFinite(monto) ? Math.trunc(monto) : 0, p_motivo: texto(f, "motivo") },
    monto > 0 ? `Abonadas ${monto} Chispas.` : `Descontadas ${-monto} Chispas.`);
};
export const ajustarCoin = async (f: FormData) => {
  const monto = Math.abs(Number(texto(f, "monto"))) * (texto(f, "sentido") === "descontar" ? -1 : 1);
  return hacer(f, "admin_ajustar_coin", { p_cuenta: texto(f, "cuenta"), p_monto: Number.isFinite(monto) ? Math.trunc(monto) : 0, p_motivo: texto(f, "motivo") },
    monto > 0 ? `Abonadas ${monto} Coin.` : `Descontadas ${-monto} Coin.`);
};
export const cambiarArticulo = async (f: FormData) => hacer(f, "admin_articulo_cambiar", {
  p_articulo: Number(texto(f, "articulo")), p_motivo: texto(f, "motivo"), p_precio: texto(f, "precio") ? Number(texto(f, "precio")) : null, p_activo: siNo(texto(f, "activo")),
}, texto(f, "activo") === "no" ? "Pieza apagada: sale de la tienda y quien la tiene la conserva." : texto(f, "activo") === "si" ? "Pieza encendida: vuelve a la tienda." : "Precio cambiado: vale para las compras nuevas.");
export const regalarPieza = async (f: FormData) => hacer(f, "admin_regalar_pieza", { p_cuenta: texto(f, "cuenta"), p_articulo: Number(texto(f, "articulo")), p_motivo: texto(f, "motivo") }, `Pieza regalada a ${texto(f, "cuenta")}.`);
export const quitarPieza = async (f: FormData) => hacer(f, "admin_quitar_pieza", { p_cuenta: texto(f, "cuenta"), p_articulo: Number(texto(f, "articulo")), p_motivo: texto(f, "motivo") }, `Pieza quitada a ${texto(f, "cuenta")}.`);
export const cambiarReto = async (f: FormData) => hacer(f, "admin_reto_cambiar", {
  p_tipo: texto(f, "tipo"), p_motivo: texto(f, "motivo"), p_monedas: texto(f, "monedas") ? Number(texto(f, "monedas")) : null, p_activo: siNo(texto(f, "activo")),
}, texto(f, "activo") === "no" ? "Reto apagado: no se crean nuevos; los abiertos siguen." : texto(f, "activo") === "si" ? "Reto encendido." : "Monto cambiado: vale para los retos nuevos.");
export const ocultarNoticia = async (f: FormData) => hacer(f, "admin_noticia_ocultar", { p_noticia: Number(texto(f, "noticia")), p_ocultar: texto(f, "ocultar") !== "no", p_motivo: texto(f, "motivo") },
  texto(f, "ocultar") === "no" ? "La noticia se vuelve a ver." : "Noticia oculta: deja de verse y no vuelve a entrar.");
export const bloquearPalabra = async (f: FormData) => {
  const agregar = texto(f, "agregar") !== "no";
  return hacer(f, "admin_bloqueo", { p_palabra: texto(f, "palabra"), p_agregar: agregar, p_motivo: texto(f, "motivo") },
    agregar ? `«${texto(f, "palabra").toLowerCase()}» bloqueada: las notas que la llevan dejan de verse.` : `«${texto(f, "palabra")}» desbloqueada.`);
};
// ── Imágenes de grupo (031) ─────────────────────────────────────────────────
export const quitarImagen = async (f: FormData) => hacer(f, "admin_quitar_imagen", { p_grupo: texto(f, "grupo"), p_motivo: texto(f, "motivo"), p_vetar_dias: texto(f, "vetar") ? Number(texto(f, "vetar")) : null },
  texto(f, "vetar") ? `Imagen quitada y su autor sin subir imágenes ${texto(f, "vetar")} días.` : "Imagen quitada: el grupo vuelve a su sigla.");
export const fuenteActiva = async (f: FormData) => hacer(f, "admin_fuente_activa", { p_fuente: Number(texto(f, "fuente")), p_activa: texto(f, "activa") === "si", p_motivo: texto(f, "motivo") },
  texto(f, "activa") === "si" ? "Fuente encendida: entra en la siguiente pasada." : "Fuente apagada: lo ya guardado se queda.");

/**
 * Agregar una fuente o cambiar su dirección. Antes de guardar, este servidor la
 * lee con el mismo lector de la ingesta: sin al menos una nota legible, no se guarda.
 */
export async function guardarFuente(f: FormData) {
  const url = texto(f, "url"), liga = texto(f, "liga"), nombre = texto(f, "nombre"), volver = texto(f, "volver") || "/panel/noticias";
  const une = volver.includes("?") ? "&" : "?";
  let notas = 0;
  try { notas = url.startsWith("https://") ? (await traerFeed({ liga, fuente: nombre, url })).length : 0; } catch { notas = 0; }
  if (!url.startsWith("https://")) redirect(`${volver}${une}error=url_invalida`);
  if (notas === 0) redirect(`${volver}${une}error=feed_vacio`);
  const id = texto(f, "fuente");
  return hacer(f, "admin_fuente_guardar", { p_fuente: id ? Number(id) : null, p_liga: liga, p_nombre: nombre, p_url: url, p_motivo: texto(f, "motivo") },
    `Fuente guardada: se leyeron ${notas} notas en esa dirección.`);
}

// ── El taller de la tienda (078, artefacto 69 · 5 A, D6–D7) ─────────────────
/** Los colores del formulario: «color_#RRGGBB» = «#RRGGBB». Solo los que cambiaron. */
function coloresDelFormulario(f: FormData): Record<string, string> | null {
  const mapa: Record<string, string> = {};
  for (const [k, v] of f.entries()) {
    if (!k.startsWith("color_#")) continue;
    const de = k.slice(6).toUpperCase(), a = String(v).toUpperCase();
    if (/^#[0-9A-F]{6}$/.test(de) && /^#[0-9A-F]{6}$/.test(a) && de !== a) mapa[de] = a;
  }
  return Object.keys(mapa).length ? mapa : null;
}
const CAPAS = ["del", "det", "fon"] as const, ANCLAS = ["cabeza", "mano_der", "mano_izq", "fijo"] as const;
type Dibujo = { svg: string; capa: (typeof CAPAS)[number]; ancla: (typeof ANCLAS)[number] };

/**
 * El SVG subido es contenido de fuera: se lee aquí, en el servidor, con su tope de tamaño,
 * y se sanea con la lista cerrada de reglas/piezas-extra.ts antes de mandarlo a la base
 * (que lo vuelve a revisar con su candado). Devuelve el dibujo, o el código del error.
 */
async function dibujoDelFormulario(f: FormData, clave: string): Promise<Dibujo | { error: string } | null> {
  const archivo = f.get("archivo");
  const capa = CAPAS.find((c) => c === texto(f, "capa")) ?? "del", ancla = ANCLAS.find((a) => a === texto(f, "ancla")) ?? "fijo";
  if (!(archivo instanceof File) || archivo.size === 0) return null;
  if (archivo.size > SVG_SUBIDA_MAXIMA) return { error: "svg_muy_grande" };
  const r = sanearSvg(await archivo.text(), `pz-${clave}-`);
  return r.ok ? { svg: r.svg, capa, ancla } : { error: `svg_${r.error}` };
}

export async function crearPieza(f: FormData) {
  const modo = texto(f, "modo") === "archivo" ? "archivo" : "recolor";
  const volver = `/panel/tienda?nueva=${modo}`;
  const nombre = texto(f, "nombre_es"), clave = claveDesde(nombre);
  let destino: string;
  try {
    let dibujo: Dibujo | null = null, colores: Record<string, string> | null = null;
    if (modo === "archivo") {
      const d = await dibujoDelFormulario(f, clave);
      if (!d) throw new ErrorPanel("falta_archivo");
      if ("error" in d) throw new ErrorPanel(d.error);
      dibujo = d;
    } else {
      colores = coloresDelFormulario(f);
      if (!colores) throw new ErrorPanel("sin_colores");
    }
    const id = await llamar<number>("admin_pieza_crear", {
      p_clave: clave, p_ranura: texto(f, "ranura"), p_rareza: texto(f, "rareza"), p_precio: Number(texto(f, "precio")),
      p_nombre_es: nombre, p_nombre_en: texto(f, "nombre_en"), p_base: modo === "recolor" ? texto(f, "base") : null,
      p_colores: colores, p_dibujo: dibujo, p_motivo: texto(f, "motivo"),
    });
    destino = `/panel/tienda?pieza=${id}&hecho=${encodeURIComponent("Pieza creada, apagada. Revísala y enciéndela cuando esté lista.")}`;
  } catch (e) { destino = `${volver}&error=${encodeURIComponent(e instanceof ErrorPanel ? e.codigo : "fallo")}`; }
  revalidatePath("/panel", "layout");
  redirect(destino);
}

/** Nombre, rareza y orden de cualquier pieza; colores o dibujo de una del panel mientras nadie la tenga. */
export async function editarPieza(f: FormData) {
  const clave = texto(f, "clave"), volver = texto(f, "volver") || "/panel/tienda";
  const une = volver.includes("?") ? "&" : "?";
  const opcional = (k: string) => (texto(f, k) === texto(f, `${k}_antes`) || texto(f, k) === "" ? null : texto(f, k));
  let dibujo: Dibujo | null = null;
  if (texto(f, "propia") === "si") {
    const d = await dibujoDelFormulario(f, clave);
    if (d && "error" in d) redirect(`${volver}${une}error=${encodeURIComponent(d.error)}`);
    if (d) dibujo = d as Dibujo;
    else if (texto(f, "capa") !== texto(f, "capa_antes") || texto(f, "ancla") !== texto(f, "ancla_antes")) {
      const capa = CAPAS.find((c) => c === texto(f, "capa")), ancla = ANCLAS.find((a) => a === texto(f, "ancla"));
      // El dibujo de antes viaja en el formulario: se vuelve a sanear, no se le cree.
      const svg = resanear(texto(f, "svg_antes"), `pz-${clave}-`);
      if (capa && ancla && svg) dibujo = { svg, capa, ancla };
    }
  }
  const orden = opcional("orden");
  return hacer(f, "admin_pieza_editar", {
    p_articulo: Number(texto(f, "articulo")), p_motivo: texto(f, "motivo"),
    p_nombre_es: opcional("nombre_es"), p_nombre_en: opcional("nombre_en"), p_rareza: opcional("rareza"),
    p_orden: orden === null ? null : Number(orden), p_colores: texto(f, "recolor") === "si" ? coloresDelFormulario(f) : null, p_dibujo: dibujo,
  }, "Pieza guardada.");
}

/** La prueba de Android (080): las cuentas ya pegadas en la lista de Play. Enciende su paso 2. */
export async function marcarAndroid(f: FormData) {
  const usuarios = f.getAll("usuario").map(String).filter((u) => /^[0-9a-f-]{36}$/i.test(u));
  return hacer(f, "admin_prueba_android_marcar", { p_usuarios: usuarios }, `${usuarios.length === 1 ? "Una cuenta marcada" : `${usuarios.length} cuentas marcadas`}: ya ven «Acepta la prueba».`);
}

/**
 * Las instrucciones de la prueba de Android, por Resend (artefacto 95 · B, 28 dic 2026). La base
 * da el destino y solo si esa cuenta ya está agregada; nunca se toma un correo del formulario.
 * `vez` es la fecha del envío anterior: un doble toque lleva la misma llave y sale un solo correo.
 */
export async function enviarInstruccionesAndroid(f: FormData) {
  const usuario = texto(f, "usuario");
  const llave = process.env.RESEND_API_KEY, de = process.env.CORREO_REMITENTE;
  let destino: string, enviado = false;
  try {
    if (!llave || !de) throw new ErrorPanel("sin_correo_configurado");
    const d = await llamar<Destino>("admin_prueba_android_destino", { p_usuario: usuario });
    const c = correoPruebaAndroid(d);
    const unico = createHash("sha256").update(`${usuario}:${d.correo}:${texto(f, "vez")}`).digest("hex");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${llave}`, "Content-Type": "application/json", "Idempotency-Key": `android-instrucciones/${unico}` },
      body: JSON.stringify({ from: de, to: [d.correo], reply_to: RESPONDER_A, subject: c.asunto, html: c.html, text: c.texto }),
    });
    if (!res.ok) throw new ErrorPanel("correo_no_salio");
    enviado = true;
    await llamar("admin_prueba_android_enviada", { p_usuario: usuario });
    destino = `/panel/android?hecho=${encodeURIComponent(`Instrucciones enviadas a ${d.usuario}.`)}`;
  } catch (e) { destino = `/panel/android?error=${enviado ? "enviado_sin_anotar" : encodeURIComponent(e instanceof ErrorPanel ? e.codigo : "correo_no_salio")}`; }
  revalidatePath("/panel", "layout");
  redirect(destino);
}
