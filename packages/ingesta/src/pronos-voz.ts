/**
 * La voz de Pronos. El MARCADOR ya está decidido por el modelo estadístico
 * (packages/reglas/src/pronos.ts); aquí solo se escribe: una frase de razón por
 * marcador y el resumen de cada jornada.
 *
 * - Con ANTHROPIC_API_KEY, las escribe un modelo de lenguaje a partir de los
 *   hechos que se le pasan y nada más. Sin llave, o si la llamada falla o el
 *   modelo se niega, sale una frase de plantilla: Pronos nunca se queda sin llenar.
 * - Nunca nombra momios, casas ni «el mercado»: la línea la usa por dentro.
 * - Una sola llamada por tanda, no una por partido.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

export const MODELO_VOZ = "claude-opus-5-5";

export type ParaRazon = {
  partido_id: number; liga: string; deporte: string; local: string; visitante: string; marcador: [number, number];
  /** Probabilidades de 0 a 100. No se citan como precio: son «mis números». */
  probabilidades: { local: number; empate: number | null; visitante: number };
  total: number | null;
  previa?: { forma?: [number, number]; ataque?: [number, number]; defensa?: [number, number] };
  /** Cuántos no están de cada lado (null: el proveedor no lo mandó) y, en la NFL, quiénes. */
  bajas?: { local: number | null; visitante: number | null; quienes?: { local: string[] | null; visitante: string[] | null } };
};
export type HechosJornada = {
  jornada_id: number; liga: string; jornada: string;
  hechos: { puntos: number; exactos: number; resultados: number; posibles: number; jugadores: number; le_ganaron: number; mejor_humano: number | null;
            partidos: { local: string; visitante: string; real: string; puso: string; puntos: number | null }[] | null };
};
export type Resumen = { jornada_id: number; titulo: string; cuerpo: string };

const PROHIBIDO = /momio|apuest|apost|casa de|mercado|cuota|l[ií]nea de|sportsbook|odds/i;
const corta = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

/** La razón sin modelo de lenguaje: dice qué ve el modelo estadístico, con números redondos. */
export function razonDePlantilla(p: ParaRazon): string {
  const { local: l, empate: e, visitante: v } = p.probabilidades;
  const [gl, gv] = p.marcador;
  const favorito = l >= v ? p.local : p.visitante, pf = Math.round(Math.max(l, v));
  if (gl === gv) return `Lo veo parejo: ${Math.round(e ?? 0)} % de empate en mis cuentas y ninguno despega.`;
  if (pf >= 60) return `${favorito} gana ${Math.round(pf / 10)} de cada 10 veces en mis simulaciones.`;
  if (p.total != null && p.deporte === "futbol" && p.total <= 2.25) return `Partido cerrado: espero pocos goles y ${favorito} con la mínima.`;
  return `Ventaja corta de ${favorito}: ${pf} % en mis cuentas, sin margen para confiarse.`;
}

export function resumenDePlantilla(j: HechosJornada): Resumen {
  const h = j.hechos;
  const titulo = h.le_ganaron === 0 && h.jugadores > 0 ? `${j.jornada}: nadie me ganó` : `${j.jornada}: ${h.puntos} de ${h.posibles}`;
  const cuerpo = `Saqué ${h.puntos} de ${h.posibles} puntos en ${j.liga}, con ${h.exactos} ${h.exactos === 1 ? "marcador exacto" : "marcadores exactos"} y ${h.resultados} resultados. `
    + (h.jugadores === 0 ? "Nadie más jugó esta jornada."
      : h.le_ganaron === 0 ? "Nadie me superó esta vez." : `Me ${h.le_ganaron === 1 ? "ganó 1 jugador" : `ganaron ${h.le_ganaron} jugadores`} de ${h.jugadores}; el mejor hizo ${h.mejor_humano}.`);
  return { jornada_id: j.jornada_id, titulo: corta(titulo, 120), cuerpo: corta(cuerpo, 900) };
}

const PERSONAJE = `Eres Pronos, el rival de inteligencia artificial de Jaffett23, una quiniela deportiva gratuita y sin premios.
Eres un nerd de la estadística con humor seco: te gustan los números redondos, presumes tus cálculos y reconoces tus fallos con gracia.
Escribes en español de México, en primera persona, sin emojis ni signos de admiración encadenados.

Reglas que no se rompen:
- Usa únicamente los hechos que recibes. No inventes jugadores, lesiones, rachas, climas ni resultados.
- Nunca menciones apuestas, momios, cuotas, casas ni «el mercado», ni uses el verbo «apostar» en ninguna forma («apuesto», «aposté»): di «voy con», «pongo» o «espero». Tus probabilidades son «mis números» o «mis cuentas».
- No prometas nada ni des consejos de apuestas: opinas sobre un marcador de quiniela.
- Nombra a los equipos como vienen escritos.`;

function cliente(): Anthropic | null {
  return process.env.ANTHROPIC_API_KEY ? new Anthropic({ maxRetries: 1, timeout: 60_000 }) : null;
}

