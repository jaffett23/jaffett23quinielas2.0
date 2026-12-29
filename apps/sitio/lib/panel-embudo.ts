/**
 * El embudo de quien llega (085): de lo que contesta `admin_embudo()` a la cifra «juega y vuelve»,
 * la tabla por semana de llegada y los pasos sin nombres. Puro y con su prueba.
 */
import type { Embudo, SemanaEmbudo } from "../app/panel/tipos.ts";
import { EMBUDO as T, cifra } from "./panel-textos.ts";

export type Celda = { texto: string; parte: number | null; nota?: string };
export type Renglon = { semana: string; completa: boolean; celdas: Celda[] };

/** El lunes de la semana de un día (AAAA-MM-DD). */
export function lunesDe(dia: string): string {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Se sabe quién volvió solo si las visitas ya se anotaban en toda la semana de llegada o a partir de ella. */
export const conVisitas = (s: Pick<SemanaEmbudo, "semana">, desde: string | null) => desde != null && s.semana >= lunesDe(desde);

/** De cada 10 cuentas nuevas, cuántas juegan el primer día y regresan: solo con semanas completas. */
export function juegaYVuelve(e: Embudo): { deDiez: number; base: number } | null {
  const s = e.semanas.filter((x) => x.completa && conVisitas(x, e.visitas_desde));
  const base = s.reduce((n, x) => n + x.nuevas, 0);
  return base === 0 ? null : { deDiez: Math.round((s.reduce((n, x) => n + x.juega_y_vuelve, 0) / base) * 10), base };
}

export function renglones(e: Embudo): Renglon[] {
  return e.semanas.map((s) => {
    const de = (n: number): Celda => ({ texto: cifra.format(n), parte: s.nuevas > 0 ? Math.round((n / s.nuevas) * 100) : 0 });
    const sabe = conVisitas(s, e.visitas_desde);
    const nada: Celda = { texto: "—", parte: null };
    return {
      semana: s.semana, completa: s.completa,
      celdas: [{ texto: cifra.format(s.nuevas), parte: null, nota: s.testers ? T.testers(s.testers) : undefined }, de(s.jugaron), de(s.pronto), sabe ? de(s.volvieron) : nada, sabe ? de(s.juega_y_vuelve) : nada, de(s.segunda), de(s.gente), de(s.otro)],
    };
  });
}

/** Los pasos en el orden en que ocurren; ancho relativo al mayor. */
export function pasos(e: Embudo): { clave: string; rotulo: string; n: number; ancho: number }[] {
  const max = Math.max(1, ...Object.values(e.pasos));
  return Object.entries(T.paso).map(([clave, rotulo]) => ({ clave, rotulo, n: e.pasos[clave] ?? 0, ancho: Math.round(((e.pasos[clave] ?? 0) / max) * 100) }));
}
