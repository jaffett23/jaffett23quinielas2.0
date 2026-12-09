/**
 * iOS: registra el teléfono, entrega los tokens de las Live Activities y escribe los widgets.
 *
 *   · iOS 17.2+: el servidor arranca la tarjeta al pitazo con el token de arranque (D3). El token
 *     de cada tarjeta llega aquí cuando la app corre (iOS la despierta un momento para eso) y se
 *     anota en la que el servidor tiene abierta de ese tipo (`actividad_token_actual`, 053).
 *   · iOS 16.4–17.1: no hay arranque remoto. Al abrir la app se pregunta qué partido toca
 *     (`actividad_mia`, la misma regla que el servidor: `elegirTurno`) y se arranca aquí.
 * Todo se pide con `require` después de `fueraDisponible` (ver base.ts: la 2.0.0 no trae los módulos).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";
import { elegirTurno, opcionesDeLiga, propsDe, type PropsWidgets, type Tipo, type Turno } from "@jaffett23/reglas";
import { actividadMia, enlaceDe, fueraDisponible, instalacion, registrarAparato, tokenDeActividad, tokenDeLaActual } from "./base";

type Fabricas = Record<Tipo, import("expo-widgets").LiveActivityFactory<object>>;
type Widgets = { cierra: import("expo-widgets").Widget<PropsWidgets, { liga?: string }>; uep: import("expo-widgets").Widget<PropsWidgets>; jornada: import("expo-widgets").Widget<PropsWidgets, { liga?: string }> };

let fabricas: Fabricas | null = null;
/** Lo que falló aquí (se traga para no tumbar la app): sale en «Enviar diagnóstico». */
const errores: string[] = [];
const anotar = (donde: string) => (e: unknown) => { errores.push(`${new Date().toISOString()} ${donde}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300)); if (errores.length > 30) errores.shift(); };
let widgets: Widgets | null = null;

/** Registrar los diseños es crear las fábricas: desde ahí, una tarjeta que arranque el servidor ya sabe dibujarse. */
function cargar(): boolean {
  if (!fueraDisponible) return false;
  if (!fabricas) try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    fabricas = {
      quiniela: (require("./ios/PartidoQuiniela") as typeof import("./ios/PartidoQuiniela")).default as Fabricas["quiniela"],
      uep: (require("./ios/PartidoUep") as typeof import("./ios/PartidoUep")).default as Fabricas["uep"],
      fantasy: (require("./ios/FantasyJornada") as typeof import("./ios/FantasyJornada")).default as Fabricas["fantasy"],
    };
    widgets = {
      cierra: (require("./ios/CierraPronto") as typeof import("./ios/CierraPronto")).default,
      uep: (require("./ios/UltimoEnPie") as typeof import("./ios/UltimoEnPie")).default,
      jornada: (require("./ios/TuJornada") as typeof import("./ios/TuJornada")).default,
    };
  } catch (e) { anotar("cargar")(e); fabricas = null; widgets = null; return false; }
  return true;
}

/** Las que arrancó la app (16.4–17.1): su id de ActivityKit y de qué partido son. */
const LLAVE_LOCALES = "fuera:locales";
type Locales = Record<string, Turno>;
const leerLocales = async (): Promise<Locales> => JSON.parse((await AsyncStorage.getItem(LLAVE_LOCALES)) ?? "{}") as Locales;
const guardarLocales = (l: Locales) => AsyncStorage.setItem(LLAVE_LOCALES, JSON.stringify(l));

const versionIos = (): number => {
  const [mayor = 0, menor = 0] = String(Platform.Version).split(".").map(Number);
  return mayor + menor / 10;
};
/** Arranque desde el servidor: iOS 17.2 o más. */
const arrancaElServidor = () => versionIos() >= 17.2;

/**
 * Las tarjetas que ya vimos (id de ActivityKit). La app no puede leer de qué partido es una tarjeta
 * que arrancó el servidor; `actividad_token_actual` anota el token en la más nueva de ese tipo. Si
 * se lo diera también una tarjeta vieja que sigue viva (el final aún no llega), el servidor
 * mandaría lo del partido nuevo a la tarjeta vieja: se vio el 8 de diciembre de 2026, dos
 * Roma–Sporting, una congelada en «100:…». Solo la tarjeta que aparece por primera vez entrega.
 */
const LLAVE_VISTAS = "fuera:vistas";
const leerVistas = async (): Promise<string[]> => JSON.parse((await AsyncStorage.getItem(LLAVE_VISTAS)) ?? "[]") as string[];

async function entregarToken(inst: string, tipo: Tipo, id: string, token: string, nueva: boolean) {
  const locales = await leerLocales();
  const local = locales[id];
  if (local) await tokenDeActividad(inst, local.partido_id, local.tipo, token);
  else if (nueva) await tokenDeLaActual(inst, tipo, token);
}

const TIPOS: Tipo[] = ["quiniela", "uep", "fantasy"];

/** A cada tarjeta se le escucha una sola vez por arranque de la app. */
const enganchadas = new Set<string>();

async function engancharTarjetas(inst: string, suscripciones: { remove(): void }[]) {
  if (!fabricas) return;
  const vivas = new Set<string>();
  const vistas = new Set(await leerVistas());
  for (const tipo of TIPOS) {
    const instancias = fabricas[tipo].getInstances();
    // Con más de una desconocida a la vez no se sabe cuál es la del servidor: ninguna entrega.
    const nuevas = instancias.filter((a) => !vistas.has(a.getId()));
    for (const a of instancias) {
      const id = a.getId();
      vivas.add(id);
      const nueva = nuevas.length === 1 && nuevas[0] === a;
      if (enganchadas.has(id)) continue;
      enganchadas.add(id);
      suscripciones.push(a.addPushTokenListener((e) => { void entregarToken(inst, tipo, id, e.pushToken, nueva).catch(() => {}); }));
      const token = await a.getPushToken().catch(() => null);
      if (token) await entregarToken(inst, tipo, id, token, nueva).catch(() => {});
    }
  }
  await AsyncStorage.setItem(LLAVE_VISTAS, JSON.stringify([...vivas]));
  // Lo local de tarjetas que ya no existen se olvida.
  const locales = await leerLocales();
  const quedan = Object.fromEntries(Object.entries(locales).filter(([id]) => vivas.has(id)));
  if (Object.keys(quedan).length !== Object.keys(locales).length) await guardarLocales(quedan);
}

/** iOS 16.4–17.1: la app arranca la tarjeta del partido que toca, si no hay ya una. */
async function arrancarLocal(inst: string, suscripciones: { remove(): void }[]) {
  if (!fabricas || arrancaElServidor()) return;
  const mia = await actividadMia(inst);
  if (!mia || !mia.encendido) return;
  const locales = await leerLocales();
  const actual = Object.values(locales)[0] ?? null;
  const cerradas = new Set(mia.cerradas.map((c) => `${c.tipo}:${c.partido_id}`));
  const candidatos = mia.partidos.map((p) => (cerradas.has(`uep:${p.partido_id}`) ? { ...p, uep: null } : cerradas.has(`quiniela:${p.partido_id}`) ? { ...p, mi_local: null, mi_visitante: null } : p));
  // Fantasy no arranca desde la app (iOS 16.4–17.1): actividad_mia no la trae. Lectura mía, sin confirmar.
  const turno = elegirTurno(candidatos, actual?.tipo === "fantasy" ? null : actual);
  if (!turno || turno.tipo === "fantasy" || (actual && actual.partido_id === turno.partido_id && actual.tipo === turno.tipo)) return;
  const p = mia.partidos.find((x) => x.partido_id === turno.partido_id);
  if (!p) return;
  // Una a la vez: la anterior se cierra antes de abrir la nueva.
  for (const tipo of TIPOS) for (const a of fabricas[tipo].getInstances()) await a.end("immediate").catch(() => {});
  const props = { ...propsDe(p, turno.tipo, Date.now()), idioma: mia.idioma };
  const nueva = fabricas[turno.tipo].start(props, enlaceDe(p.liga, p.partido_id, turno.tipo), new Date(Date.now() + 10 * 60_000));
  const id = nueva.getId();
  await guardarLocales({ [id]: turno });
  suscripciones.push(nueva.addPushTokenListener((e) => { void tokenDeActividad(inst, turno.partido_id, turno.tipo, e.pushToken).catch(() => {}); }));
  const token = await nueva.getPushToken().catch(() => null);
  if (token) await tokenDeActividad(inst, turno.partido_id, turno.tipo, token);
}

/** Con sesión: registra el teléfono y se queda atento. Devuelve con qué soltarlo. */
export function arrancarFuera(): () => void {
  if (!cargar()) return () => {};
  const suscripciones: { remove(): void }[] = [];
  let vivo = true;
  const paso = async () => {
    const inst = await instalacion();
    await registrarAparato(inst, null);
    if (!vivo) return;
    await engancharTarjetas(inst, suscripciones);
    await arrancarLocal(inst, suscripciones);
  };
  void (async () => {
    const { addPushToStartTokenListener } = require("expo-widgets") as typeof import("expo-widgets");
    const inst = await instalacion();
    suscripciones.push(addPushToStartTokenListener((e) => { void registrarAparato(inst, e.activityPushToStartToken).catch(() => {}); }));
    await paso();
  })().catch(anotar("arrancar"));
  const alVolver = AppState.addEventListener("change", (s) => { if (s === "active") void paso().catch(anotar("paso")); });
  return () => { vivo = false; alVolver.remove(); suscripciones.splice(0).forEach((s) => s.remove()); enganchadas.clear(); };
}

/** Lo que dibujan los widgets: lo calcula widgetsDe (reglas) y aquí solo se entrega. */
/**
 * iOS guarda la línea de tiempo en UserDefaults del App Group, que no acepta `null` (NSNull no es
 * un valor de plist): con un solo null la escritura truena y el widget queda vacío (visto en la
 * 2.1.0 interna, 8 dic 2026). Se quitan antes de entregar; los diseños usan `== null`.
 */
const sinNulos = <T,>(x: T): T => JSON.parse(JSON.stringify(x, (_k, v: unknown) => (v === null ? undefined : v))) as T;

export function escribirWidgets(crudas: PropsWidgets): void {
  if (!cargar() || !widgets) return;
  const w = widgets;
  const props = sinNulos(crudas);
  const intenta = (donde: string, f: () => void) => { try { f(); } catch (e) { anotar(donde)(e); } };
  // Una entrada por hora durante tres días: a más de un día del cierre, la cuenta («2 d 3 h») la
  // escribe el diseño con la hora de cada entrada; dentro del último día corre el reloj del sistema.
  const ahora = Date.now();
  const linea = Array.from({ length: 73 }, (_, i) => ({ date: new Date(ahora + i * 3_600_000), props }));
  intenta("widget cierra", () => w.cierra.updateTimeline(linea));
  intenta("widget uep", () => w.uep.updateTimeline(linea));
  intenta("widget jornada", () => w.jornada.updateTimeline(linea));
  const opciones = opcionesDeLiga(props);
  intenta("opciones", () => { w.cierra.setConfigurationParameterEnum("liga", opciones); w.jornada.setConfigurationParameterEnum("liga", opciones); });
}

/** Diagnóstico: arranca las dos tarjetas de prueba (ios/Prueba.tsx), quitando las de antes. */
async function probarTarjetas(): Promise<Record<string, unknown>> {
  const r: Record<string, unknown> = {};
  /* eslint-disable-next-line @typescript-eslint/no-require-imports */
  const { pruebaTexto, pruebaCopia } = require("./ios/Prueba") as typeof import("./ios/Prueba");
  for (const f of [pruebaTexto, pruebaCopia] as import("expo-widgets").LiveActivityFactory<object>[]) {
    for (const a of f.getInstances()) await a.end("immediate").catch(() => {});
  }
  const ahora = Date.now();
  const props = {
    tipo: "quiniela", partido_id: 0, liga: "champions",
    local: { c1: "#DA020E", c2: "#4169E1", abrev: "PRU", patron: "liso" },
    visitante: { c1: "#FFFFFF", c2: "#740C14", abrev: "EBA", patron: "liso" },
    gl: 2, gv: 1, reloj: { texto: "38'", desde: ahora - 38 * 60_000 }, tu: [2, 1], puntos: 3, casillas: [true, true, true], final: false, idioma: "es",
  };
  try { r.prueba_texto = pruebaTexto.start({ texto: "Jaffett23 · prueba 1" }, undefined, new Date(ahora + 15 * 60_000)).getId(); } catch (e) { r.prueba_texto = `error: ${e instanceof Error ? e.message : String(e)}`; }
  try { r.prueba_copia = pruebaCopia.start(props as unknown as import("./ios/PartidoQuiniela").PropsTarjetaQuiniela, undefined, new Date(ahora + 15 * 60_000)).getId(); } catch (e) { r.prueba_copia = `error: ${e instanceof Error ? e.message : String(e)}`; }
  return r;
}

/** Para «Enviar diagnóstico»: si el módulo está, qué guardó el teléfono y qué falló. */
export async function diagnosticoFuera(): Promise<object> {
  const r: Record<string, unknown> = { disponible: fueraDisponible, cargado: cargar(), ios: String(Platform.Version) };
  if (widgets) {
    for (const [k, w] of Object.entries(widgets)) {
      r[`timeline_${k}`] = await w.getTimeline().then((t) => t.length).catch((e: unknown) => `error: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (fabricas) for (const tipo of TIPOS) {
    try { r[`tarjetas_${tipo}`] = fabricas[tipo].getInstances().length; } catch (e) { r[`tarjetas_${tipo}`] = `error: ${e instanceof Error ? e.message : String(e)}`; }
  }
  r.pruebas = await probarTarjetas().catch((e: unknown) => `error: ${e instanceof Error ? e.message : String(e)}`);
  r.errores = errores.slice();
  return r;
}
