/**
 * JAFFETT23 · La NFL en español
 * ---------------------------------------------------------------------------
 * El proveedor describe cada anotación en inglés («DK Metcalf 22 Yd pass from
 * Mason Rudolph (Chris Boswell Kick)»). Aquí se traduce por sus partes: la
 * jugada, las yardas y lo que pasó después del touchdown. Las frases salen de
 * 274 anotaciones reales de la temporada 2026; lo que no se reconoce se deja
 * tal cual, porque una frase en inglés es mejor que una traducción inventada.
 */

const JUGADAS: [RegExp, (yardas: string, m: RegExpMatchArray) => string][] = [
  [/^Field Goal$/i, (y) => `Gol de campo de ${y}`],
  [/^pass from (.+)$/i, (y, m) => `Pase de ${y} de ${m[1]}`],
  [/^(Rush|Run)$/i, (y) => `Carrera de ${y}`],
  [/^Interception Return$/i, (y) => `Regreso de intercepción de ${y}`],
  [/^Kickoff Return$/i, (y) => `Regreso de patada de salida de ${y}`],
  [/^Punt Return$/i, (y) => `Regreso de despeje de ${y}`],
  [/^Fumble (Return|Recovery)$/i, (y) => `Regreso de balón suelto de ${y}`],
  [/^return of blocked punt\.?$/i, (y) => `Regreso de despeje bloqueado de ${y}`],
  [/^return of blocked field goal\.?$/i, (y) => `Regreso de gol de campo bloqueado de ${y}`],
];

const yardas = (n: string) => (n === "1" ? "1 yarda" : `${n} yardas`);

/** Lo que va entre paréntesis: el punto extra o la conversión de dos puntos. */
function despues(texto: string): string | null {
  let m: RegExpMatchArray | null;
  if ((m = texto.match(/^(.+) Kick$/i))) return `extra de ${m[1]}`;
  if ((m = texto.match(/^(.+) (PAT|Kick) failed$/i))) return `${m[1]} falló el extra`;
  if ((m = texto.match(/^Two-Point (Pass|Run|Rush) Conversion Failed$/i))) return `falló la conversión de dos puntos por ${/pass/i.test(m[1]!) ? "pase" : "carrera"}`;
  if (/^Two-Point Conversion Failed$/i.test(texto)) return "falló la conversión de dos puntos";
  if ((m = texto.match(/^(.+) Pass to (.+) for Two-Point Conversion$/i))) return `conversión de dos puntos: pase de ${m[1]} a ${m[2]}`;
  if ((m = texto.match(/^(.+) (Run|Rush) for Two-Point Conversion$/i))) return `conversión de dos puntos: carrera de ${m[1]}`;
  return null;
}

/** La descripción de una anotación, en español y sin repetir a quien anotó. */
export function traducirAnotacion(texto: string | null): string | null {
  if (!texto) return texto;
  const t = texto.trim();
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^(.+) Sacked by (.+) For (\d+) Yd Loss for Safety$/i))) return `Captura a ${m[1]} en su zona de anotación`;
  if (/^(Team )?Safety$/i.test(t) || /^.+ Safety$/i.test(t)) return "Safety";

  const partes = t.match(/^(.*?)(?: \(([^()]*)\))?$/);
  const jugada = partes?.[1] ?? t, extra = partes?.[2];
  let cuerpo: string | null = null;
  if (/ Fumble Recovery in End Zone$/i.test(jugada)) cuerpo = "Balón suelto recuperado en la zona de anotación";
  else if ((m = jugada.match(/^.*? (\d+) Yd (.+)$/))) {
    for (const [forma, decir] of JUGADAS) {
      const hallado = m[2]!.match(forma);
      if (hallado) { cuerpo = decir(yardas(m[1]!), hallado); break; }
    }
  }
  if (!cuerpo) return texto;
  if (!extra) return cuerpo;
  const cola = despues(extra);
  return cola ? `${cuerpo} (${cola})` : `${cuerpo} (${extra})`;
}

const TIPOS: Record<string, string> = { TD: "TD", FG: "GC", Safety: "Safety" };
/** La etiqueta corta de la anotación: touchdown, gol de campo o safety. */
export const traducirTipoAnotacion = (tipo: string): string => TIPOS[tipo] ?? tipo;

/** El reloj de un partido en juego: «Q3 08:12» → «3C 08:12», «HT» → «MT», «OT» → «TE». */
export function traducirReloj(reloj: string | null): string | null {
  if (!reloj) return reloj;
  return reloj.replace(/^Q([1-4])\b/, "$1C").replace(/^HT\b/, "MT").replace(/^OT\b/, "TE");
}
