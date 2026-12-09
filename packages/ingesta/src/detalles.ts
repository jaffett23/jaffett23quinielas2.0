/**
 * Pedir y guardar el detalle de los partidos que lo necesitan. Postgres dice
 * cuáles (`detalle_pendiente`); aquí se piden a API-Sports y se guardan.
 *
 * Lo que cuesta: en el futbol, UNA petición por cada 20 partidos (el detalle
 * entero viene junto) y una más, una sola vez, por los enfrentamientos previos
 * de cada partido. En la NFL, dos por partido: anotaciones y estadísticas.
 * Las bajas de la NFL van por equipo: una petición por lado, tres veces antes del
 * partido (48 h, 24 h y 75 min), y la plantilla con las posiciones una vez por
 * semana y equipo (docs/proveedores/nfl-bajas.md).
 * Fantasy (055): las cifras de cada jugador salen de ese mismo detalle, sin peticiones de más,
 * y después se recalcula la jornada en vivo. Cuentan las ligas cuya temporada vigente tiene
 * precios de Fantasy (9 dic 2026: LaLiga de prueba antes del Clausura de la Liga MX): prender
 * o apagar una liga es cargarle o no sus precios, sin tocar código.
 * Un partido que falla no detiene a los demás.
 */
import { pedir } from "./apisports.ts";
import { leer, rpc, type Base } from "./base.ts";
import { cifrasFantasy, ligasFantasy, type CifraJugador } from "./fantasy.ts";
import { bajasDelPartido, semanaNfl, type BajaNfl, type BajaNflApi } from "@jaffett23/reglas";
import { LIGAS } from "./ligas.ts";
import { bajas, detalleAmericano, detalleFutbol, lideresJuego, prediccion, previos, type FixtureDetalle, type PrediccionApi } from "./detalle.ts";

type Pendiente = { partido_id: number; externo: string; liga: string; deporte: string; local_externo: string; visitante_externo: string; detalle: boolean; previos: boolean; termino: boolean; prediccion?: boolean; bajas?: boolean;
  /** 047 y 049: las bajas de la NFL, con la jornada y lo que ya había guardado (`bajas_nfl`). */
  bajas_nfl?: boolean; inicia_en?: string; jornada?: string | null; bajas_previas?: { local?: BajaNfl[] | null; visitante?: BajaNfl[] | null } | null };
type Posicion = { equipo: number; jugador: number; posicion: string | null; actualizado_en: string };
const SEMANA_MS = 6 * 86_400_000;
export type Guardado = { partido_id: number; datos: object; cerrado: boolean };
export type ResultadoDetalles = { pedidos: number; guardados: number; errores: string[] };

const idDe = (externo: string) => Number(externo.split(":")[1]);
const trozos = <T>(lista: T[], n: number): T[][] => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, i * n + n));

/** Un partido puede traer varias cosas en la misma pasada (detalle, previos, predicción, bajas): van en una sola fila. */
export function unir(lista: Guardado[]): Guardado[] {
  const porPartido = new Map<number, Guardado>();
  for (const g of lista) {
    const previo = porPartido.get(g.partido_id);
    porPartido.set(g.partido_id, previo ? { partido_id: g.partido_id, datos: { ...previo.datos, ...g.datos }, cerrado: previo.cerrado || g.cerrado } : g);
  }
  return [...porPartido.values()];
}

