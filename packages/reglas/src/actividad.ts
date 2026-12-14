/**
 * El partido fuera de la app: Live Activity en iOS y notificación fija en Android.
 * Decidido por Braulio el 7 y el 8 de diciembre de 2026 (docs/etapa-6/48-widgets-paso-1.md,
 * 49-widgets.html y decisiones.md §4).
 *
 * Tres preguntas, puras, para que el servidor no se equivoque:
 *   1. ¿Qué partido lleva cada aparato? Uno a la vez. Un partido de tu Último en pie en juego
 *      gana el turno a la quiniela (D2). En la quiniela: uno de tus equipos primero, luego el
 *      que más puntos tiene vivos para ti, luego el que empezó primero. Lo que ya se lleva se
 *      respeta mientras siga en juego, salvo que entre Último en pie.
 *      Fantasy (decidido por Braulio el 8 de diciembre de 2026, 18:15 de CDMX, artefacto 52): tu
 *      jornada de Fantasy toma el turno mientras juega su liga (la Liga MX) y tienes plantilla,
 *      porque su total ya cuenta esos partidos. La quiniela lo recupera con un partido en juego
 *      de OTRA liga que llenaste, y Último en pie lo sigue ganando.
 *   2. ¿Qué se enseña? Las props de la tarjeta: marcador, reloj, tu marcador, tus puntos si
 *      terminara ahora y sus tres casillas; en Último en pie, cómo va tu equipo y tus vidas.
 *   3. ¿Se manda? Solo si cambió lo que se ve, o si el reloj del teléfono se desfasó más de un
 *      minuto (D6: se consulta cada 30 segundos, pero a Apple solo va lo que cambia).
 */
import { calificar, type Lado } from "./calificacion.ts";

export type EquipoActividad = {
  abrev: string; c1: string | null; c2: string | null; patron: string | null;
  /** El nombre corto («Lecce», «Real Madrid»): lo manda actividades_candidatas desde la 064. */
  nombre?: string | null;
};
export type Deporte = "futbol" | "americano";
export type EstatusPartido = "programado" | "en_curso" | "final" | "pospuesto" | "cancelado";

/** Lo que Postgres da de cada partido candidato de una persona. */
export type PartidoActividad = {
  partido_id: number;
  liga: string;
  deporte: Deporte;
  inicia_en: string;
  estatus: EstatusPartido;
  goles_local: number | null;
  goles_visitante: number | null;
  penales: Lado | null;
  minuto: string | null;
  local: EquipoActividad;
  visitante: EquipoActividad;
  /** Tu marcador, si llenaste ese partido. */
  mi_local: number | null;
  mi_visitante: number | null;
  /** Juega uno de tus equipos favoritos. */
  favorito: boolean;
  /** Tu elección de Último en pie está en este partido, y de qué lado. */
  uep: Lado | null;
  /** Tus vidas de Último en pie en esa edición (con las compradas), si hay elección. */
  vidas: number | null;
};

/** Lo que sigue un partido. */
export type TipoPartido = "quiniela" | "uep";
export type Tipo = TipoPartido | "fantasy";
/** En Fantasy, `partido_id` es el id de la jornada: lo que sigue la tarjeta. */
export type Turno = { partido_id: number; tipo: Tipo };

/** Tu jornada de Fantasy para la tarjeta (actividades_candidatas, 056). Puntos ya con el capitán doble. */
export type FantasyActividad = {
  jornada_id: number; liga: string; numero: number; puntos: number;
  /** Algún partido de la jornada está en juego. */
  en_juego: boolean;
  /** De tu once: jugando ahora, por jugar y los que ya terminaron. */
  jugando: number; por_jugar: number; hechos: number;
  capitan: (EquipoActividad & { nombre: string; puntos: number }) | null;
  /** Lo último que sumó (o restó) uno de tu once. */
  evento: { nombre: string; puntos: number; motivo: string } | null;
  cerrada: boolean;
  /** Al cerrar la jornada: los retos y cuánto subió tu presupuesto. */
  retos: { seis_titulares: number; mas_de_25: number; muro_o_goleada: number; juego_limpio: number; total: number } | null;
  sube: number;
};

const enJuego = (p: PartidoActividad) => p.estatus === "en_curso";
const tienePrediccion = (p: PartidoActividad) => p.mi_local != null && p.mi_visitante != null;

