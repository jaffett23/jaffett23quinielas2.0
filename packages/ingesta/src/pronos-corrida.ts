/**
 * Lo que hace Pronos en cada pasada de la ingesta:
 *   1. Pide la línea del mercado de los partidos que empiezan en 48 horas y aún
 *      no llenó (una petición por partido; si la línea tiene menos de seis horas
 *      no se vuelve a pedir).
 *   2. Decide el marcador con el modelo estadístico y lo guarda con su razón.
 *      Lo ya llenado no se toca. Sin línea, el partido espera a la siguiente pasada.
 *   3. Elige su equipo de Último en pie en las ligas donde le toca (045 y
 *      packages/reglas/src/pronos-uep.ts): el favorito más claro que tenga libre.
 *      A los partidos de esa jornada que no tienen línea se les pide una vez por
 *      hora, solo dentro de la ventana de 24 horas.
 *   4. Resuelve los retos y escribe el resumen de las jornadas que cerraron.
 * Nada de esto tumba la corrida: cada paso anota su error y sigue.
 */
import { elegirPronosUep, predecirMarcador, sinLineaUep, tocaElegirUep, UEP_PRONOS_VENTANA_HORAS, type Mercado, type PartidoUep } from "@jaffett23/reglas";
import { pedir } from "./apisports.ts";
import { rpc, type Base } from "./base.ts";
import { mercadoDe, type Casa } from "./mercado.ts";
import type { BajaNfl } from "@jaffett23/reglas";
import { escribirRazones, escribirResumen, MODELO_VOZ, type Contador, type HechosJornada, type ParaRazon } from "./pronos-voz.ts";

/**
 * El contador de la voz contra la base (078): `pronos_presupuesto` y `pronos_anotar_consumo`.
 * Si la base no los tiene (078 sin aplicar) o falla, deja escribir: callar a Pronos solo
 * lo decide el tope.
 */
export function contadorDe(base: Base, avisar: (e: string) => void = () => {}): Contador {
  return {
    puede: async () => { try { return (await rpc<{ puede: boolean }>(base, "pronos_presupuesto")).puede !== false; } catch { return true; } },
    anotar: async (uso, u, detalle) => {
      try {
        await rpc(base, "pronos_anotar_consumo", { p_uso: uso, p_modelo: MODELO_VOZ, p_entrada: u.input_tokens, p_salida: u.output_tokens,
          p_cache_lectura: u.cache_read_input_tokens ?? 0, p_cache_escritura: u.cache_creation_input_tokens ?? 0, p_detalle: detalle });
      } catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        if (!/: 404 /.test(m)) avisar(`consumo: ${m.slice(0, 120)}`);  // 404: la 078 aún no está en la base
      }
    },
  };
}

type Pendiente = {
  partido_id: number; externo: string; liga: string; deporte: string; marcador_max: number; inicia_en: string; local: string; visitante: string;
  mercado: Mercado | null; mercado_en: string | null;
  previa: { prediccion?: { forma?: [number, number]; ataque?: [number, number]; defensa?: [number, number] }; bajas?: { nfl?: boolean; local: unknown[] | null; visitante: unknown[] | null } } | null;
  /* 049: en la NFL `bajas` llega de `bajas_nfl` con nfl: true. */
};
type ProbabilidadesBase = { local: number | string; empate: number | string | null; visitante: number | string } | null;
type PendienteUep = {
  liga: string; deporte: string; jornada_id: number; jornada: string; ciclo: number; usados: number[];
  partidos: { partido_id: number; externo: string; inicia_en: string; local_id: number; visitante_id: number; local: string; visitante: string;
              mercado: ProbabilidadesBase; mercado_en: string | null; proveedor: ProbabilidadesBase }[] | null;
};
export type ResultadoUep = { pendientes: number; lineas: number; elegidos: number; esperando: number; elecciones: string[] };
export type ResultadoPronos = { pendientes: number; lineas: number; llenados: number; sinLinea: number; razonesEscritas: number; uep: ResultadoUep; retos: unknown; logros: Record<string, number>; resumenes: number; errores: string[] };
export const resultadoUepVacio = (): ResultadoUep => ({ pendientes: 0, lineas: 0, elegidos: 0, esperando: 0, elecciones: [] });

/**
 * Las bajas como hechos para la razón de Pronos: cuántas por lado y, en la NFL,
 * quiénes con su posición y estatus (decidido por Braulio el 7 de diciembre de
 * 2026). Un lado que el proveedor no mandó no se cuenta como cero.
 */
function paraPronos(b: { nfl?: boolean; local: unknown[] | null; visitante: unknown[] | null }): ParaRazon["bajas"] {
  if (b.local == null && b.visitante == null) return undefined;
  const quienes = (l: unknown[] | null) => (l as BajaNfl[] | null)?.filter((x) => x.tipo !== "tecnica").slice(0, 5)
    .map((x) => `${x.pos ? `${x.pos} ` : ""}${x.jugador} (${x.tipo === "fuera" ? "fuera" : x.tipo === "duda" ? "en duda" : "inactivo"})`) ?? null;
  return {
    local: b.local?.length ?? null, visitante: b.visitante?.length ?? null,
    ...(b.nfl ? { quienes: { local: quienes(b.local), visitante: quienes(b.visitante) } } : {}),
  };
}

/** Los numeric de Postgres pueden llegar como texto. */
const probabilidades = (x: ProbabilidadesBase) => x == null ? null
  : { local: Number(x.local), empate: x.empate == null ? null : Number(x.empate), visitante: Number(x.visitante) };

const SEIS_HORAS = 6 * 3600_000;
export const MODELO_MARCADOR = "estadistico-v1";

