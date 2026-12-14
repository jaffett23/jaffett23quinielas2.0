/**
 * Fantasy · las dos cargas que se corren a mano (paso 4, 8 de diciembre de 2026):
 *
 *   npm run ingesta -- --fantasy-historia <temporada>
 *     Las cifras de cada jugador de los partidos ya jugados de una temporada (una petición por
 *     cada 20 partidos). Da de alta a los jugadores y deja con qué calcular los precios. Al final,
 *     cada jugador queda en la posición que más jugó (el alta toma la de su primer partido) y sus
 *     puntos se recalculan con ella.
 *
 *   npm run ingesta -- --fantasy-precios <temporada_origen> <temporada_destino> [--aplicar]
 *     Los precios de la edición nueva con los puntos de la anterior (jornadas regulares): el
 *     mejor de cada posición vale 23 y nadie baja de 5 (precioJugador, reglas/fantasy.ts). Sin
 *     --aplicar solo enseña la cuenta. No pisa una corrección del panel.
 */
import { FANTASY, precioJugador, type Posicion } from "@jaffett23/reglas";
import { pedir } from "./apisports.ts";
import { cambiar, leer, leerTodo, rpc, type Base } from "./base.ts";
import { cifrasFantasy, type CifraJugador } from "./fantasy.ts";
import { guardarFantasy } from "./detalles.ts";
import type { FixtureDetalle } from "./detalle.ts";

const trozos = <T>(lista: T[], n: number): T[][] => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, i * n + n));

export async function historiaFantasy(base: Base, temporada: number): Promise<{ partidos: number; cifras: number; pedidos: number; posiciones: number }> {
  const partidos = await leerTodo<{ id: number }>(base, `partidos?select=id,jornadas!inner(temporada_id)&jornadas.temporada_id=eq.${temporada}&estatus=eq.final`, "id");
  if (!partidos.length) return { partidos: 0, cifras: 0, pedidos: 0, posiciones: 0 };
  const externos = await leer<{ id_interno: number; id_externo: string }[]>(base,
    `ids_proveedor?select=id_interno,id_externo&entidad=eq.partido&proveedor=eq.api-sports&id_interno=in.(${partidos.map((p) => p.id).join(",")})`);
  let cifras = 0, pedidos = 0;
  const vistas = new Map<string, Map<Posicion, number>>();
  for (const grupo of trozos(externos, 20)) {
    pedidos++;
    const lista = await pedir<FixtureDetalle>("futbol", "/fixtures", { ids: grupo.map((e) => e.id_externo.split(":")[1]).join("-") });
    const filas: (CifraJugador & { partido_id: number })[] = [];
    for (const f of lista) {
      const e = grupo.find((x) => Number(x.id_externo.split(":")[1]) === f.fixture.id);
      if (!e) continue;
      for (const c of cifrasFantasy(f)) {
        filas.push({ ...c, partido_id: e.id_interno });
        const v = vistas.get(c.externo) ?? new Map<Posicion, number>();
        v.set(c.posicion, (v.get(c.posicion) ?? 0) + (c.minutos > 0 ? 1 : 0.01));
        vistas.set(c.externo, v);
      }
    }
    if (filas.length) await guardarFantasy(base, filas);
    cifras += filas.length;
  }
  // Solo se corrige a los de la liga de esta temporada (14 dic 2026): con la Champions, un
  // jugador de LaLiga o de la Premier juega dos competiciones y su posición la decide su liga.
  const [t] = await leer<{ liga_id: number }[]>(base, `temporadas?select=liga_id&id=eq.${temporada}`);
  const posiciones = await corregirPosiciones(base, vistas, t?.liga_id);
  return { partidos: externos.length, cifras, pedidos, posiciones };
}

/** Puro: la posición que más jugó (con minutos); un empate se queda con la que ya tenía. */
export function posicionMasJugada(vistas: Map<Posicion, number>, actual: Posicion): Posicion {
  let mejor = actual;
  for (const [p, n] of vistas) if (n > (vistas.get(mejor) ?? 0)) mejor = p;
  return mejor;
}

async function corregirPosiciones(base: Base, vistas: Map<string, Map<Posicion, number>>, liga?: number): Promise<number> {
  const ids = await leerTodo<{ id_interno: number; id_externo: string }>(base, "ids_proveedor?select=id_interno,id_externo&entidad=eq.jugador&proveedor=eq.api-sports", "id_interno");
  const filtro = liga != null ? `&liga_id=eq.${liga}` : "";
  const jugadores = new Map((await leerTodo<{ id: number; posicion: Posicion }>(base, `fantasy_jugadores?select=id,posicion${filtro}`, "id")).map((j) => [j.id, j.posicion]));
  let n = 0;
  for (const { id_interno, id_externo } of ids) {
    const actual = jugadores.get(id_interno), v = vistas.get(id_externo);
    if (!actual || !v) continue;
    const nueva = posicionMasJugada(v, actual);
    if (nueva === actual) continue;
    await cambiar(base, `fantasy_jugadores?id=eq.${id_interno}`, { posicion: nueva, actualizado_en: new Date().toISOString() });
    // El disparador recalcula los puntos de cada partido con la posición nueva.
    await cambiar(base, `fantasy_cifras?jugador_id=eq.${id_interno}`, { actualizado_en: new Date().toISOString() });
    n++;
  }
  return n;
}

