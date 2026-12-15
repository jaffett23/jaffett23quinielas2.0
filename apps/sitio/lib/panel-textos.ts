/** Los textos del panel. Español de México; el panel no se traduce. */
export const MOTIVO: Record<string, string> = {
  expulsion_injusta: "Reclamo de expulsión", nombre_ofensivo: "Nombre ofensivo", conducta: "Conducta ofensiva", cuenta_falsa: "Cuenta falsa o duplicada",
  sin_invitacion: "Entró sin invitación", imagen: "La imagen del grupo", inactivo: "Inactivo", trampa: "Trampa", otro: "Otro",
};
export const ACCION: Record<string, string> = {
  reporte_atendido: "Atendió un caso", veto_levantado: "Levantó un veto", administracion_retirada: "Retiró la administración de un grupo",
  grupo_archivado: "Archivó un grupo", grupo_reabierto: "Reabrió un grupo", grupo_renombrado: "Renombró un grupo", grupo_a_privado: "Pasó un grupo a privado",
  cuenta_suspendida: "Suspendió una cuenta", cuenta_reactivada: "Reactivó una cuenta",
  ingesta_manual: "Corrió la ingesta a mano", marcador_corregido: "Corrigió un marcador", marcador_soltado: "Soltó un marcador fijado",
  partido_movido: "Movió un partido de jornada", jornada_soltada: "Soltó la jornada de un partido",
  hora_corregida: "Corrigió la hora de un partido", hora_soltada: "Soltó la hora de un partido",
  chispas_ajustadas: "Ajustó un saldo de Chispas", coin_ajustada: "Ajustó un saldo de Coin", articulo_cambiado: "Cambió una pieza de la tienda", pieza_regalada: "Regaló una pieza", pieza_quitada: "Quitó una pieza",
  reto_cambiado: "Cambió un reto", noticia_oculta: "Ocultó una noticia", noticia_mostrada: "Volvió a mostrar una noticia", palabra_bloqueada: "Bloqueó una palabra",
  palabra_desbloqueada: "Desbloqueó una palabra", fuente_agregada: "Agregó una fuente de noticias", fuente_cambiada: "Cambió una fuente de noticias",
  fuente_encendida: "Encendió una fuente de noticias", fuente_apagada: "Apagó una fuente de noticias",
  grupo_imagen_quitada: "Quitó la imagen de un grupo",
  temporada_anunciada: "Anunció una temporada para los grupos de Último en pie",
  temporada_coronada: "Coronó una temporada",
};
export const ERROR: Record<string, string> = {
  falta_motivo: "Escribe el motivo: al menos 10 caracteres.", dias_invalidos: "El veto va de 1 a 90 días.", ya_atendido: "Ese caso ya estaba atendido.", sin_veto: "Ese veto ya estaba levantado.",
  sin_quien_la_reciba: "No hay otro miembro que reciba la administración. Archiva el grupo.", es_admin: "A una cuenta que administra no se le suspende desde aquí.",
  es_ia: "La cuenta de Pronos no se suspende.", plazo_invalido: "El plazo es de 7 días, 30 días o indefinido.", nombre_invalido: "El nombre va de 3 a 40 letras.",
  no_suspendida: "Esa cuenta no está suspendida.", grupo_no_encontrado: "Ese grupo ya no existe.", cuenta_no_encontrada: "Esa cuenta ya no existe.",
  muy_pronto: "Esa liga ya se corrió hace menos de 5 minutos.", liga_no_encontrada: "Esa liga no existe.", partido_no_encontrado: "Ese partido ya no existe.",
  marcador_fuera_de_rango: "El marcador está fuera de rango para esa liga.", falta_marcador: "Un partido en juego o terminado lleva marcador.", penales_sin_empate: "Penales solo con un empate terminado.",
  estatus_invalido: "Ese estatus no existe.", no_fijado: "No estaba fijado.", misma_jornada: "Ya está en esa jornada.", otra_temporada: "Solo se mueve dentro de su temporada.",
  ya_empezo: "Ese partido ya empezó o terminó: su hora no se cambia.", hora_invalida: "Esa fecha y hora no se entienden o ya pasaron.", no_fijada: "La hora no estaba fijada.",
  ingesta_fallo: "La ingesta corrió con errores: revisa la liga en Salud.",
  liga_sin_ultimo_en_pie: "Esa liga no tiene Último en pie.", fecha_invalida: "La fecha va de mañana a 400 días.",
  temporada_con_calendario: "Esa temporada ya tiene calendario: la lleva la ingesta.",
  nada_por_coronar: "Esa liga no tiene una temporada terminada sin coronar: falta jugar su última ronda o ya se coronó.",
  monto_invalido: "El monto va de 1 a 1,000 Chispas por asiento (en un reto, de 0 a 1,000).", saldo_insuficiente: "Ese descuento dejaría el saldo por debajo de cero.",
  sin_cambio: "No había nada que cambiar.", sin_precio: "Las piezas de logro no tienen precio: se ganan.", precio_invalido: "El precio va de 1 a 5,000.",
  vida_sin_coin: "La vida extra solo se vende con Coin, y Coin todavía no se vende.", articulo_no_encontrado: "Esa pieza no existe.", ya_la_tiene: "Esa cuenta ya tiene la pieza.",
  no_la_tiene: "Esa cuenta no tiene la pieza.", pieza_comprada: "Esa pieza la compró con sus Chispas: no se quita desde aquí.", reto_no_encontrado: "Ese reto no existe.",
  noticia_no_encontrada: "Esa noticia ya no está guardada.", palabra_invalida: "La palabra va de 3 a 40 letras.", url_invalida: "La dirección empieza con https://.",
  fuente_repetida: "Esa dirección ya es otra fuente.", fuente_no_encontrada: "Esa fuente ya no existe.", feed_vacio: "En esa dirección no salió ninguna nota que se pueda leer: no se guardó.",
  no_admin: "Tu cuenta no administra.", falta_segundo_factor: "Falta el código de tu app de autenticación. Vuelve a entrar.",
};
export const errorDe = (codigo: string) => Object.entries(ERROR).find(([k]) => codigo.includes(k))?.[1] ?? "No se pudo. Inténtalo de nuevo.";