/** Puntos que aún puedes sumar: los marcadores solo suben, el resultado puede cambiar. */
export function puntosVivos(p: Pick<PartidoActividad, "goles_local" | "goles_visitante" | "mi_local" | "mi_visitante">): number {
  if (p.mi_local == null || p.mi_visitante == null) return 0;
  const gl = p.goles_local ?? 0, gv = p.goles_visitante ?? 0;
  return (gl <= p.mi_local ? 1 : 0) + (gv <= p.mi_visitante ? 1 : 0) + 1;
}

const porInicio = (a: PartidoActividad, b: PartidoActividad) => Date.parse(a.inicia_en) - Date.parse(b.inicia_en) || a.partido_id - b.partido_id;

/** El turno de un aparato. `actual` es lo que ya lleva, si lleva algo. */
export function elegirTurno(partidos: PartidoActividad[], actual?: Turno | null, fantasy?: FantasyActividad | null): Turno | null {
  const vivos = partidos.filter(enJuego);
  const uep = vivos.filter((p) => p.uep != null).sort(porInicio)[0];
  if (uep) {
    if (actual?.tipo === "uep" && vivos.some((p) => p.partido_id === actual.partido_id && p.uep != null)) return actual;
    return { partido_id: uep.partido_id, tipo: "uep" };
  }
  // Con Fantasy en juego, en la quiniela solo cuentan los partidos de otras ligas.
  const conFantasy = !!fantasy?.en_juego;
  const llenos = vivos.filter((p) => tienePrediccion(p) && (!conFantasy || p.liga !== fantasy!.liga));
  if (actual?.tipo === "quiniela" && llenos.some((p) => p.partido_id === actual.partido_id)) return actual;
  const quiniela = llenos.sort((a, b) =>
    Number(b.favorito) - Number(a.favorito) || puntosVivos(b) - puntosVivos(a) || porInicio(a, b))[0];
  if (quiniela) return { partido_id: quiniela.partido_id, tipo: "quiniela" };
  return conFantasy ? { partido_id: fantasy!.jornada_id, tipo: "fantasy" } : null;
}

// ── El reloj ────────────────────────────────────────────────────────────────

export type Reloj = {
  /** Lo que se lee cuando el reloj no corre: «MT», «Final», «Q2 08:31»… */
  texto: string;
  /** Desde cuándo cuenta el teléfono (ms UTC), si corre. El `Text` con `timer` hace el resto. */
  desde: number | null;
  /**
   * Hasta qué minuto corre el reloj del teléfono: 45, 90, 105 o 120. Ahí se detiene y el añadido
   * se lee aparte («45:00 +2»), para que nunca pase de 90 ni se corte en la Isla («100:…»).
   * Decidido por Braulio el 14 de diciembre de 2026 (artefacto 60: «el reloj con todo y segundos»).
   */
  tope?: number | null;
  /** El añadido como lo da el proveedor («+2»), o null. */
  anadido?: string | null;
};

/**
 * El futbol corre de corrido: con «38'» consultado ahora, el reloj arrancó hace 38 minutos y
 * medio (el proveedor da minutos enteros; el medio minuto centra el error). «45+2'» cuenta como
 * 47. En la NFL el reloj se detiene a cada rato: se enseña tal cual, quieto.
 */