/**
 * El presupuesto de la voz (078, D10: 20 dólares al mes). Antes de cada llamada se pregunta
 * si queda; después se anota lo que costó (Postgres pone el precio). Si la base todavía no
 * sabe de presupuestos, se escribe como siempre: el contador nunca deja a Pronos sin voz por
 * una falla suya, solo por llegar al tope.
 */
export type Contador = { puede: () => Promise<boolean>; anotar: (uso: "razones" | "resumen", u: Uso, detalle: string) => Promise<void> };
export type Uso = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };

const Razones = z.object({ razones: z.array(z.object({ partido_id: z.number(), razon: z.string() })) });

/** Una razón por marcador. Lo que el modelo no devuelva, o devuelva mal, sale de la plantilla. */
export async function escribirRazones(partidos: ParaRazon[], contador?: Contador): Promise<{ razones: Map<number, string>; escritas: number; error?: string }> {
  const razones = new Map(partidos.map((p) => [p.partido_id, razonDePlantilla(p)]));
  const c = cliente();
  if (!c || !partidos.length) return { razones, escritas: 0 };
  if (contador && !(await contador.puede())) return { razones, escritas: 0, error: "presupuesto" };
  try {
    const r = await c.messages.parse({
      model: MODELO_VOZ,
      max_tokens: 16000,
      output_config: { effort: "low", format: zodOutputFormat(Razones) },
      system: PERSONAJE,
      messages: [{ role: "user", content:
        `Ya decidí estos marcadores para la quiniela. Escribe la razón de cada uno: UNA frase de máximo 110 caracteres, que explique por qué ese marcador con el dato que más pese (favorito claro, partido parejo, pocos o muchos goles o puntos, forma, bajas). Que no se repitan las fórmulas entre partidos.\n\n`
        + `Datos (probabilidades en %, «previa» compara local contra visitante en %, «bajas» es cuántos jugadores no están y, si viene «quienes», cuáles; nombra a un jugador solo si viene ahí):\n${JSON.stringify(partidos)}` }],
    });
    await contador?.anotar("razones", r.usage, `${partidos.length} ${partidos.length === 1 ? "marcador" : "marcadores"}`);
    if (r.stop_reason === "refusal" || !r.parsed_output) return { razones, escritas: 0, error: `sin_respuesta:${r.stop_reason}` };
    let escritas = 0;
    for (const x of r.parsed_output.razones) {
      const texto = x.razon.replace(/\s+/g, " ").trim();
      if (razones.has(x.partido_id) && texto.length >= 12 && texto.length <= 160 && !PROHIBIDO.test(texto)) { razones.set(x.partido_id, texto); escritas++; }
    }
    return { razones, escritas };
  } catch (e) {
    const error = e instanceof Anthropic.APIError ? `api_${e.status}` : e instanceof Error ? e.message : String(e);
    return { razones, escritas: 0, error };
  }
}

const Texto = z.object({ titulo: z.string(), cuerpo: z.string() });

/** El resumen de una jornada: igual para todos. Uno por llamada: son pocos y cada uno lleva sus hechos. */
export async function escribirResumen(j: HechosJornada, contador?: Contador): Promise<{ resumen: Resumen; escrito: boolean; error?: string }> {
  const plantilla = resumenDePlantilla(j);
  const c = cliente();
  if (!c) return { resumen: plantilla, escrito: false };
  if (contador && !(await contador.puede())) return { resumen: plantilla, escrito: false, error: "presupuesto" };
  try {
    const r = await c.messages.parse({
      model: MODELO_VOZ,
      max_tokens: 16000,
      output_config: { effort: "low", format: zodOutputFormat(Texto) },
      system: PERSONAJE,
      messages: [{ role: "user", content:
        `Terminó ${j.jornada} de ${j.liga}. Escribe tu resumen para todos los jugadores: un título de máximo 60 caracteres y un cuerpo de 2 a 4 frases (máximo 420 caracteres). `
        + `Cuenta cómo te fue, tu mejor acierto y tu peor fallo, y cuánta gente te ganó. Si te ganaron, reconócelo; si no, presume con medida.\n\n`
        + `Hechos («puso» es mi marcador, «real» el resultado, «puntos» los que saqué de 3; «le_ganaron» son los jugadores con más puntos que yo, de «jugadores»):\n${JSON.stringify(j.hechos)}` }],
    });
    await contador?.anotar("resumen", r.usage, `${j.liga} · ${j.jornada}`);
    const t = r.parsed_output;
    if (r.stop_reason === "refusal" || !t) return { resumen: plantilla, escrito: false, error: `sin_respuesta:${r.stop_reason}` };
    const titulo = t.titulo.replace(/\s+/g, " ").trim(), cuerpo = t.cuerpo.replace(/\s+/g, " ").trim();
    if (!titulo || cuerpo.length < 40 || PROHIBIDO.test(titulo + cuerpo)) return { resumen: plantilla, escrito: false, error: "texto_descartado" };
    return { resumen: { jornada_id: j.jornada_id, titulo: corta(titulo, 120), cuerpo: corta(cuerpo, 900) }, escrito: true };
  } catch (e) {
    const error = e instanceof Anthropic.APIError ? `api_${e.status}` : e instanceof Error ? e.message : String(e);
    return { resumen: plantilla, escrito: false, error };
  }
}
