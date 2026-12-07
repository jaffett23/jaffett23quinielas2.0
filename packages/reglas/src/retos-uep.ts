/**
 * «De visita», el reto de Último en pie (Etapa 6, tema 2; decidido por Braulio el 7 de
 * diciembre de 2026): elige a un visitante y sobrevive. 15 Chispas por jornada.
 *
 * La base resuelve y paga (`resolver_retos`, 048); esta regla dice lo mismo para que la app
 * enseñe el estado sin esperar a la base, y la prueba fija los casos (retos-uep.test.ts):
 *   · Visitante que gana → logrado. Visitante que empata o pierde → perdido.
 *   · Elegir a un local lo pierde CUANDO EMPIEZA TU PARTIDO (antes aún se puede cambiar).
 *   · Sin elección (o con la elección anulada por un aplazado) se pierde al cerrar la jornada.
 *   · Los espectadores cobran igual: la regla no mira si eres oficial.
 */
export type EstadoReto = "abierto" | "logrado" | "perdido";

export type EleccionReto = {
  equipoId: number;
  localId: number;
  visitanteId: number;
  iniciaEn: string;
  estatus: string;
  resultado: "gano" | "fallo" | null;
  anulada?: boolean;
};

export function esDeVisita(e: Pick<EleccionReto, "equipoId" | "visitanteId">): boolean {
  return e.equipoId === e.visitanteId;
}

/** Ya empezó: por el estatus o por el reloj (el cierre es la hora de inicio). */
function empezo(e: EleccionReto, ahora: number): boolean {
  if (e.estatus === "en_curso" || e.estatus === "final") return true;
  if (e.estatus === "cancelado" || e.estatus === "pospuesto") return false;
  const ms = Date.parse(e.iniciaEn);
  return Number.isFinite(ms) && ms <= ahora;
}

export function estadoDeVisita(eleccion: EleccionReto | null, jornadaCerrada: boolean, ahora: number): EstadoReto {
  if (!eleccion || eleccion.anulada) return jornadaCerrada ? "perdido" : "abierto";
  if (!esDeVisita(eleccion)) return empezo(eleccion, ahora) || jornadaCerrada ? "perdido" : "abierto";
  if (eleccion.resultado === "gano") return "logrado";
  if (eleccion.resultado === "fallo") return "perdido";
  return "abierto";
}

/**
 * La ficha de un visitante en la pestaña «Elegir» (variante B): «+15» en los visitantes que
 * aún puedes elegir, verde con la Chispa en el tuyo si cobró, y nada en los locales ni cuando
 * el reto ya no se puede cumplir (elegiste a un local, o se perdió).
 */
export type FichaVisita = "mas" | "cobrado" | null;

export function fichaDeVisita(p: { estado: EstadoReto | null; esVisitante: boolean; esMio: boolean; libre: boolean; eligioLocal: boolean }): FichaVisita {
  if (!p.estado || !p.esVisitante) return null;
  if (p.estado === "logrado") return p.esMio ? "cobrado" : null;
  if (p.estado === "perdido" || p.eligioLocal) return null;
  return p.esMio || p.libre ? "mas" : null;
}

/** Cómo va tu visitante mientras se juega: el mismo semáforo de En vivo. */
export function marchaDeVisita(golesMios: number | null, golesSuyos: number | null): "gana" | "empata" | "pierde" | null {
  if (golesMios == null || golesSuyos == null) return null;
  return golesMios > golesSuyos ? "gana" : golesMios === golesSuyos ? "empata" : "pierde";
}