export function relojDe(p: Pick<PartidoActividad, "deporte" | "estatus" | "minuto">, consultadoEn: number): Reloj {
  if (p.estatus === "final") return { texto: "Final", desde: null };
  if (p.estatus !== "en_curso") return { texto: "", desde: null };
  if (p.deporte === "americano") return { texto: p.minuto ?? "", desde: null };
  const m = p.minuto?.match(/^(\d+)(?:\+(\d+))?'$/);
  if (!m) return { texto: p.minuto ?? "", desde: null };
  const base = Number(m[1]);
  const minutos = base + Number(m[2] ?? 0);
  const tope = base <= 45 ? 45 : base <= 90 ? 90 : base <= 105 ? 105 : 120;
  // El texto respeta el añadido como lo da el proveedor: «90+4'», no «94'» (8 dic 2026).
  return { texto: m[2] ? `${m[1]}+${m[2]}'` : `${m[1]}'`, desde: consultadoEn - minutos * 60_000 - 30_000, tope, anadido: m[2] ? `+${m[2]}` : null };
}

// ── Lo que se enseña ────────────────────────────────────────────────────────

export type PropsQuiniela = {
  tipo: "quiniela";
  partido_id: number;
  liga: string;
  local: EquipoActividad;
  visitante: EquipoActividad;
  gl: number;
  gv: number;
  reloj: Reloj;
  tu: [number, number];
  /** Si terminara ahora. */
  puntos: number;
  /** Local, visitante y resultado. */
  casillas: [boolean, boolean, boolean];
  final: boolean;
};

export type EstadoUep = "gana" | "empata" | "pierde" | "sigue" | "cae";
export type PropsUep = {
  tipo: "uep";
  partido_id: number;
  liga: string;
  local: EquipoActividad;
  visitante: EquipoActividad;
  lado: Lado;
  gl: number;
  gv: number;
  reloj: Reloj;
  estado: EstadoUep;
  vidas: number;
  /** Un corazón en juego: va empatando o perdiendo. */
  riesgo: boolean;
  final: boolean;
};

/** La tarjeta de Fantasy (artefacto 52: tarjeta A, Isla y reloj con el anillo de B). */
export type PropsFantasy = {
  tipo: "fantasy";
  /** El id de la jornada. */
  partido_id: number;
  liga: string;
  jornada: number;
  puntos: number;
  jugando: number;
  por_jugar: number;
  hechos: number;
  capitan: FantasyActividad["capitan"];
  evento: FantasyActividad["evento"];
  /** Los retos logrados de la jornada, por nombre de regla, y cuánto subió el presupuesto. */
  retos: (keyof Omit<NonNullable<FantasyActividad["retos"]>, "total">)[];
  sube: number;
  /** Sin reloj: Fantasy no tiene minuto. Se deja para que la huella sea la misma para todas. */
  reloj: Reloj;
  /** No queda nadie en juego (terminó el día o la jornada). */
  final: boolean;
};

export type PropsPartido = PropsQuiniela | PropsUep;
export type Props = PropsPartido | PropsFantasy;

export function propsFantasy(f: FantasyActividad): PropsFantasy {
  const retos = f.cerrada && f.retos
    ? (["seis_titulares", "mas_de_25", "muro_o_goleada", "juego_limpio"] as const).filter((k) => (f.retos![k] ?? 0) > 0)
    : [];
  return {
    tipo: "fantasy", partido_id: f.jornada_id, liga: f.liga, jornada: f.numero, puntos: f.puntos,
    jugando: f.jugando, por_jugar: f.por_jugar, hechos: f.hechos, capitan: f.capitan, evento: f.evento,
    retos, sube: f.cerrada ? f.sube : 0, reloj: { texto: "", desde: null }, final: !f.en_juego,
  };
}

export function propsDe(p: PartidoActividad, tipo: TipoPartido, consultadoEn: number): PropsPartido {
  const gl = p.goles_local ?? 0, gv = p.goles_visitante ?? 0;
  const final = p.estatus === "final";
  const reloj = relojDe(p, consultadoEn);
  const comun = { partido_id: p.partido_id, liga: p.liga, local: p.local, visitante: p.visitante, gl, gv, reloj, final };
  if (tipo === "uep" && p.uep) {
    const mios = p.uep === "local" ? gl : gv, suyos = p.uep === "local" ? gv : gl;
    // Con penales el partido quedó empatado: para Último en pie, un empate cuesta.
    const estado: EstadoUep = final ? (mios > suyos ? "sigue" : "cae") : mios > suyos ? "gana" : mios === suyos ? "empata" : "pierde";
    return { tipo: "uep", ...comun, lado: p.uep, estado, vidas: p.vidas ?? 0, riesgo: estado === "empata" || estado === "pierde" };
  }
  const pl = p.mi_local ?? 0, pv = p.mi_visitante ?? 0;
  const d = calificar(gl, gv, pl, pv, final ? p.penales : null);
  return { tipo: "quiniela", ...comun, tu: [pl, pv], puntos: d.total, casillas: [d.local === 1, d.visitante === 1, d.resultado === 1] };
}

// ── Cuándo se manda ─────────────────────────────────────────────────────────

/**
 * Todo lo que se ve, menos el arranque del reloj (que se mira aparte, con tolerancia).
 * `conMinuto`: Android no tiene un reloj que corra solo en la notificación (iOS sí, el `Text` con
 * `timer`), así que allí el minuto es parte de lo que se ve y cada minuto nuevo se manda.
 */
export function huella(props: Props, conMinuto = false): string {
  const { reloj, ...resto } = props;
  // Con el reloj corriendo en el teléfono, lo que se ve cambia al cambiar de tope (otro tiempo)
  // o de añadido, no con cada minuto.
  const corre = reloj.tope == null ? "corre" : `corre:${reloj.tope}:${reloj.anadido ?? ""}`;
  return JSON.stringify({ ...resto, reloj: conMinuto || (reloj.texto && reloj.desde == null) ? reloj.texto : reloj.desde == null ? "" : corre });
}

export type Enviado = { huella: string; desde: number | null } | null;

/**
 * Afina el arranque del reloj con cada lectura. Una lectura («38'» consultado en t) solo dice que
 * el reloj arrancó entre t−39 y t−38 minutos: `relojDe` da el centro de esa ventana (±30 s). En vez
 * de saltar al centro en cada envío (el reloj brincaría hasta 30 s para atrás o adelante), se
 * conserva el arranque anterior y solo se recorre lo justo para caber en la ventana nueva. Cuando
 * el proveedor cambia de minuto entre dos pasadas (cada 30 s), la ventana pisa el borde y el reloj
 * queda a menos de 30 s del real, sin brincos. Un medio tiempo o un desfase grande lo lleva al
 * borde más cercano. Pedido por Braulio el 14 de diciembre de 2026: «que esté lo más actualizado a
 * lo real posible».
 */
export function afinarDesde(previo: number | null, lectura: number | null): number | null {
  if (lectura == null || previo == null) return lectura;
  return Math.min(Math.max(previo, lectura - 30_000), lectura + 30_000);
}

/** El reloj del teléfono puede ir hasta un minuto desfasado antes de corregirlo. */
export const DESFASE_MAX_MS = 60_000;

export function debeMandar(previo: Enviado, props: Props, conMinuto = false): boolean {
  if (!previo) return true;
  if (previo.huella !== huella(props, conMinuto)) return true;
  if (props.reloj.desde == null || previo.desde == null) return false;
  return Math.abs(props.reloj.desde - previo.desde) > DESFASE_MAX_MS;
}

/**
 * Prioridad de APNs: 10 para lo que no puede esperar (un gol, el final, el arranque); 5 para lo
 * demás, que no gasta del presupuesto que Apple da a cada actividad.
 */
export function prioridad(previo: Enviado, props: Props): 5 | 10 {
  if (!previo || props.final) return 10;
  try {
    const antes = JSON.parse(previo.huella) as { gl?: number; gv?: number; puntos?: number };
    // En Fantasy, lo que no puede esperar es que cambie tu total.
    if (props.tipo === "fantasy") return antes.puntos !== props.puntos ? 10 : 5;
    return antes.gl !== props.gl || antes.gv !== props.gv ? 10 : 5;
  } catch {
    return 10;
  }
}

/**
 * Apple exige un aviso para arrancar una actividad desde el servidor. Solo cifras, como todos
 * los avisos de la casa; la voz se queda en la app.
 */
export function avisoArranque(props: Props, idioma: "es" | "en"): { titulo: string; cuerpo: string } {
  if (props.tipo === "fantasy") {
    return { titulo: `Fantasy · J${props.jornada}`, cuerpo: idioma === "en" ? `${props.puntos} pts · ${props.jugando} playing` : `${props.puntos} pts · ${props.jugando} jugando` };
  }
  const titulo = `${props.local.abrev} ${props.gl}–${props.gv} ${props.visitante.abrev}`;
  if (props.tipo === "uep") {
    const equipo = props.lado === "local" ? props.local.abrev : props.visitante.abrev;
    return { titulo, cuerpo: idioma === "en" ? `Last one standing · ${equipo} · ${props.vidas} ♥` : `Último en pie · ${equipo} · ${props.vidas} ♥` };
  }
  return { titulo, cuerpo: idioma === "en" ? `You ${props.tu[0]}–${props.tu[1]}` : `Tú ${props.tu[0]}–${props.tu[1]}` };
}
