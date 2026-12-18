/**
 * Las piezas del Blobatar en el panel (078, artefacto 69): de lo que contesta la base
 * a lo que dibuja `blobatarSvg`, y las direcciones de Cuentas. Puro y con su prueba.
 */
import { blobatarSvg, coloresRecoloreables, semillaDeUsuario, type Extras, type PiezaExtra } from "@jaffett23/reglas";
import type { PiezaBase } from "../app/panel/tipos.ts";
import { PIEZA } from "./panel-textos.ts";

/** `piezas_extra()` → el mapa que entiende el dibujo. */
export function extrasDe(lista: PiezaBase[] | null | undefined): Extras {
  return Object.fromEntries((lista ?? []).map((p) => [p.clave, { clave: p.clave, ranura: p.ranura, base: p.base, colores: p.colores, dibujo: p.dibujo } satisfies PiezaExtra]));
}

/** El nombre en el panel: el de la base si lo tiene, si no el del código, si no la clave. */
export const nombrePieza = (clave: string, nombreEs?: string | null) => nombreEs || PIEZA[clave] || clave;

/** El Blobatar de una cuenta: su semilla guardada o, sin Blobatar, la de su usuario (como la app). */
export function blobDe(c: { usuario: string; semilla: number | null; puestos: readonly string[] }, extras: Extras, chico = true): string {
  return blobatarSvg(c.semilla ?? semillaDeUsuario(c.usuario), c.puestos, { chico, extras, id: `c${semillaDeUsuario(c.usuario).toString(36)}` });
}

/** Los colores #RRGGBB de una pieza del código, para ofrecerlos en un recolor. */
export const coloresDePieza = (clave: string): string[] => coloresRecoloreables(clave);

/** Tres Blobatares distintos para la vista previa: la pieza tiene que verse bien en siluetas altas, bajas y anchas. */
export const SEMILLAS_PRUEBA = [7, 2024, 90210] as const;

/** La dirección de Cuentas con sus parámetros; los que valen lo de siempre no se escriben. */
export function urlCuentas(p: { filtro?: string; orden?: string; pagina?: number; q?: string; cuenta?: string }): string {
  const u = new URLSearchParams();
  if (p.filtro && p.filtro !== "todas") u.set("filtro", p.filtro);
  if (p.orden && p.orden !== "ultima") u.set("orden", p.orden);
  if (p.q) u.set("q", p.q);
  if (p.pagina && p.pagina > 1) u.set("pagina", String(p.pagina));
  if (p.cuenta) u.set("cuenta", p.cuenta);
  const s = u.toString();
  return `/panel/cuentas${s ? `?${s}` : ""}`;
}

export const paginas = (total: number, porPagina: number) => Math.max(1, Math.ceil(total / Math.max(1, porPagina)));
