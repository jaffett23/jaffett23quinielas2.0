/**
 * Lo que hace Pronos en cada pasada de la ingesta:
 *   1. Pide la línea del mercado de los partidos que empiezan en 48 horas y aún
 *      no llenó (una petición por partido; si la línea tiene menos de seis horas
 *      no se vuelve a pedir).
 *   2. Decide el marcador con el modelo estadístico y lo guarda con su razón.
 *      Lo ya llenado no se toca. Sin línea, el partido espera a la siguiente pasada.
 *   3. Resuelve los retos y escribe el resumen de las jornadas que cerraron.
 * Nada de esto tumba la corrida: cada paso anota su error y sigue.
 */
import { predecirMarcador, type Mercado } from "@jaffett23/reglas";
import { pedir } from "./apisports.ts";
import { rpc, type Base } from "./base.ts";
import { mercadoDe, type Casa } from "./mercado.ts";
import { escribirRazones, escribirResumen, MODELO_VOZ, type HechosJornada, type ParaRazon } from "./pronos-voz.ts";

type Pendiente = {
  partido_id: number; externo: string; liga: string; deporte: string; marcador_max: number; inicia_en: string; local: string; visitante: string;
  mercado: Mercado | null; mercado_en: string | null;
  previa: { prediccion?: { forma?: [number, number]; ataque?: [number, number]; defensa?: [number, number] }; bajas?: { local: unknown[]; visitante: unknown[] } } | null;
};
export type ResultadoPronos = { pendientes: number; lineas: number; llenados: number; sinLinea: number; razonesEscritas: number; retos: unknown; logros: Record<string, number>; resumenes: number; errores: string[] };

const SEIS_HORAS = 6 * 3600_000;
export const MODELO_MARCADOR = "estadistico-v1";

export async function correrPronos(base: Base, ahora = Date.now()): Promise<ResultadoPronos> {
  const r: ResultadoPronos = { pendientes: 0, lineas: 0, llenados: 0, sinLinea: 0, razonesEscritas: 0, retos: null, logros: {}, resumenes: 0, errores: [] };
  const intento = async (que: string, f: () => Promise<void>) => { try { await f(); } catch (e) { r.errores.push(`${que}: ${e instanceof Error ? e.message : String(e)}`); } };

  await intento("llenar", async () => {
    const pendientes = await rpc<Pendiente[]>(base, "pronos_pendientes");
    r.pendientes = pendientes.length;
    const lineas: ({ partido_id: number } & Mercado)[] = [];
    for (const p of pendientes) {
      if (p.mercado && p.mercado_en && ahora - new Date(p.mercado_en).getTime() < SEIS_HORAS) continue;
      await intento(`línea ${p.externo}`, async () => {
        const [api, id] = p.externo.split(":") as ["futbol" | "americano", string];
        const lista = await pedir<{ bookmakers: Casa[] }>(api, "/odds", api === "futbol" ? { fixture: id } : { game: id });
        const m = mercadoDe(lista[0]?.bookmakers ?? [], p.deporte);
        if (m) { p.mercado = m; lineas.push({ partido_id: p.partido_id, ...m }); }
      });
    }
    if (lineas.length) r.lineas = await rpc<number>(base, "guardar_mercado", { p: lineas });

    const decididos: { p: Pendiente; local: number; visitante: number; insumos: unknown; para: ParaRazon }[] = [];
    for (const p of pendientes) {
      const res = predecirMarcador({ mercado: p.mercado, marcadorMax: p.marcador_max });
      if (!res.ok) { r.sinLinea++; continue; }
      const { local, visitante, esperados, estabilidad, diagnostico } = res.prediccion;
      const pct = (n: number) => Math.round(n * 100);
      decididos.push({
        p, local, visitante,
        insumos: { esperados, estabilidad, diagnostico, alternativas: res.prediccion.alternativas },
        para: {
          partido_id: p.partido_id, liga: p.liga, deporte: p.deporte, local: p.local, visitante: p.visitante, marcador: [local, visitante],
          probabilidades: { local: pct(p.mercado!.local), empate: p.mercado!.empate == null ? null : pct(p.mercado!.empate), visitante: pct(p.mercado!.visitante) },
          total: p.mercado!.total,
          previa: p.previa?.prediccion ? { forma: p.previa.prediccion.forma, ataque: p.previa.prediccion.ataque, defensa: p.previa.prediccion.defensa } : undefined,
          bajas: p.previa?.bajas ? { local: p.previa.bajas.local.length, visitante: p.previa.bajas.visitante.length } : undefined,
        },
      });
    }
    if (!decididos.length) return;
    const voz = await escribirRazones(decididos.map((d) => d.para));
    r.razonesEscritas = voz.escritas;
    if (voz.error) r.errores.push(`razones: ${voz.error}`);
    r.llenados = await rpc<number>(base, "guardar_pronosticos", { p: decididos.map((d) => ({
      partido_id: d.p.partido_id, local: d.local, visitante: d.visitante,
      modelo: voz.escritas ? `${MODELO_MARCADOR}+${MODELO_VOZ}` : MODELO_MARCADOR, insumos: d.insumos, razon: voz.razones.get(d.p.partido_id) ?? null,
    })) });
  });

  await intento("retos", async () => { r.retos = await rpc(base, "resolver_retos"); });
  // Los accesorios de logro (corona, llamas, laureles…) se entregan aquí, con los retos ya resueltos.
  await intento("logros", async () => { r.logros = await rpc<Record<string, number>>(base, "otorgar_logros"); });

  await intento("resúmenes", async () => {
    const jornadas = await rpc<HechosJornada[]>(base, "resumenes_pendientes");
    const listos = [];
    for (const j of jornadas.slice(0, 6)) {
      const x = await escribirResumen(j);
      if (x.error) r.errores.push(`resumen ${j.jornada_id}: ${x.error}`);
      listos.push({ ...x.resumen, idioma: "es", datos: { ...j.hechos, partidos: undefined, modelo: x.escrito ? MODELO_VOZ : "plantilla" } });
    }
    if (listos.length) r.resumenes = await rpc<number>(base, "guardar_resumenes", { p: listos });
  });
  return r;
}
