/**
 * Las bajas de la NFL. API-Sports las da por equipo y en texto libre en inglés
 * (`/injuries?team=N`), sin decir a qué partido van: aquí se leen por partes, se
 * decide cuáles son del partido y se traduce la zona del cuerpo.
 *
 * Lo que se midió (docs/proveedores/nfl-bajas.md, 7 de diciembre de 2026):
 * - `status` trae la designación (I.L., Sidelined, Questionable, PUP, NFI) salvo en
 *   los inactivos del día del partido, donde trae la zona del cuerpo.
 * - `description` sigue un patrón estable: zona, práctica, designación,
 *   «Week N vs./at rival» y «Expected Return - Week M».
 * - Una respuesta mezcla semanas y trae basura de otras temporadas.
 *
 * Decidido por Braulio el 7 de diciembre de 2026 (docs/etapa-6/decisiones.md):
 * los inactivos por decisión técnica cuentan como baja; la lista de lesionados
 * (I.L., PUP, NFI) no se enseña.
 */

/** Un registro tal como lo manda el proveedor. */
export type BajaNflApi = {
  player: { id: number | null; name: string | null };
  date: string | null;
  status: string | null;
  description: string | null;
};

export type TipoBajaNfl = "fuera" | "duda" | "inactivo" | "tecnica" | "lista";

/** Lo que se guarda en el partido. La zona va en inglés: la traduce quien la pinta. */
export type BajaNfl = {
  jugador: string;
  id: number | null;
  pos: string | null;
  tipo: Exclude<TipoBajaNfl, "lista">;
  zona: string | null;
  regreso: number | null;
  /** 2 = entrenó completo, 1 = limitado. */
  practica: 1 | 2 | null;
  dia: string | null;
};

export type BajaNflLeida = Omit<BajaNfl, "tipo" | "pos"> & { tipo: TipoBajaNfl; semana: number | null; fecha: string | null };

