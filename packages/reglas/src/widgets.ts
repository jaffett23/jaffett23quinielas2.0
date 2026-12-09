/**
 * Lo que dibujan los widgets de inicio (Etapa 6, widgets C «Mixto», elegido por Braulio el 8 de
 * diciembre de 2026 · docs/etapa-6/49-widgets.html). El widget no consulta nada: dibuja lo que
 * la app le deja. Aquí se decide qué le deja, puro y con el reloj por argumento.
 *
 *   · Chico «Cierra pronto»: la liga que cierra antes (o la que elegiste al configurarlo), la
 *     cuenta atrás hasta su cierre más próximo y cuántos te faltan de la jornada.
 *   · Chico «Último en pie»: tu equipo de la jornada, tus vidas y cuándo cierra.
 *   · Mediano: la cuenta atrás y, al lado, tus puntos de la jornada contra los de Pronos.
 *   · Android: el mediano, con la hora del cierre en vez de la cuenta atrás (no tiene una nativa).
 */
import type { PropsPartido as PropsActividad } from "./actividad.ts";
import { ordenarPorCierre, proximoCierre } from "./orden-cierre.ts";

/** Lo que la app ya lee para Inicio (`resumen_home`), solo lo que el widget usa. */
export type LigaParaWidget = {
  clave: string; nombre: string; orden: number; modalidades: string[];
  partidos: number; llenos: number; cierra_en: string | null; aparte_cierra_en: string | null;
  uep_vidas: number | null; uep_equipo: string | null; uep_color1: string | null; uep_color2: string | null; uep_cierra_en: string | null;
};
export type DueloJornada = { clave: string; mios: number; pronos: number };

export type LigaWidget = {
  clave: string;
  /** El nombre corto que cabe en un widget chico. */
  nombre: string;
  /** Su cierre más próximo por delante (ms UTC), o null si no le queda ninguno. */
  cierre: number | null;
  faltan: number;
  partidos: number;
  mios: number;
  pronos: number;
};
export type UepWidget = { liga: string; nombre: string; abrev: string | null; c1: string | null; c2: string | null; vidas: number; cierre: number | null };
export type TextosWidget = {
  cierraEn: string; cierra: string; /** «Te faltan {n} de {m}». */ faltan: string; tuJornada: string; pts: string;
  tu: string; pronos: string; listo: string; ultimoEnPie: string; sinElegir: string; sinLigas: string;
};
export type PropsWidgets = {
  /** Cuándo los escribió la app (ms UTC): el arranque de las cuentas atrás. */
  escrito: number;
  t: TextosWidget;
  ligas: LigaWidget[];
  uep: UepWidget | null;
};

const CORTO: Record<string, string> = {
  nfl: "NFL", "liga-mx": "Liga MX", laliga: "LaLiga", premier: "Premier", "serie-a": "Serie A", champions: "Champions",
};
export const nombreCorto = (clave: string, nombre: string) => CORTO[clave] ?? nombre;

export function widgetsDe(ligas: readonly LigaParaWidget[], duelos: readonly DueloJornada[], t: TextosWidget, ahora: number): PropsWidgets {
  const duelo = new Map(duelos.map((d) => [d.clave, d]));
  const ordenadas = ordenarPorCierre(ligas, ahora, (l) => [l.cierra_en, l.aparte_cierra_en]);
  const lista: LigaWidget[] = ordenadas.map((l) => ({
    clave: l.clave,
    nombre: nombreCorto(l.clave, l.nombre),
    cierre: proximoCierre([l.cierra_en, l.aparte_cierra_en], ahora),
    faltan: Math.max(0, l.partidos - l.llenos),
    partidos: l.partidos,
    mios: duelo.get(l.clave)?.mios ?? 0,
    pronos: duelo.get(l.clave)?.pronos ?? 0,
  }));

  // Último en pie: la liga cuya elección cierra antes; si no eligió en ninguna, la primera que lo juega.
  const conUep = ordenadas.filter((l) => l.modalidades.includes("ultimo_en_pie") && l.uep_vidas != null && l.uep_vidas > 0);
  const elegida = [...conUep].sort((a, b) => (proximoCierre([a.uep_cierra_en], ahora) ?? Infinity) - (proximoCierre([b.uep_cierra_en], ahora) ?? Infinity))[0];
  const uep: UepWidget | null = elegida ? {
    liga: elegida.clave, nombre: nombreCorto(elegida.clave, elegida.nombre), abrev: elegida.uep_equipo,
    c1: elegida.uep_color1, c2: elegida.uep_color2, vidas: elegida.uep_vidas ?? 0, cierre: proximoCierre([elegida.uep_cierra_en], ahora),
  } : null;

  return { escrito: ahora, t, ligas: lista, uep };
}

/** Las opciones del ajuste «Liga» del widget (iOS 17+): tus ligas, en el orden de Inicio. */
export const opcionesDeLiga = (p: Pick<PropsWidgets, "ligas">) => p.ligas.map((l) => ({ name: l.nombre, value: l.clave }));

// ── La notificación fija de Android ─────────────────────────────────────────


export type TextosPartido = { tu: string; final: string; estado: Record<"gana" | "empata" | "pierde" | "sigue" | "cae", string> };
export type VistaNoti = {
  local: { abrev: string; c1: string; c2: string };
  visitante: { abrev: string; c1: string; c2: string };
  gl: number; gv: number; minuto: string; avance: number; linea: string; cifra: string; tono: string;
};

const GRIS = "#8E8B99";
const TONO = { verde: "#18A058", ambarTinta: "#B87400", rojo: "#E5484D", gris: "#6E6B78" };

/**
 * Cuánto va del partido, de 0 a 1, para la línea de tiempo. Futbol: el minuto sobre 90 (el
 * añadido no la pasa de 1; el medio tiempo es la mitad). NFL: el cuarto y el reloj que le queda.
 */
export function avanceDe(texto: string, final: boolean): number {
  if (final) return 1;
  if (/^(MT|HT|Desc)/i.test(texto)) return 0.5;
  const f = texto.match(/^(\d+)(?:\+(\d+))?'$/);
  if (f) return Math.min(1, Number(f[1]) / 90);
  const q = texto.match(/^Q(\d)\s+(\d{1,2}):(\d{2})$/);
  if (q) return Math.min(1, ((Number(q[1]) - 1) * 15 + (15 - Number(q[2]) - Number(q[3]) / 60)) / 60);
  if (/^(OT|Prórroga)/i.test(texto)) return 1;
  return 0;
}

export function vistaNoti(p: PropsActividad, t: TextosPartido): VistaNoti {
  const eq = (e: PropsActividad["local"]) => ({ abrev: e.abrev, c1: e.c1 ?? GRIS, c2: e.c2 ?? e.c1 ?? GRIS });
  const minuto = p.final ? t.final : p.reloj.texto;
  const base = { local: eq(p.local), visitante: eq(p.visitante), gl: p.gl, gv: p.gv, minuto, avance: avanceDe(p.reloj.texto, p.final) };
  if (p.tipo === "uep") {
    const tono = p.estado === "gana" || p.estado === "sigue" ? TONO.verde : p.estado === "empata" ? TONO.ambarTinta : p.estado === "pierde" ? TONO.rojo : TONO.gris;
    return { ...base, linea: t.estado[p.estado], cifra: `♥ ${p.vidas}`, tono };
  }
  return { ...base, linea: `${t.tu} ${p.tu[0]}–${p.tu[1]}`, cifra: `+${p.puntos}`, tono: TONO.verde };
}