const fecha = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Mexico_City" });
const dia = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" });
export const cuando = (iso: string | null | undefined) => (iso ? fecha.format(new Date(iso)).replace(/[.,]/g, "") : "—");
/**
 * La hora del panel es la de la Ciudad de México. `paraCampo` la escribe como la pide un
 * <input type="datetime-local"> y `deCampo` la devuelve en UTC; el desfase se le pregunta a
 * Intl para esa fecha, no se da por sabido.
 */
const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function enMexico(d: Date): string {
  const p = Object.fromEntries(partes.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export const paraCampo = (iso: string | null | undefined) => (iso ? enMexico(new Date(iso)) : "");
export function deCampo(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const comoUtc = new Date(`${local}:00Z`);
  if (Number.isNaN(comoUtc.getTime())) return null;
  // Cuánto va México por detrás de UTC en ese momento.
  const desfase = comoUtc.getTime() - new Date(`${enMexico(comoUtc)}:00Z`).getTime();
  const real = new Date(comoUtc.getTime() + desfase);
  return enMexico(real) === local ? real.toISOString() : null;
}
export const elDia = (iso: string | null | undefined) => (iso ? dia.format(new Date(iso)).replace(/\./g, "") : "—");
/** «hace 3 h», «hace 2 d»: cuánto lleva esperando un caso. */
export function espera(iso: string, ahora = Date.now()): string {
  const h = Math.max(0, Math.floor((ahora - new Date(iso).getTime()) / 3_600_000));
  return h < 1 ? "hace menos de 1 h" : h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}
export const hasta = (iso: string | null | undefined) => (!iso ? null : iso.startsWith("infinity") || new Date(iso).getFullYear() > 2100 ? "indefinida" : `hasta el ${elDia(iso)}`);

export const ESTATUS: Record<string, string> = { programado: "Programado", en_curso: "En juego", final: "Final", pospuesto: "Pospuesto", cancelado: "Cancelado" };
export const INCIDENCIA: Record<string, string> = { sin_ingesta: "Sin ingesta", error_repetido: "Error repetido", cupo: "Cupo", atorado: "Atorado", lejano: "Lejos de su jornada", sin_linea: "Pronos sin línea", abuso: "Chispas fuera de lo normal" };
/** «hace 3 min», «hace 2 h»: para la última corrida. */
export function haceMin(iso: string | null | undefined, ahora = Date.now()): string {
  if (!iso) return "nunca";
  const m = Math.max(0, Math.floor((ahora - new Date(iso).getTime()) / 60_000));
  return m < 1 ? "hace menos de 1 min" : m < 60 ? `hace ${m} min` : m < 60 * 48 ? `hace ${Math.floor(m / 60)} h` : `hace ${Math.floor(m / 1440)} d`;
}

// ── Entrega 3: contenido y moneda ───────────────────────────────────────────
// Los nombres de las piezas, las ranuras y los retos son los de la app
// (apps/movil/src/textos/es.ts), copiados: el panel no importa de la app.
export const PIEZA: Record<string, string> = { ...{ gorra: "Gorra", banda: "Banda", visera: "Visera", gorro_fiesta: "Gorro de fiesta", cuernitos: "Cuernitos", sombrero_copa: "Sombrero de copa", audifonos: "Audífonos", aureola: "Aureola", antena: "Antena de Pronos", corona: "Corona de racha", laureles: "Laureles", estrella: "Estrella del exacto", lentes: "Lentes", antifaz: "Antifaz", bigote: "Bigote", lentes_estrella: "Lentes de estrella", mono: "Moño", corbata: "Corbata", medalla: "Medalla", capa: "Capa", corazon: "Corazón en pie", balon: "Balón", ovoide: "Ovoide", banderin: "Banderín", globo: "Globo", manopla: "Manopla #1", megafono: "Megáfono", trofeo: "Trofeo", anillo: "Anillo de campeón", marco: "Marco", marco_luces: "Marco de luces", marco_dorado: "Marco dorado", veterano: "Marco de veterano", confeti: "Confeti", efecto: "Destellos", fuegos: "Fuegos artificiales", rayo: "Rayos", aura: "Aura", llamas: "Llamas de racha", chispas_doradas: "Chispas doradas", serpentinas: "Serpentinas", estadio: "Luces de estadio" }, vida_extra: "Vida extra de Último en pie" };
export const RANURA: Record<string, string> = { cabeza: "Cabeza", cara: "Cara", cuello: "Cuello", mano: "Mano", marco: "Marco", efecto: "Efecto", fondo: "Fondo" };
export const RAREZA: Record<string, string> = { comun: "Común", raro: "Raro", epico: "Épico", legendario: "Logro" };
export const RETO: Record<string, string> = { ganale: "Gánale a Pronos", el_que_fallo: "El que él falló", cinco_resultados: "Cinco resultados", todo_a_tiempo: "Todo a tiempo", de_visita: "De visita · Último en pie" };
export const MOVIMIENTO: Record<string, string> = { reto: "Reto", compra_articulo: "Compra en la tienda", compra_articulo_g: "Compra en la tienda", ajuste_admin: "Ajuste a mano" };
export const cifra = new Intl.NumberFormat("es-MX", { useGrouping: "always" } as Intl.NumberFormatOptions);
/** «+40», «−250»: un asiento con su signo. */
export const conSigno = (n: number) => (n > 0 ? `+${cifra.format(n)}` : `−${cifra.format(-n)}`);

/** Coin (051): qué dice cada asiento de su libro y de dónde vino cada compra. */
export const MOVIMIENTO_COIN: Record<string, string> = {
  compra_tienda: "Compra en la tienda", corazon: "Corazón de Último en pie", articulo: "Pieza de Coin", reembolso: "Reembolso de la tienda",
  retiro: "Retirado por un reembolso", deuda: "Cobro de lo pendiente", ajuste_admin: "Ajuste a mano",
};
export const TIENDA: Record<string, string> = { apple: "App Store", google: "Google Play" };

// ── Tablero (076, artefacto 67 · A) ─────────────────────────────────────────
const diaSemana = new Intl.DateTimeFormat("es-MX", { weekday: "long", timeZone: "UTC" });
const diaMes = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const diaLargo = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/** Las fechas del tablero son días (AAAA-MM-DD) de Ciudad de México: se leen como UTC para no moverlas. */
const comoDia = (d: string) => new Date(`${d}T12:00:00Z`);
export const enDia = (d: string) => diaMes.format(comoDia(d)).replace(".", "");
const personas = (n: number) => (n === 1 ? "1 persona" : `${cifra.format(n)} personas`);
export const TABLERO = {
  titulo: "Tablero",
  sub: (hoy: string, ahora: string) => `${diaLargo.format(comoDia(hoy)).replace(/^./, (c) => c.toUpperCase())} · ${cuando(ahora).split(" ").pop()} · comparado con los 7 días anteriores`,
  igual: "igual",
  registradas: "Registradas", activasHoy: "Activas hoy", activasSemana: "Activas · 7 días", activasMes: "Activas · 30 días", vuelven: "Vuelven",
  predicciones: "Predicciones · 7 días", llenaron: "Llenaron la quiniela", grupos: "Grupos", juegos: "Juegos", avisos: "Con avisos",
  pieRegistradas: (v1: number, nuevas: number) => `${cifra.format(v1)} vienen de la v1 · ${nuevas === 1 ? "1 nueva" : `${cifra.format(nuevas)} nuevas`} en 7 días`,
  paises: (p: { nombre: string; n: number }[]) => p.slice(0, 4).map((x) => `${x.nombre} ${cifra.format(x.n)}`).join(" · "),
  pieHoy: (hoy: string) => `contra el ${diaSemana.format(comoDia(hoy))} pasado`,
  pieSemana: (pct: number) => `${pct} % de las registradas`,
  pieMes: (adher: number, de30: number) => `Adherencia ${adher} %: una activa del mes viene ${de30} de cada 30 días`,
  pieVuelven: (n: number, de: number) => (de ? `${n} de las ${de} activas de la semana pasada volvieron` : "La semana pasada no vino nadie"),
  piePredicciones: "marcadores guardados, sin Pronos",
  pieLlenaron: (pct: number) => `${pct} % de las activas de la semana`,
  nuevosGrupos: (n: number) => `+${n} ${n === 1 ? "nuevo" : "nuevos"}`,
  pieGrupos: (m: number | null) => (m == null ? "Ningún grupo abierto" : `${m.toLocaleString("es-MX")} personas por grupo en promedio`),
  pieJuegos: (vivas: number, uep: number, fantasy: number) => `${vivas} de ${uep} siguen vivas en Último en pie · ${fantasy} en Fantasy`,
  pieAvisos: (pct: number, ios: number, android: number) => `${pct} % de las registradas · iPhone ${ios} · Android ${android}`,
  barra: (dia: string, texto: string) => `${enDia(dia)} · ${texto}`,
  personas,
  nPredicciones: (n: number) => `${cifra.format(n)} ${n === 1 ? "predicción" : "predicciones"}`,
  nRegistradas: (n: number) => `${cifra.format(n)} registradas`,
  pie: "Sin Pronos, sin cuentas internas ni de revisión y sin las que esperan su borrado. Activa: abrió la app o jugó ese día. Días de Ciudad de México.",
  visitas: (desde: string | null) => (desde ? `Las aperturas de la app se cuentan desde el ${enDia(desde)}; antes, solo quien jugó o abrió con avisos.` : "Las aperturas de la app empiezan a contarse con la próxima actualización; hasta entonces, solo quien jugó o abrió con avisos."),
};
