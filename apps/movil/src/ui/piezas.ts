/**
 * Las piezas del Blobatar que nacen en el panel (078, artefacto 69 · D6, 18 dic 2026): un
 * recolor de una pieza del código o un SVG subido. Se piden UNA vez (`piezas_extra`) y se
 * guardan media hora; mientras llegan, el Blobatar se pinta sin ellas. El dibujo lo hace
 * packages/reglas (`capasDeAccesorios` con `extras`), que vuelve a sanear cada SVG.
 */
import type { Extras, PiezaExtra } from "@jaffett23/reglas";
import { useSyncExternalStore } from "react";
import { supabase } from "@/datos";
import { idioma, t } from "@/textos";

type Fila = PiezaExtra & { nombre?: { es?: string; en?: string } | null };
const VIDA = 30 * 60_000;
const VACIO: Extras = Object.freeze({});
let extras: Extras = VACIO, nombres: Record<string, string> = {}, hasta = 0, pidiendo = false;
const oyentes = new Set<() => void>();

async function pedir() {
  pidiendo = true;
  try {
    const { data } = await supabase.rpc("piezas_extra");
    const lista = (Array.isArray(data) ? data : []) as Fila[];
    extras = Object.freeze(Object.fromEntries(lista.map((p) => [p.clave, { clave: p.clave, ranura: p.ranura, base: p.base, colores: p.colores, dibujo: p.dibujo }])));
    nombres = Object.fromEntries(lista.flatMap((p) => { const n = p.nombre?.[idioma] ?? p.nombre?.es; return n ? [[p.clave, n]] : []; }));
    hasta = Date.now() + VIDA;
    oyentes.forEach((o) => o());
  } catch {
    hasta = Date.now() + 60_000;  // sin red: se reintenta en un minuto, no en cada pintada
  } finally { pidiendo = false; }
}
function leer(): Extras {
  if (Date.now() > hasta && !pidiendo) void pedir();
  return extras;
}
const suscribir = (o: () => void) => { oyentes.add(o); return () => { oyentes.delete(o); }; };

/** Las piezas del panel, para dibujarlas. Vacío mientras llegan. */
export const useExtras = (): Extras => useSyncExternalStore(suscribir, leer, () => VACIO);

/** El nombre de una pieza: el de la base si lo trae, si no el de los textos de la app, si no la clave. */
export function nombrePieza(clave: string, nombre?: { es?: string; en?: string } | null): string {
  return nombre?.[idioma] ?? nombre?.es ?? nombres[clave] ?? t.yo.articulo[clave as keyof typeof t.yo.articulo] ?? clave;
}
