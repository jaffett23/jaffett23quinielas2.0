/**
 * Una corrida de la ingesta: qué ligas, pedirlas, aplicarlas, calificar y
 * dejarlo anotado. La llaman la CLI y la tarea programada de Vercel.
 *
 * - `vivo`: solo las ligas que Postgres dice que tienen algo en juego.
 * - `completo`: todas, para que un cambio de horario o un aplazado llegue
 *   aunque no haya partido cerca.
 * - `manual`: las que se pidan por nombre.
 *
 * Una liga que falla no detiene a las demás: queda su error en la bitácora y
 * la corrida sigue. Calificar va después y solo si algo cambió. Al final se
 * pide el detalle (eventos, estadísticas, alineaciones) de lo que está en
 * juego, por empezar o recién terminado.
 */
import { rpc, type Base } from "./base.ts";
import { cargaDe } from "./cargar.ts";
import { registrarConsumo, type Consumo } from "./consumo.ts";
import { borrarCuentasVencidas, type ResultadoCuentas } from "./cuentas.ts";
import { correrDetalles, type ResultadoDetalles } from "./detalles.ts";
import { correrAvisos, type ResultadoAvisos } from "./avisos.ts";
import { correrCotejo, type ResultadoCotejo } from "./cotejo.ts";
import { avisarIncidencias, type ResultadoIncidencias } from "./incidencias.ts";
import { LIGAS } from "./ligas.ts";
import { correrLigaDatos, type ResultadoLigaDatos } from "./ligas-datos.ts";
import { correrNoticias, type ResultadoNoticias } from "./noticias.ts";
import { correrPronos, resultadoUepVacio, type ResultadoPronos } from "./pronos-corrida.ts";
import { avisarPruebaAndroid, type ResultadoPruebaAndroid } from "./prueba-android.ts";
import { correrPronosFantasy, type ResultadoPronosFantasy } from "./pronos-fantasy.ts";
import { correrSimulacion, type ResultadoSimulacion } from "./simulacion.ts";
import { correrSimulacionFutbol, type ResultadoSimulacionFutbol } from "./simulacion-futbol.ts";

export type Modo = "vivo" | "completo" | "manual";
export type ResultadoLiga = { liga: string; partidos?: number; cambios?: number; ms: number; error?: string };
/** Lo que hizo `pozos_resolver()` (040): pozos que cerraron, se repartieron o se cancelaron por falta de gente. */
export type ResultadoPozos = { cerrados: number; repartidos: number; cancelados: number };
export type Resultado = { modo: Modo; ligas: ResultadoLiga[]; calificados: number; detalles: ResultadoDetalles; ligaDatos: ResultadoLigaDatos; simulacion: ResultadoSimulacion; simulacionFutbol: ResultadoSimulacionFutbol; noticias: ResultadoNoticias; pronos: ResultadoPronos; pronosFantasy: ResultadoPronosFantasy; pozos: ResultadoPozos | { error: string }; coronadas: Record<string, unknown> | { error: string }; cuentas: ResultadoCuentas | null; cotejo: ResultadoCotejo | null; consumo: Consumo[]; incidencias: ResultadoIncidencias; pruebaAndroid: ResultadoPruebaAndroid; avisos: ResultadoAvisos; ms: number };

type Respuesta = { partidos: number; cambios: number };