const decodificar = (s: string) => s.replace(/&apos;|&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
const SIN_ZONA = /^(coach's decision|undisclosed|not injury related)$/i;

/** Un registro, leído por partes. Lo que no se reconoce queda como «fuera» con su texto. */
export function leerBajaNfl(r: BajaNflApi): BajaNflLeida {
  const d = decodificar(r.description ?? ""), s = decodificar(r.status ?? "");
  const semana = Number(d.match(/\bfor Week (\d+)/)?.[1] ?? NaN);
  const regreso = Number(d.match(/Expected Return - Week (\d+)/)?.[1] ?? NaN);
  const pr = d.match(/(Full|Limited) Practice on (\w+)/);
  let tipo: TipoBajaNfl, zona: string | null;
  if (/^I\.L\./.test(d) || /^I\.L\.$/.test(s)) { tipo = "lista"; zona = d.replace(/^I\.L\.\s*-?\s*/, "") || null; }
  else if (/Physically Unable to Perform|NFI-R/.test(d) || /^(PUP|NFI)$/.test(s)) { tipo = "lista"; zona = d.split(" - ")[0] ?? null; }
  else if (/^Coach's Decision/i.test(d)) { tipo = "tecnica"; zona = null; }
  else if (/^Inactive for/.test(d)) { tipo = "inactivo"; zona = s && !/^(Sidelined|Questionable|Out)$/.test(s) ? s : null; }
  else if (/\bOut for\b/.test(d) || /^(Sidelined|Out|Doubtful)$/.test(s) && !/Questionable for/.test(d)) { tipo = "fuera"; zona = antesDe(d, /\s-\s(?=(?:Out|Doubtful|Full|Limited|Did Not)\b)/); }
  else if (/Questionable for|Doubtful for/.test(d) || s === "Questionable") { tipo = "duda"; zona = antesDe(d, /\s-\s(?=(?:Questionable|Doubtful|Full|Limited|Did Not)\b)/); }
  else { tipo = "fuera"; zona = d || s || null; }
  if (zona && SIN_ZONA.test(zona)) zona = null;
  return {
    jugador: (r.player.name ?? "").trim(), id: r.player.id ?? null, tipo, zona,
    semana: Number.isFinite(semana) ? semana : null, regreso: Number.isFinite(regreso) ? regreso : null,
    practica: pr ? (pr[1] === "Full" ? 2 : 1) : null, dia: pr?.[2] ?? null, fecha: r.date,
  };
}
function antesDe(d: string, corte: RegExp): string | null {
  const i = d.search(corte);
  return i > 0 ? d.slice(0, i).trim() : null;
}

const ORDEN: Record<BajaNfl["tipo"], number> = { fuera: 0, duda: 1, inactivo: 2, tecnica: 3 };

/**
 * Las bajas de un equipo para un partido:
 * - Con semana, entra solo la de la semana del partido (un equipo juega una vez por semana).
 * - Sin semana (fase final, texto raro), entra si su fecha cae en los 7 días antes del inicio.
 * - La lista de lesionados (I.L., PUP, NFI) nunca entra. Lo de otra temporada, tampoco.
 * Devuelve `null` cuando el proveedor no mandó ni un registro: eso no es «sin bajas».
 */
export function bajasDelPartido(lista: BajaNflApi[], semana: number | null, iniciaEn: string, posiciones: Record<number, string> = {}): BajaNfl[] | null {
  if (lista.length === 0) return null;
  const inicio = iniciaEn.slice(0, 10), hace7 = new Date(Date.parse(iniciaEn) - 7 * 86_400_000).toISOString().slice(0, 10);
  const vistas = new Set<string>();
  const salida: BajaNfl[] = [];
  for (const r of lista) {
    const b = leerBajaNfl(r);
    if (b.tipo === "lista" || !b.jugador) continue;
    const entra = b.semana != null ? semana != null && b.semana === semana : b.fecha != null && b.fecha >= hace7 && b.fecha <= inicio;
    if (!entra) continue;
    const llave = `${b.id ?? b.jugador}`;
    if (vistas.has(llave)) continue;
    vistas.add(llave);
    salida.push({ jugador: b.jugador, id: b.id, pos: (b.id != null ? posiciones[b.id] : undefined) ?? null, tipo: b.tipo, zona: b.zona, regreso: b.regreso, practica: b.practica, dia: b.dia });
  }
  return salida.sort((a, b) => ORDEN[a.tipo] - ORDEN[b.tipo] || a.jugador.localeCompare(b.jugador));
}

/** «Semana 13» → 13. Lo que no diga un número (comodines, Super Bowl) no tiene semana. */
export function semanaNfl(nombreJornada: string | null): number | null {
  const n = Number(nombreJornada?.match(/(?:Semana|Week)\s+(\d+)/i)?.[1] ?? NaN);
  return Number.isFinite(n) ? n : null;
}

// ── Para pintarlas ─────────────────────────────────────────────────────────

export type UnidadNfl = "ataque" | "defensa" | "especiales" | "sin";
export function unidadNfl(pos: string | null): UnidadNfl {
  if (!pos) return "sin";
  if (/^(QB|RB|FB|HB|WR|TE|OT|OG|OL|C|G|T)$/.test(pos)) return "ataque";
  if (/^(K|P|LS|KR|PR)$/.test(pos)) return "especiales";
  return "defensa";
}

const ZONAS: Record<string, string> = {
  knee: "rodilla", ankle: "tobillo", hamstring: "isquiotibial", thigh: "muslo", calf: "pantorrilla", groin: "ingle", foot: "pie", back: "espalda",
  shoulder: "hombro", hip: "cadera", head: "cabeza", hand: "mano", wrist: "muñeca", arm: "brazo", leg: "pierna", "lower leg": "pierna", toe: "dedo del pie",
  ribs: "costillas", rib: "costilla", neck: "cuello", elbow: "codo", concussion: "conmoción", quadriceps: "cuádriceps", biceps: "bíceps", triceps: "tríceps",
  forearm: "antebrazo", pectoral: "pectoral", finger: "dedo", thumb: "pulgar", illness: "enfermedad", abdomen: "abdomen", achilles: "tendón de Aquiles",
  chest: "pecho", heel: "talón", oblique: "oblicuo", face: "cara", eye: "ojo", jaw: "mandíbula", spine: "columna", "lower back": "espalda baja",
  acl: "ligamento cruzado", mcl: "ligamento colateral", pcl: "ligamento cruzado posterior", meniscus: "menisco", "ac joint": "acromioclavicular",
  "high ankle": "tobillo alto", personal: "motivos personales", rest: "descanso", suspension: "suspensión", suspended: "suspensión",
};

/** La zona en español, por partes («Knee - MCL» → «rodilla, ligamento colateral»); lo desconocido, como llegó. */
export function zonaNflEs(zona: string | null): string | null {
  if (!zona) return null;
  return zona.split(/\s+-\s+/).map((p) => ZONAS[p.trim().toLowerCase()] ?? p.trim()).join(", ");
}

/** Cuántas pesan en el marcador de cada lado, por tipo. */
export function cuentaBajasNfl(lista: BajaNfl[] | null): Record<BajaNfl["tipo"], number> & { total: number } {
  const c = { fuera: 0, duda: 0, inactivo: 0, tecnica: 0, total: 0 };
  for (const b of lista ?? []) { c[b.tipo]++; c.total++; }
  return c;
}