export async function correrDetalles(base: Base): Promise<ResultadoDetalles> {
  const pendientes = await rpc<Pendiente[]>(base, "detalle_pendiente");
  const guardar: Guardado[] = [], errores: string[] = [], cifras: (CifraJugador & { partido_id: number })[] = [];
  let pedidos = 0;
  const intento = async (que: string, f: () => Promise<void>) => { try { await f(); } catch (e) { errores.push(`${que}: ${e instanceof Error ? e.message : String(e)}`); } };

  const futbol = pendientes.filter((p) => p.deporte === "futbol");
  let conFantasy = new Set<string>();
  if (futbol.some((p) => p.detalle)) await intento("ligas fantasy", async () => {
    conFantasy = ligasFantasy(await leer(base, "temporadas?select=ligas!inner(clave),fantasy_precios(temporada_id)&vigente=eq.true&fantasy_precios.limit=1"));
  });
  for (const grupo of trozos(futbol.filter((p) => p.detalle), 20)) {
    await intento("futbol", async () => {
      pedidos++;
      const lista = await pedir<FixtureDetalle>("futbol", "/fixtures", { ids: grupo.map((p) => idDe(p.externo)).join("-") });
      for (const f of lista) {
        const p = grupo.find((x) => idDe(x.externo) === f.fixture.id);
        if (!p) continue;
        guardar.push({ partido_id: p.partido_id, datos: detalleFutbol(f), cerrado: p.termino });
        if (conFantasy.has(p.liga)) for (const c of cifrasFantasy(f)) cifras.push({ ...c, partido_id: p.partido_id });
      }
    });
  }
  for (const p of futbol.filter((x) => x.previos)) {
    await intento(`previos ${p.externo}`, async () => {
      pedidos++;
      const lista = await pedir<FixtureDetalle>("futbol", "/fixtures/headtohead", { h2h: `${p.local_externo}-${p.visitante_externo}`, last: 8 });
      guardar.push({ partido_id: p.partido_id, datos: { previos: previos(lista, idDe(p.externo), Number(p.local_externo)) }, cerrado: false });
    });
  }
  // Lo que se espera del partido y quién no juega: dos veces por partido, lejos y cerca del inicio.
  for (const p of futbol.filter((x) => x.prediccion)) {
    await intento(`prediccion ${p.externo}`, async () => {
      pedidos++;
      const lista = await pedir<PrediccionApi>("futbol", "/predictions", { fixture: idDe(p.externo) });
      guardar.push({ partido_id: p.partido_id, datos: { prediccion: prediccion(lista[0]), prediccion_en: new Date().toISOString() }, cerrado: false });
    });
  }
  for (const p of futbol.filter((x) => x.bajas)) {
    await intento(`bajas ${p.externo}`, async () => {
      pedidos++;
      const lista = await pedir<Parameters<typeof bajas>[0][number]>("futbol", "/injuries", { fixture: idDe(p.externo) });
      guardar.push({ partido_id: p.partido_id, datos: { bajas: bajas(lista, Number(p.local_externo)), bajas_en: new Date().toISOString() }, cerrado: false });
    });
  }
  for (const p of pendientes.filter((x) => x.deporte === "americano" && x.detalle)) {
    await intento(`americano ${p.externo}`, async () => {
      pedidos += 2;
      const id = idDe(p.externo);
      const [eventos, stats] = await Promise.all([
        pedir<Parameters<typeof detalleAmericano>[0][number]>("americano", "/games/events", { id }),
        pedir<Parameters<typeof detalleAmericano>[1][number]>("americano", "/games/statistics/teams", { id }),
      ]);
      // Los líderes del juego se piden una vez, al terminar.
      let lideres = {};
      if (p.termino) {
        pedidos++;
        const jugadores = await pedir<Parameters<typeof lideresJuego>[0][number]>("americano", "/games/statistics/players", { id });
        lideres = { lideres: lideresJuego(jugadores, Number(p.local_externo)) };
      }
      guardar.push({ partido_id: p.partido_id, datos: { ...detalleAmericano(eventos, stats, Number(p.local_externo)), ...lideres }, cerrado: p.termino });
    });
  }
  const nfl = pendientes.filter((x) => x.deporte === "americano" && x.bajas_nfl);
  if (nfl.length) await intento("bajas nfl", async () => { pedidos += await bajasNfl(base, nfl, guardar, intento); });
  const guardados = guardar.length ? await rpc<number>(base, "guardar_detalle", { p: unir(guardar) }) : 0;
  if (cifras.length) await intento("fantasy", async () => { await guardarFantasy(base, cifras); });
  return { pedidos, guardados, errores };
}

