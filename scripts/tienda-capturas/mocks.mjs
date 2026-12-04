// Respuestas simuladas de la base. Partidos y equipos son REALES (leídos con la llave pública);
// la persona, sus marcadores, sus grupos y sus amigos son inventados. Nada se escribe en Supabase.
import { readFileSync } from "node:fs";
export const D = JSON.parse(readFileSync("scripts/tienda-capturas/datos.json", "utf8"));
export const YO = { id: "00000000-0000-4000-8000-000000000023", usuario: "Marcela23", pais_codigo: "MX", correo: "marcela@example.com" };
const ligaDe = (c) => D.ligas.find((l) => l.clave === c);
const MAX = { nfl: 99, "liga-mx": 9, laliga: 9, premier: 9, "serie-a": 9, champions: 9 };
const DEPORTE = { nfl: "nfl" };
export const deporte = (c) => (c === "nfl" ? "nfl" : "futbol");

/** Un partido del formato `Partido` a partir de uno real. `mi` = [local, visitante] inventado. */
export function partido(p, mi, extra = {}) {
  const L = D.equipos[p.local_id], V = D.equipos[p.visitante_id];
  return {
    partido_id: p.id, inicia_en: p.inicia_en, estatus: p.estatus, goles_local: p.goles_local, goles_visitante: p.goles_visitante, penales: null, minuto: p.minuto,
    local: L.abreviatura, local_nombre: L.nombre_corto || L.nombre, local_color1: L.color_primario, local_color2: L.color_secundario, local_patron: L.patron,
    visitante: V.abreviatura, visitante_nombre: V.nombre_corto || V.nombre, visitante_color1: V.color_primario, visitante_color2: V.color_secundario, visitante_patron: V.patron,
    mi_local: mi ? mi[0] : null, mi_visitante: mi ? mi[1] : null, puntos: null, fuera: null, hora_fijada: false, ...extra,
  };
}
export const jornadaCorta = (j) => ({ id: j.id, numero: j.numero, nombre: j.nombre, tipo: j.tipo });