export async function correr(base: Base, modo: Modo, pedidas: string[] = [], ahora = new Date()): Promise<Resultado> {
  const t0 = Date.now();
  let claves: string[];
  if (modo === "vivo") claves = (await rpc<{ clave: string }[]>(base, "ligas_por_ingerir")).map((f) => f.clave);
  else if (modo === "manual" && pedidas.length) claves = pedidas;
  else claves = LIGAS.map((l) => l.clave);

  const desconocidas = claves.filter((c) => !LIGAS.some((l) => l.clave === c));
  if (modo === "manual" && desconocidas.length) throw new Error(`Liga desconocida: ${desconocidas.join(", ")}. Hay: ${LIGAS.map((l) => l.clave).join(", ")}`);

  const ligas: ResultadoLiga[] = [];
  for (const liga of LIGAS.filter((l) => claves.includes(l.clave))) {
    const t = Date.now();
    let fila: ResultadoLiga;
    try {
      const r = await rpc<Respuesta>(base, "ingesta_liga", { p: await cargaDe(liga, ahora) });
      fila = { liga: liga.clave, partidos: r.partidos, cambios: r.cambios, ms: Date.now() - t };
    } catch (e) {
      fila = { liga: liga.clave, ms: Date.now() - t, error: e instanceof Error ? e.message : String(e) };
    }
    ligas.push(fila);
    // La bitácora nunca tumba la corrida.
    await rpc(base, "registrar_ingesta", { p_liga: fila.liga, p_modo: modo, p_duro_ms: fila.ms, p_partidos: fila.partidos ?? null, p_cambios: fila.cambios ?? null, p_error: fila.error ?? null }).catch(() => {});
  }

  // La segunda fuente de horarios (033), en la pasada completa: ESPN contra lo que mandó API-Sports.
  const cotejo = modo === "vivo" ? null : await correrCotejo(base, ahora).catch((e): ResultadoCotejo => ({ ligas: 0, cotejados: 0, corregidos: 0, errores: [e instanceof Error ? e.message : String(e)] }));

  let calificados = 0;
  if (ligas.some((l) => (l.cambios ?? 0) > 0)) calificados = (await rpc<{ partidos: number }>(base, "calificar")).partidos;
  // El detalle va después del calendario: así ya se sabe qué empezó y qué terminó.
  let detalles: ResultadoDetalles;
  try { detalles = await correrDetalles(base); }
  catch (e) { detalles = { pedidos: 0, guardados: 0, errores: [e instanceof Error ? e.message : String(e)] }; }
  // Posiciones y líderes, cuando toca. Y las ediciones de Último en pie, por si llegó una temporada nueva.
  let ligaDatos: ResultadoLigaDatos;
  try { ligaDatos = await correrLigaDatos(base, ligas.filter((l) => (l.cambios ?? 0) > 0).map((l) => l.liga), ahora.getTime()); }
  catch (e) { ligaDatos = { pedidos: 0, guardados: 0, errores: [e instanceof Error ? e.message : String(e)] }; }
  // El simulador de postemporada (072): solo corre si cambió un resultado, un estatus o una división.
  const simulacion = await correrSimulacion(base);
  // Los de la Champions y la Liga MX (077): igual, cada uno con su huella.
  const simulacionFutbol = await correrSimulacionFutbol(base);
  if (modo !== "vivo") await rpc(base, "uep_asegurar_todas").catch(() => {});
  // Las noticias no gastan cupo de API-Sports: son RSS, y se piden como mucho cada media hora.
  const noticias = await correrNoticias(base).catch((e): ResultadoNoticias => ({ feeds: 0, guardadas: 0, errores: [e instanceof Error ? e.message : String(e)] }));
  // Pronos llena lo que empieza en 48 horas, y después se resuelven los retos y los resúmenes.
  const pronos = await correrPronos(base, ahora.getTime()).catch((e): ResultadoPronos => ({ pendientes: 0, lineas: 0, llenados: 0, sinLinea: 0, razonesEscritas: 0, uep: resultadoUepVacio(), retos: null, logros: {}, resumenes: 0, errores: [e instanceof Error ? e.message : String(e)] }));
  // Pronos en Fantasy (084): arma o cambia cuando faltan 24 horas para la jornada, en las ligas encendidas.
  const pronosFantasy = await correrPronosFantasy(base).catch((e): ResultadoPronosFantasy => ({ pendientes: 0, guardados: [], sinTocar: [], errores: [e instanceof Error ? e.message : String(e)] }));
  // Los pozos de los grupos: cierran con el primer partido y se reparten con la jornada ya calificada.
  const pozos = await rpc<ResultadoPozos>(base, "pozos_resolver").catch((e): { error: string } => ({ error: e instanceof Error ? e.message : String(e) }));
  // Campeones (063): corona cada temporada 12 horas después de calificado su último partido.
  // Va antes de los avisos para que el de la coronación (070) salga en esta misma pasada.
  const coronadas = await rpc<Record<string, unknown>>(base, "coronar_pendientes").catch((e): { error: string } => ({ error: e instanceof Error ? e.message : String(e) }));
  // Las cuentas que pidieron borrarse hace más de 14 días, solo en la pasada completa.
  const cuentas = modo === "vivo" ? null : await borrarCuentasVencidas(base).catch((e): ResultadoCuentas => ({ vencidas: 0, borradas: 0, errores: [e instanceof Error ? e.message : String(e)] }));
  // Al final, lo que el proveedor dice que llevamos hoy: es lo que lee el medidor.
  const consumo = await registrarConsumo(base);
  // Después del consumo, que es una de las dos incidencias que se avisan por correo.
  const incidencias = await avisarIncidencias(base).catch((e): ResultadoIncidencias => ({ enviadas: 0, a: 0, error: e instanceof Error ? e.message : String(e) }));
  // Quien pidió entrar a la prueba de Android (092): un correo a quien administra, una vez por petición.
  const pruebaAndroid = await avisarPruebaAndroid(base).catch((e): ResultadoPruebaAndroid => ({ avisadas: 0, error: e instanceof Error ? e.message : String(e) }));
  // Las notificaciones al final: para entonces ya se calificó, se resolvieron los retos y cerraron las jornadas.
  const avisos = await correrAvisos(base).catch((e): ResultadoAvisos => ({ generados: 0, enviados: 0, mensajes: 0, errores: [e instanceof Error ? e.message : String(e)] }));
  return { modo, ligas, calificados, detalles, ligaDatos, simulacion, simulacionFutbol, noticias, pronos, pronosFantasy, pozos, coronadas, cuentas, cotejo, consumo, incidencias, pruebaAndroid, avisos, ms: Date.now() - t0 };
}
