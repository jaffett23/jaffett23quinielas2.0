/**
 * Campeones de temporada · quién corona y qué ceremonia toca.
 * Gemelo de `coronar_quiniela()` y `mi_ceremonia()` (migración 063): la base corona y entrega
 * las piezas; esto es lo que la app usa para enseñar «si terminara ahora» y para decidir qué
 * paso de la ceremonia sigue. Si cambia una, cambia la otra.
 * Decidido por Braulio el 14 de diciembre de 2026 (docs/etapa-6/decisiones.md §10):
 *   · Hay título con 5 personas en el país o 3 en el grupo (sin Pronos ni cuentas internas, y
 *     con puntos en la temporada).
 *   · Orden: puntos, exactos, resultados, quien envió antes y, al final, quien llegó antes.
 *   · Pronos conserva su lugar en el podio; el título es de la persona mejor colocada.
 *   · Se corona 12 horas después de calificado el último partido de la última ronda.
 *   · Ceremonia: primero el Telón, luego «Tu temporada»; si se la salta, sale una segunda vez.
 */
export const CAMPEONES = { minimoPais: 5, minimoGrupo: 3, esperaHoras: 12, saltosMaximos: 2 } as const;

export type Competidor = {
  usuario: string;
  esIa: boolean;
  interna: boolean;
  puntos: number;
  exactos: number;
  resultados: number;
  /** ISO; null si nunca envió */
  primeraPrediccion: string | null;
  /** ISO, cuando nació la cuenta */
  creado: string;
};

export type LugarPodio = { usuario: string; lugar: number; titulo: boolean; esIa: boolean };

const compite = (c: Competidor) => !c.esIa && !c.interna;

/** El orden de la casa. */
export function ordenCampeones(a: Competidor, b: Competidor): number {
  return (
    b.puntos - a.puntos ||
    b.exactos - a.exactos ||
    b.resultados - a.resultados ||
    (a.primeraPrediccion ?? "9999").localeCompare(b.primeraPrediccion ?? "9999") ||
    a.creado.localeCompare(b.creado)
  );
}

/**
 * El podio de un ámbito (país o grupo) con su título. Vacío si no llega al mínimo.
 * Devuelve los lugares 1 a 3 y, si Pronos está en ellos, también a la persona que se lleva el
 * título aunque vaya cuarta (o más abajo).
 */
export function podioCampeones(gente: Competidor[], minimo: number): LugarPodio[] {
  const con = gente.filter((c) => c.puntos > 0 && (compite(c) || c.esIa));
  if (con.filter(compite).length < minimo) return [];
  const orden = [...con].sort(ordenCampeones);
  const campeon = orden.find(compite)!;
  return orden
    .map((c, i) => ({ usuario: c.usuario, lugar: i + 1, titulo: c === campeon, esIa: c.esIa }))
    .filter((x) => x.lugar <= 3 || x.titulo);
}

/** Desde cuándo se puede coronar: el último partido calificado más la espera. */
export function coronableDesde(ultimoCalificado: string, esperaHoras: number = CAMPEONES.esperaHoras): Date {
  return new Date(new Date(ultimoCalificado).getTime() + esperaHoras * 3_600_000);
}

export type EstadoCeremonia = { telonVisto: boolean; temporadaVista: boolean; saltos: number };
export type PasoCeremonia = "telon" | "temporada" | null;

/** Qué paso de la ceremonia toca al abrir la app. */
export function pasoCeremonia(e: EstadoCeremonia | null): PasoCeremonia {
  if (!e) return "telon";
  if (e.temporadaVista || e.saltos >= CAMPEONES.saltosMaximos) return null;
  return e.telonVisto ? "temporada" : "telon";
}

/** El estado después de un gesto: vio el Telón, terminó «Tu temporada» o se la saltó. */
export function despuesDe(e: EstadoCeremonia | null, que: "telon" | "temporada" | "salto"): EstadoCeremonia {
  const base = e ?? { telonVisto: false, temporadaVista: false, saltos: 0 };
  return {
    telonVisto: true,
    temporadaVista: base.temporadaVista || que === "temporada",
    saltos: Math.min(base.saltos + (que === "salto" ? 1 : 0), CAMPEONES.saltosMaximos),
  };
}