export async function correrPronos(base: Base, ahora = Date.now()): Promise<ResultadoPronos> {
  const r: ResultadoPronos = { pendientes: 0, lineas: 0, llenados: 0, sinLinea: 0, razonesEscritas: 0, uep: resultadoUepVacio(), retos: null, logros: {}, resumenes: 0, errores: [] };
  const intento = async (que: string, f: () => Promise<void>) => { try { await f(); } catch (e) { r.errores.push(`${que}: ${e instanceof Error ? e.message : String(e)}`); } };
  const contador = contadorDe(base, (e) => r.errores.push(e));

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
          bajas: p.previa?.bajas ? paraPronos(p.previa.bajas) : undefined,
        },
      });
    }
    if (!decididos.length) return;
    const voz = await escribirRazones(decididos.map((d) => d.para), contador);
    r.razonesEscritas = voz.escritas;
    if (voz.error) r.errores.push(`razones: ${voz.error}`);
    r.llenados = await rpc<number>(base, "guardar_pronosticos", { p: decididos.map((d) => ({
      partido_id: d.p.partido_id, local: d.local, visitante: d.visitante,
      modelo: voz.escritas ? `${MODELO_MARCADOR}+${MODELO_VOZ}` : MODELO_MARCADOR, insumos: d.insumos, razon: voz.razones.get(d.p.partido_id) ?? null,
    })) });
  });

  await intento("último en pie", async () => { r.uep = await elegirUltimoEnPie(base, ahora, (e) => r.errores.push(e)); });

  await intento("retos", async () => { r.retos = await rpc(base, "resolver_retos"); });
  // Los accesorios de logro (corona, llamas, laureles…) se entregan aquí, con los retos ya resueltos.
  await intento("logros", async () => { r.logros = await rpc<Record<string, number>>(base, "otorgar_logros"); });

  await intento("resúmenes", async () => {
    const jornadas = await rpc<HechosJornada[]>(base, "resumenes_pendientes");
    const listos = [];
    for (const j of jornadas.slice(0, 6)) {
      const x = await escribirResumen(j, contador);
      if (x.error) r.errores.push(`resumen ${j.jornada_id}: ${x.error}`);
      listos.push({ ...x.resumen, idioma: "es", datos: { ...j.hechos, partidos: undefined, modelo: x.escrito ? MODELO_VOZ : "plantilla" } });
    }
    if (listos.length) r.resumenes = await rpc<number>(base, "guardar_resumenes", { p: listos });
  });
  return r;
}

/**
 * Último en pie: una elección por liga y jornada, la del favorito más claro que
 * tenga libre. Las comprobaciones (cierre, vidas, equipo repetido, ciclo nuevo)
 * son las de la base, las mismas que para cualquiera.
 */
export async function elegirUltimoEnPie(base: Base, ahora: number, error: (e: string) => void): Promise<ResultadoUep> {
  const r = resultadoUepVacio();
  const pendientes = await rpc<PendienteUep[]>(base, "pronos_uep_pendientes", { p_horas: UEP_PRONOS_VENTANA_HORAS });
  r.pendientes = pendientes.length;
  // La línea de los partidos que no la tienen: una vez por hora (la pasada de los minutos 0 a 4).
  const tocaPedir = new Date(ahora).getUTCMinutes() < 5;
  const elecciones: { partido_id: number; equipo_id: number }[] = [];

  for (const liga of pendientes) {
    const partidos: PartidoUep[] = (liga.partidos ?? []).map((p) => ({
      partidoId: p.partido_id, localId: p.local_id, visitanteId: p.visitante_id, iniciaEn: p.inicia_en,
      mercado: probabilidades(p.mercado), proveedor: probabilidades(p.proveedor),
    }));
    if (tocaPedir) {
      const faltan = new Set(sinLineaUep(partidos, ahora));
      const lineas: ({ partido_id: number } & Mercado)[] = [];
      for (const p of (liga.partidos ?? []).filter((x) => faltan.has(x.partido_id))) {
        try {
          const [api, id] = p.externo.split(":") as ["futbol" | "americano", string];
          const lista = await pedir<{ bookmakers: Casa[] }>(api, "/odds", api === "futbol" ? { fixture: id } : { game: id });
          const m = mercadoDe(lista[0]?.bookmakers ?? [], liga.deporte);
          if (!m) continue;
          lineas.push({ partido_id: p.partido_id, ...m });
          const enLista = partidos.find((x) => x.partidoId === p.partido_id);
          if (enLista) enLista.mercado = { local: m.local, empate: m.empate, visitante: m.visitante };
        } catch (e) { error(`línea uep ${p.externo}: ${e instanceof Error ? e.message : String(e)}`); }
      }
      if (lineas.length) r.lineas += await rpc<number>(base, "guardar_mercado", { p: lineas });
    }
    if (!tocaElegirUep(partidos, ahora)) { r.esperando++; continue; }
    const e = elegirPronosUep(partidos, liga.usados ?? [], ahora);
    if (!e) { r.esperando++; continue; }
    elecciones.push({ partido_id: e.partidoId, equipo_id: e.equipoId });
    const p = liga.partidos!.find((x) => x.partido_id === e.partidoId)!;
    const equipo = e.equipoId === p.local_id ? p.local : p.visitante;
    r.elecciones.push(`${liga.liga} ${liga.jornada}: ${equipo} (${Math.round(e.probabilidad * 100)} % por ${e.fuente}${e.reinicia ? ", ciclo nuevo" : ""})`);
  }

  if (elecciones.length) {
    const g = await rpc<{ elegidos: number; errores: { partido_id: number; error: string }[] }>(base, "guardar_uep_pronos", { p: elecciones });
    r.elegidos = g.elegidos;
    for (const x of g.errores ?? []) error(`uep ${x.partido_id}: ${x.error}`);
  }
  return r;
}
