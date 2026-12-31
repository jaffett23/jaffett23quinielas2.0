/** Los textos del panel. Español de México; el panel no se traduce. */
export const MOTIVO: Record<string, string> = {
  expulsion_injusta: "Reclamo de expulsión", nombre_ofensivo: "Nombre ofensivo", conducta: "Conducta ofensiva", cuenta_falsa: "Cuenta falsa o duplicada",
  sin_invitacion: "Entró sin invitación", imagen: "La imagen del grupo", inactivo: "Inactivo", trampa: "Trampa", otro: "Otro",
};
export const ACCION: Record<string, string> = {
  reporte_atendido: "Atendió un caso", veto_levantado: "Levantó un veto", administracion_retirada: "Retiró la administración de un grupo",
  grupo_archivado: "Archivó un grupo", grupo_reabierto: "Reabrió un grupo", grupo_renombrado: "Renombró un grupo", grupo_a_privado: "Pasó un grupo a privado",
  cuenta_suspendida: "Suspendió una cuenta", cuenta_reactivada: "Reactivó una cuenta",
  tester_marcado: "Marcó a un tester", tester_quitado: "Quitó la marca de tester", cuenta_etiquetada: "Cambió la etiqueta de una cuenta",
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
  pieza_creada: "Creó una pieza de la tienda", pieza_editada: "Editó una pieza de la tienda",
};
export const ERROR: Record<string, string> = {
  falta_motivo: "Escribe el motivo: al menos 10 caracteres.", dias_invalidos: "El veto va de 1 a 90 días.", ya_atendido: "Ese caso ya estaba atendido.", sin_veto: "Ese veto ya estaba levantado.",
  sin_quien_la_reciba: "No hay otro miembro que reciba la administración. Archiva el grupo.", es_admin: "A una cuenta que administra no se le suspende desde aquí.",
  es_ia: "La cuenta de Pronos no se suspende.", pronos_no_es_tester: "Pronos no lleva etiqueta.", etiqueta_invalida: "Esa etiqueta no existe.", plazo_invalido: "El plazo es de 7 días, 30 días o indefinido.", nombre_invalido: "El nombre va de 3 a 40 letras.",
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
  // 078 · la tienda
  clave_invalida: "La clave va de 3 a 30 letras minúsculas, números o guion bajo, y empieza con letra.", clave_repetida: "Ya hay una pieza con esa clave: cambia el nombre.",
  ranura_invalida: "Esa ranura no existe.", rareza_invalida: "La rareza es común, rara o épica (las de logro no cambian).", base_o_dibujo: "Una pieza nueva sale de un recolor o de un archivo, no de los dos.",
  base_invalida: "Solo se recolorea una pieza original de la tienda.", ranura_de_la_base: "El recolor va en la misma ranura que su pieza original.",
  colores_invalidos: "Cambia al menos un color (y como mucho ocho).", colores_sin_base: "Esa pieza no es un recolor.", ya_la_tienen: "Alguien ya la tiene: su dibujo y sus colores ya no cambian.",
  sin_dibujo: "Esa pieza no tiene dibujo propio.", orden_invalido: "El orden va de 0 a 999.", filtro_invalido: "Ese filtro no existe.",
  svg_no_es_svg: "El archivo no es un SVG.", svg_vacio: "El SVG no trae ninguna forma que se pueda dibujar.", svg_muy_grande: "El SVG pesa demasiado: debe quedar en 8 KB ya limpio.",
  svg_demasiadas_formas: "El SVG trae más de 300 formas: simplifícalo.", falta_archivo: "Elige el archivo SVG de la pieza.", sin_colores: "Cambia al menos un color.",
  // 092 · las instrucciones de la prueba de Android
  sin_agregar: "Primero márcala como agregada: antes, el enlace de Google Play no le funciona.", prueba_cerrada: "La prueba cerrada ya no está abierta.",
  sin_correo_configurado: "Faltan RESEND_API_KEY o CORREO_REMITENTE en Vercel: no se envió nada.", correo_no_salio: "Resend no aceptó el correo: no se envió. Inténtalo de nuevo.",
  enviado_sin_anotar: "El correo sí salió, pero no quedó anotado aquí. No lo mandes otra vez.",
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
export const MOVIMIENTO: Record<string, string> = { reto: "Reto", minijuego: "Último hilo", compra_articulo: "Compra en la tienda", compra_articulo_g: "Compra en la tienda", ajuste_admin: "Ajuste a mano" };
export const cifra = new Intl.NumberFormat("es-MX", { useGrouping: "always" } as Intl.NumberFormatOptions);
/** «+40», «−250»: un asiento con su signo. */
export const conSigno = (n: number) => (n > 0 ? `+${cifra.format(n)}` : `−${cifra.format(-n)}`);

/** Coin (051): qué dice cada asiento de su libro y de dónde vino cada compra. */
export const MOVIMIENTO_COIN: Record<string, string> = {
  compra_tienda: "Compra en la tienda", corazon: "Corazón de Último en pie", articulo: "Pieza de Coin", fantasy_cambio: "Cambio extra en Fantasy", reembolso: "Reembolso de la tienda",
  retiro: "Retirado por un reembolso", deuda: "Cobro de lo pendiente", ajuste_admin: "Ajuste a mano",
};
export const TIENDA: Record<string, string> = { apple: "App Store", google: "Google Play" };

// ── Tablero (076, artefacto 67 · A) ─────────────────────────────────────────
const diaSemana = new Intl.DateTimeFormat("es-MX", { weekday: "long", timeZone: "UTC" });
const diaMes = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const diaLargo = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
/** «5 testers · 7 amigos · 4 de familia»: nada si no hay ninguna. */
const etiquetas = (r: { testers?: number; amigos?: number; familia?: number }) =>
  [r.testers ? plural(r.testers, "tester", "testers") : "", r.amigos ? `${cifra.format(r.amigos)} de amigos` : "", r.familia ? `${cifra.format(r.familia)} de familia` : ""].filter(Boolean).join(" · ");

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
  etiquetas,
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

// ── Quien llega (085, docs/etapa-6/decisiones.md §21) ───────────────────────
export const EMBUDO = {
  titulo: "Quien llega",
  lema: (n: number) => (n === 1 ? "1 de cada 10 cuentas nuevas juega el primer día y regresa esa semana" : `${n} de cada 10 cuentas nuevas juegan el primer día y regresan esa semana`),
  sinLema: "Aún no hay una semana completa para saber cuántas juegan y regresan",
  base: (n: number) => `Con ${cifra.format(n)} ${n === 1 ? "cuenta" : "cuentas"} de semanas completas`,
  columnas: ["Llegaron", "Nuevas", "Jugaron", "El primer día", "Volvieron", "Juega y vuelve", "Otra jornada", "Con gente", "Otro juego"],
  etiquetas,
  semana: (d: string) => `Semana del ${enDia(d)}`,
  enCurso: "en curso",
  nadie: "Sin cuentas nuevas en ocho semanas.",
  pie: "El primer día: tres marcadores, una elección o una plantilla en sus primeras 24 horas. Volvieron: abrieron la app en los 7 días siguientes. Sin quien viene de la v1.",
  sinVisitas: (d: string) => `De quien llegó antes de la semana del ${enDia(d)} no se sabe si volvió.`,
  pasos: "Paso a paso · 28 días",
  piePasos: (d: string | null) => (d ? `Teléfonos, no cuentas: cada uno suma una vez por paso. Desde el ${enDia(d)}. Con Google o Apple no hay correo ni código.` : "Empieza a contarse con la próxima actualización de la app."),
  paso: {
    acceso_visto: "Vio el acceso", registro_abierto: "Abrió el registro", correo_enviado: "Puso su correo", codigo_confirmado: "Confirmó el código", perfil_creado: "Creó su cuenta",
    puerta_quiniela: "Tocó un partido", primeros_tres: "Guardó los primeros", puerta_uep: "Eligió Último en pie", puerta_fantasy: "Eligió Fantasy",
    avisos_abrir_si: "Avisos al abrir: sí", avisos_abrir_no: "Avisos al abrir: no", avisos_jornada_si: "Avisos con la jornada llena: sí", avisos_jornada_no: "Avisos con la jornada llena: no",
    recibo: "Vio su primer resultado", ver_todo: "Tocó «Ver todo»",
  } as Record<string, string>,
};

// ── Minijuegos (090) ────────────────────────────────────────────────────────
/** 45 s · 12 min · 3 h 20 min */
export const tiempo = (s: number) => {
  if (Math.round(s) < 60) return `${Math.round(s)} s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${cifra.format(Math.floor(m / 60))} h${m % 60 ? ` ${m % 60} min` : ""}`;
};
export const MINIJUEGOS = {
  titulo: "Último hilo · 7 días",
  personas: "Jugaron", partidas: "Partidas", tiempo: "Tiempo jugado",
  nPersonas: (n: number) => (n === 1 ? "1 persona" : `${cifra.format(n)} personas`),
  piePersonas: (hoy: number) => `Hoy: ${cifra.format(hoy)}`,
  piePartidas: (porPersona: string) => `${porPersona} por persona`,
  pieTiempo: (mediana: number) => `La mitad jugó más de ${tiempo(mediana)}`,
  nadie: "Nadie ha jugado en 7 días.",
  gente: "Jugaron · 7 días",
  nPartidas: (n: number) => (n === 1 ? "1 partida" : `${cifra.format(n)} partidas`),
  primeras: (n: number, de: number) => `${cifra.format(n)} de ${cifra.format(de)}`,
  falta: "Falta aplicar la 096 en la base.",
  columnas: ["Modo", "Jugaron", "Partidas", "Terminadas", "Tiempo", "Por partida"],
  modo: { mira: "Elige y mira", mueve: "Tú la mueves", tiros: "Tres tiros" } as Record<string, string>,
  pie: (d: string | null) => (d ? `Desde el ${enDia(d)}. El tiempo cuenta solo durante la partida.` : "Empieza a contarse con la primera partida."),
};

// ── Seis mejoras del panel (078, artefacto 69, elegido el 18 dic 2026) ──────
const plural = (n: number, uno: string, varios: string) => `${cifra.format(n)} ${n === 1 ? uno : varios}`;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dolares = (n: number) => usd.format(n);
export const tokens = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} M` : n >= 1_000 ? `${Math.round(n / 1_000)} k` : cifra.format(n));

/** La campana (1 · B «El globo»): reportes y reclamos en magenta, Salud en ámbar. */
export const CAMPANA = {
  boton: (casos: number, salud: number, android = 0) => (casos + salud + android === 0 ? "Pendientes: nada"
    : `Pendientes: ${[plural(casos, "caso", "casos"), ...(android ? [`${plural(android, "persona", "personas")} por agregar en Android`] : []), `${plural(salud, "aviso", "avisos")} de Salud`].join(", ")}`),
  android: (usuario: string) => `${usuario} quiere entrar a la prueba de Android`,
  abrirAndroid: "Agregar en Android",
  nada: "Nada pendiente",
  bandeja: "Abrir la bandeja",
  salud: "Abrir Salud",
  vence: (iso: string, ahora = Date.now()) => {
    const h = Math.round((Date.parse(iso) - ahora) / 3_600_000);
    return h <= 0 ? "Vencido" : h < 24 ? `Vence en ${h} h` : `Vence en ${Math.round(h / 24)} d`;
  },
  caso: (motivo: string, de: string | null, contra: string | null, grupo: string | null) => ({
    titulo: MOTIVO[motivo] ?? motivo,
    detalle: `${de ?? "Alguien"} → ${contra ?? (grupo ? `el grupo ${grupo}` : "—")}`,
  }),
  pronos: (gastado: number, tope: number) => `Pronos lleva ${dolares(gastado)} de ${dolares(tope)} este mes`,
  pronosPie: "Al llegar al tope, su voz se calla hasta el día 1.",
  mas: (n: number, de: number) => `${n} de ${de}`,
  desde: (iso: string, ahora = Date.now()) => haceMin(iso, ahora).replace(/^hace /, ""),
};

/** Cuentas (2 · B «Tarjetas»): los filtros son los mismos cortes del tablero. */
export const FILTRO_CUENTAS: [string, string][] = [
  ["todas", "Todas"], ["r:tester", "Testers"], ["r:amigo", "Amigos"], ["r:familia", "Familia"], ["nuevas_7", "Nuevas · 7 días"], ["activas_hoy", "Activas hoy"], ["activas_7", "Activas · 7 días"], ["activas_30", "Activas · 30 días"],
  ["no_volvieron", "No volvieron"], ["sin_llenar", "Activas sin llenar"], ["uep", "Último en pie"], ["fantasy", "Fantasy"], ["sin_avisos", "Sin avisos"],
  ["suspendidas", "Suspendidas"], ["borrandose", "Borrándose"],
];
export const ORDEN_CUENTAS: [string, string][] = [["ultima", "Última vez"], ["alta", "Alta"], ["predicciones", "Predicciones · 30 días"], ["usuario", "Usuario"]];

/** De cada tarjeta del tablero a su lista (3 · A «El cajón», D4). Grupos va directo a su página. */
export const CAJON: Record<string, { filtro: string; titulo: string; otro?: { filtro: string; titulo: string } }> = {
  registradas: { filtro: "todas", titulo: "Registradas" },
  hoy: { filtro: "activas_hoy", titulo: "Activas hoy" },
  semana: { filtro: "activas_7", titulo: "Activas · 7 días" },
  mes: { filtro: "activas_30", titulo: "Activas · 30 días" },
  vuelven: { filtro: "no_volvieron", titulo: "No volvieron esta semana" },
  predicciones: { filtro: "sin_llenar", titulo: "Activas que no llenaron" },
  llenaron: { filtro: "sin_llenar", titulo: "Activas que no llenaron" },
  juegos: { filtro: "uep", titulo: "Último en pie", otro: { filtro: "fantasy", titulo: "Fantasy" } },
  avisos: { filtro: "sin_avisos", titulo: "Sin avisos" },
};

export const CUENTAS = {
  titulo: "Cuentas",
  buscar: "Usuario o correo", buscarBoton: "Buscar", ordenar: "Ordenar", aplicar: "Aplicar",
  cerrar: "Cerrar", enCuentas: "Abrir en Cuentas", nadie: "Nadie en esta lista.",
  personas: (n: number) => plural(n, "persona", "personas"),
  ultima: (iso: string | null) => haceMin(iso),
  predicciones: (n: number) => plural(n, "predicción", "predicciones"),
  grupos: (n: number) => plural(n, "grupo", "grupos"),
  pagina: (p: number, de: number) => `Página ${p} de ${de}`,
  anterior: "← Anterior", siguiente: "Siguiente →",
  ia: "IA", interna: "Interna", persona: "Persona", tipo: "Etiqueta de la cuenta",
  etiqueta: { tester: "Tester", amigo: "Amigos", familia: "Familia" },
  sinEtiqueta: (n: number) => `${cifra.format(n)} sin etiqueta`, sinAvisos: "Sin avisos", suspendida: "Suspendida", borrandose: "Borrándose",
};

/** De dónde llegó una cuenta: las redes y, en las que tienen varios enlaces (docs/etapa-6/73), cuál. */
export const LLEGADA = {
  porCual: "Llegó por", opcion: (nombre: string, n: number) => `${nombre} (${cifra.format(n)})`,
  redes: {
    ig: "Instagram", fb: "Facebook", tt: "TikTok", wa: "WhatsApp", yt: "YouTube", pauta: "Anuncios", inv: "Invitación", qr: "Código QR",
    directo: "Sin enlace", "app-iphone": "App de iPhone", "app-android": "App de Android", "version-anterior": "Versión anterior",
    tester: "Testers", amigo: "Amigos", familia: "Familia", "sin-dato": "Sin dato",
  } as Record<string, string>,
  enlaces: {
    ig: "perfil", igh: "historia", "igh-personal": "tu historia", fb: "página", fbg: "grupos de aficionados", "fb-personal": "tu cuenta", wa: "chats", wac: "canal",
  } as Record<string, string>,
};

/** Lo que gasta Pronos (6 · A, en Salud). Precios por millón de tokens, en dólares. */
export const PRONOS_CONSUMO = {
  titulo: "Voz de Pronos · este mes",
  de: (gastado: number, tope: number) => `${dolares(gastado)} de ${dolares(tope)}`,
  llamadas: (n: number) => plural(n, "llamada", "llamadas"),
  entrada: "Entrada", salida: "Salida", cache: "Caché",
  callada: "Llegó al tope: hasta el día 1 escribe con su plantilla.",
  sinDatos: "Aún no hay llamadas anotadas: se cuentan desde la próxima corrida de Pronos.",
  dia: (d: string, costo: number) => `${enDia(d)} · ${dolares(costo)}`,
  usos: { razones: "Razones", resumen: "Resúmenes" } as Record<string, string>,
  ultimas: "Últimas llamadas",
  precio: (p: { entrada: number; salida: number }) => `${dolares(p.entrada)} / ${dolares(p.salida)} por millón`,
};

/** El taller de la tienda (5 · A «Ficha con vista previa», D6–D7). */
export const TALLER = {
  nueva: "Pieza nueva", recolor: "Recolor de una pieza", archivo: "Desde un archivo SVG",
  hechaDe: "Pieza original", color: (i: number) => `Color ${i + 1}`, original: "Original",
  nombre: "Nombre", nombreEn: "Nombre en inglés", rareza: "Rareza", precio: "Precio en Chispas", orden: "Orden en su ranura (0–999)",
  ranura: "Ranura", capa: "Capa", ancla: "Se mueve con", archivoCampo: "Archivo SVG (120 × 120)",
  crear: "Crear apagada", guardar: "Guardar cambios", plantilla: "Descargar la plantilla",
  capas: { del: "Delante", det: "Detrás", fon: "Fondo" } as Record<string, string>,
  anclas: { cabeza: "La cabeza", mano_der: "La mano derecha", mano_izq: "La mano izquierda", fijo: "Nada (fija)" } as Record<string, string>,
  bloqueada: "Alguien ya la tiene: el dibujo y los colores quedan fijos.",
  nueva_hecha: "Pieza creada, apagada. Revísala y enciéndela cuando esté lista.",
  editada: "Pieza guardada.",
  editar: "Editar la pieza",
  delPanel: "Del panel",
  elementos: (n: number) => plural(n, "forma", "formas"),
};