/**
 * Las bajas de la NFL de los partidos que tocan. Una respuesta vacía no borra lo
 * que ya había: el proveedor contesta vacío a ratos y rota entre equipos.
 */
async function bajasNfl(base: Base, lista: Pendiente[], guardar: Guardado[], intento: (que: string, f: () => Promise<void>) => Promise<void>): Promise<number> {
  let pedidos = 0;
  const temporada = LIGAS.find((l) => l.clave === "nfl")!.temporada;
  const equipos = [...new Set(lista.flatMap((p) => [Number(p.local_externo), Number(p.visitante_externo)]))];
  // Las posiciones: de la base si tienen menos de 6 días; si no, la plantilla del proveedor.
  const guardadas = await rpc<Posicion[]>(base, "nfl_posiciones", { p_equipos: equipos });
  const posiciones: Record<number, string> = {};
  for (const x of guardadas) if (x.posicion) posiciones[x.jugador] = x.posicion;
  for (const equipo of equipos) {
    const suyas = guardadas.filter((x) => x.equipo === equipo);
    if (suyas.length && suyas.every((x) => Date.now() - Date.parse(x.actualizado_en) < SEMANA_MS)) continue;
    await intento(`plantilla ${equipo}`, async () => {
      pedidos++;
      const plantilla = await pedir<{ id: number; position: string | null }>("americano", "/players", { team: equipo, season: temporada });
      if (!plantilla.length) return;
      for (const j of plantilla) if (j.position) posiciones[j.id] = j.position;
      await rpc(base, "guardar_nfl_posiciones", { p_equipo: equipo, p: plantilla.map((j) => ({ jugador: j.id, posicion: j.position })) });
    });
  }
  // Las bajas: una petición por equipo, aunque juegue en dos partidos de la lista.
  const crudas = new Map<number, BajaNflApi[]>();
  for (const equipo of equipos) {
    await intento(`bajas nfl ${equipo}`, async () => {
      pedidos++;
      crudas.set(equipo, await pedir<BajaNflApi>("americano", "/injuries", { team: equipo }));
    });
  }
  for (const p of lista) {
    const semana = semanaNfl(p.jornada ?? null), inicio = p.inicia_en ?? new Date().toISOString();
    const lado = (externo: string, previo: BajaNfl[] | null | undefined) => {
      const r = crudas.get(Number(externo));
      const nuevas = r ? bajasDelPartido(r, semana, inicio, posiciones) : null;
      return nuevas ?? previo ?? null;
    };
    // En su propia llave: la versión publicada de la app lee `bajas` con la forma del futbol
    // y se cerraba con un lado en null (7 de diciembre de 2026, docs/TRAMPAS.md).
    guardar.push({ partido_id: p.partido_id, cerrado: false, datos: {
      bajas_nfl: { local: lado(p.local_externo, p.bajas_previas?.local), visitante: lado(p.visitante_externo, p.bajas_previas?.visitante) },
      bajas_en: new Date().toISOString(),
    } });
  }
  return pedidos;
}

/**
 * Las cifras de Fantasy a la base: el lado se vuelve el equipo de la base (la función lo pide
 * por id) y, con todo guardado, se recalculan las jornadas en juego.
 */
export async function guardarFantasy(base: Base, cifras: (CifraJugador & { partido_id: number })[]): Promise<void> {
  const ids = [...new Set(cifras.map((c) => c.partido_id))];
  const partidos = await leer<{ id: number; local_id: number; visitante_id: number }[]>(base, `partidos?select=id,local_id,visitante_id&id=in.(${ids.join(",")})`);
  const equipos = new Map(partidos.map((p) => [p.id, p]));
  const p = cifras.flatMap(({ lado, ...c }) => {
    const e = equipos.get(c.partido_id);
    return e ? [{ ...c, equipo_id: lado === "local" ? e.local_id : e.visitante_id }] : [];
  });
  if (p.length) await rpc<number>(base, "fantasy_guardar_cifras", { p });
  await rpc<number>(base, "fantasy_calcular_vivo");
}
