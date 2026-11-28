/**
 * Pedir y guardar el detalle de los partidos que lo necesitan. Postgres dice
 * cuáles (`detalle_pendiente`); aquí se piden a API-Sports y se guardan.
 *
 * Lo que cuesta: en el futbol, UNA petición por cada 20 partidos (el detalle
 * entero viene junto) y una más, una sola vez, por los enfrentamientos previos
 * de cada partido. En la NFL, dos por partido: anotaciones y estadísticas.
 * Un partido que falla no detiene a los demás.
 */
import { pedir } from "./apisports.ts";
import { rpc, type Base } from "./base.ts";
import { bajas, detalleAmericano, detalleFutbol, lideresJuego, prediccion, previos, type FixtureDetalle, type PrediccionApi } from "./detalle.ts";

type Pendiente = { partido_id: number; externo: string; liga: string; deporte: string; local_externo: string; visitante_externo: string; detalle: boolean; previos: boolean; termino: boolean; prediccion?: boolean; bajas?: boolean };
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
  const guardar: Guardado[] = [], errores: string[] = [];
  let pedidos = 0;
  const intento = async (que: string, f: () => Promise<void>) => { try { await f(); } catch (e) { errores.push(`${que}: ${e instanceof Error ? e.message : String(e)}`); } };

  const futbol = pendientes.filter((p) => p.deporte === "futbol");
  for (const grupo of trozos(futbol.filter((p) => p.detalle), 20)) {
    await intento("futbol", async () => {
      pedidos++;
      const lista = await pedir<FixtureDetalle>("futbol", "/fixtures", { ids: grupo.map((p) => idDe(p.externo)).join("-") });
      for (const f of lista) {
        const p = grupo.find((x) => idDe(x.externo) === f.fixture.id);
        if (p) guardar.push({ partido_id: p.partido_id, datos: detalleFutbol(f), cerrado: p.termino });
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
  const guardados = guardar.length ? await rpc<number>(base, "guardar_detalle", { p: unir(guardar) }) : 0;
  return { pedidos, guardados, errores };
}
