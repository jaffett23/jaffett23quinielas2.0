/**
 * JAFFETT23 · La previa de un partido
 * ---------------------------------------------------------------------------
 * Dos cosas puras:
 *
 * 1. El TITULAR de la previa. Sale de los tres porcentajes del proveedor y de
 *    nada más: no opinamos, redondeamos. Dice «favorito» solo si un equipo gana
 *    en la mitad o más de los escenarios; «llega mejor» si le saca diez puntos
 *    o más al otro; si no, es un partido parejo. Los porcentajes del proveedor
 *    vienen redondeados y nadie ha medido cuánto aciertan: por eso la pantalla
 *    siempre dice de quién son.
 *
 * 2. El MOTIVO de una baja, que llega en inglés («Knee Injury», «Red Card»).
 *    Se traduce por partes; lo que no se reconoce se queda como llegó.
 */
export type TitularPrevia =
  | { tipo: "favorito" | "mejor"; lado: "local" | "visitante"; de10: number }
  | { tipo: "parejo" };

export function titularPrevia(p: { local: number; empate: number; visitante: number }): TitularPrevia {
  const lado = p.local >= p.visitante ? "local" : "visitante";
  const gana = Math.max(p.local, p.visitante), diferencia = Math.abs(p.local - p.visitante);
  if (gana >= 50) return { tipo: "favorito", lado, de10: Math.round(gana / 10) };
  if (diferencia >= 10) return { tipo: "mejor", lado, de10: Math.round((gana + p.empate) / 10) };
  return { tipo: "parejo" };
}

const PARTES: Record<string, string> = {
  knee: "rodilla", ankle: "tobillo", hamstring: "isquiotibial", thigh: "muslo", calf: "pantorrilla", groin: "ingle", foot: "pie", back: "espalda",
  shoulder: "hombro", hip: "cadera", muscle: "muscular", achilles: "tendón de Aquiles", head: "cabeza", hand: "mano", wrist: "muñeca", arm: "brazo",
  leg: "pierna", toe: "dedo del pie", rib: "costilla", neck: "cuello", elbow: "codo", adductor: "aductor", abdominal: "abdominal", "cruciate ligament": "ligamento cruzado",
  ligament: "ligamento", meniscus: "menisco", metatarsal: "metatarso",
};
const FIJOS: Record<string, string> = {
  injury: "Lesión", "red card": "Tarjeta roja", "yellow cards": "Acumulación de amarillas", suspended: "Suspendido", suspension: "Suspendido",
  illness: "Enfermedad", knock: "Golpe", "coach's decision": "Decisión técnica", "lack of match fitness": "Falta de ritmo", "personal reasons": "Motivos personales",
  "national selection": "Con su selección", rest: "Descanso", inactive: "Inactivo", concussion: "Conmoción", "broken leg": "Fractura de pierna", fitness: "Falta de ritmo",
};

export function traducirMotivoBaja(motivo: string | null): string | null {
  if (!motivo) return motivo;
  const m = motivo.trim().toLowerCase();
  if (FIJOS[m]) return FIJOS[m]!;
  const parte = m.match(/^(.+?) (injury|problems?|strain|surgery)$/);
  if (parte && PARTES[parte[1]!]) {
    const p = PARTES[parte[1]!]!;
    if (parte[2] === "surgery") return `Cirugía de ${p}`;
    return p === "muscular" || p === "abdominal" ? `Lesión ${p}` : `Lesión de ${p}`;
  }
  return motivo;
}