export type PuntosJugador = { jugador_id: number; posicion: Posicion; puntos: number };

/** Puro: el precio de cada jugador con los puntos de la edición anterior. */
export function preciosDe(filas: PuntosJugador[]): { jugador_id: number; precio: number }[] {
  const mejor = new Map<Posicion, number>();
  for (const f of filas) mejor.set(f.posicion, Math.max(mejor.get(f.posicion) ?? 0, f.puntos));
  return filas.map((f) => ({ jugador_id: f.jugador_id, precio: precioJugador(f.puntos, mejor.get(f.posicion) ?? 0) }));
}

/**
 * Puro: el equipo con que se vio jugar a cada uno por última vez en la edición (066, equipo por
 * edición): el Real Madrid de la Champions, no el de LaLiga.
 */
export function equiposVistos(cifras: { jugador_id: number; equipo_id: number; inicia_en: string }[]): Map<number, number> {
  const ultimo = new Map<number, { equipo: number; cuando: string }>();
  for (const c of cifras) {
    const u = ultimo.get(c.jugador_id);
    if (!u || c.inicia_en > u.cuando) ultimo.set(c.jugador_id, { equipo: c.equipo_id, cuando: c.inicia_en });
  }
  return new Map([...ultimo].map(([j, u]) => [j, u.equipo]));
}

export async function preciosFantasy(base: Base, origen: number, destino: number, aplicar: boolean) {
  // Solo los jugadores de la liga de la temporada destino: con LaLiga cargada (9 dic 2026), la
  // tabla de jugadores ya no es de una sola liga.
  const [t] = await leer<{ liga_id: number }[]>(base, `temporadas?select=liga_id&id=eq.${destino}`);
  if (!t) throw new Error(`No existe la temporada ${destino}`);
  const cifras = await leerTodo<{ jugador_id: number; puntos: number; equipo_id: number; partidos: { inicia_en: string } }>(base,
    `fantasy_cifras?select=jugador_id,puntos,equipo_id,partidos!inner(inicia_en,jornadas!inner(temporada_id,tipo))&partidos.jornadas.temporada_id=eq.${origen}&partidos.jornadas.tipo=eq.regular`, "partido_id,jugador_id");
  // Y los que jugaron la edición de origen aunque su alta sea de otra liga (14 dic 2026): en la
  // Champions casi todos vienen de una liga nacional.
  const delOrigen = new Set(cifras.map((c) => c.jugador_id));
  const todos = await leerTodo<{ id: number; posicion: Posicion; activo: boolean; liga_id: number; equipo_id: number }>(base, "fantasy_jugadores?select=id,posicion,activo,liga_id,equipo_id&activo=is.true", "id");
  // Su equipo de hoy tiene que jugar la edición destino: quien se fue a otra liga no tendría partidos.
  const juegan = new Set((await leerTodo<{ id: number; local_id: number; visitante_id: number }>(base,
    `partidos?select=id,local_id,visitante_id,jornadas!inner(temporada_id)&jornadas.temporada_id=eq.${destino}`, "id")).flatMap((p) => [p.local_id, p.visitante_id]));
  // Con la misma edición de origen y destino (la Champions), su equipo es el de esa edición (066).
  const vistos = origen === destino ? equiposVistos(cifras.map((c) => ({ jugador_id: c.jugador_id, equipo_id: c.equipo_id, inicia_en: c.partidos.inicia_en }))) : new Map<number, number>();
  const jugadores = todos.filter((j) => juegan.has(vistos.get(j.id) ?? j.equipo_id) && (j.liga_id === t.liga_id || (origen === destino && delOrigen.has(j.id))));
  const suma = new Map<number, number>();
  for (const c of cifras) suma.set(c.jugador_id, (suma.get(c.jugador_id) ?? 0) + c.puntos);
  const precios = preciosDe(jugadores.map((j) => ({ jugador_id: j.id, posicion: j.posicion, puntos: suma.get(j.id) ?? 0 })));
  const cargados = aplicar ? await rpc<number>(base, "fantasy_cargar_precios", { p_temporada: destino, p: precios }) : 0;
  const tope = precios.filter((p) => p.precio === FANTASY.precioTope).length, piso = precios.filter((p) => p.precio === FANTASY.precioPiso).length;
  return { jugadores: precios.length, con_puntos: suma.size, en_tope: tope, en_piso: piso, cargados };
}
