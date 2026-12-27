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

const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/**
 * Si el servidor no tiene abierta ninguna de ese tipo, la tarjeta quedó huérfana: ya le soltó el
 * turno y su final no tiene a dónde llegar (18 dic 2026: Frosinone–Lazio congelada en 0–0 y 45:00
 * con el partido 0–2). Antes de quitarla se pregunta dos veces más, porque el servidor anota la
 * tarjeta después de mandarla y el token puede llegar unos segundos antes que la fila.
 */
const REINTENTOS_MS = [15_000, 45_000];

type Tarjeta = { getId(): string; end(p: "immediate"): Promise<void> };
/** Una entrega a la vez por tarjeta y token: el escucha y cada vuelta a la app no se enciman. */
const entregando = new Set<string>();

async function entregarToken(inst: string, tipo: Tipo, a: Tarjeta, token: string) {
  const llave = `${a.getId()}:${token}`;
  if (entregando.has(llave)) return;
  entregando.add(llave);
  try {
    const local = (await leerLocales())[a.getId()];
    if (local) { await tokenDeActividad(inst, local.partido_id, local.tipo, token); return; }
    if (await tokenDeLaActual(inst, tipo, token)) return;
    for (const ms of REINTENTOS_MS) {
      await dormir(ms);
      if (await tokenDeLaActual(inst, tipo, token)) return;
    }
    await a.end("immediate").catch(anotar("terminar huérfana"));
  } finally { entregando.delete(llave); }
}

const TIPOS: Tipo[] = ["quiniela", "uep", "fantasy"];

/** Cada cuánto se busca una tarjeta nueva mientras la app corre. */
const CADA_VIGILANCIA_MS = 5_000;

/** A cada tarjeta se le pone escucha una sola vez por arranque de la app. */
const enganchadas = new Set<string>();

/**
 * Una sola tarjeta de cada tipo. El servidor lleva una abierta por teléfono, pero la app no puede
 * leer de qué partido o jornada es una tarjeta que arrancó él. Antes, con dos desconocidas del
 * mismo tipo, ninguna entregaba su token; sin token no llegaba ni el final ni el «termina», y cada
 * arranque nuevo se apilaba (19 dic 2026: cuatro de Fantasy a la vez, dos J16 idénticas). Ahora,
 * de cada tipo se queda una y las demás se quitan; la que queda entrega su token a la que el
 * servidor tiene abierta de ese tipo. Cualquiera sirve: cada envío reemplaza todo lo que enseña.
 * Si el servidor no tiene ninguna abierta de ese tipo, también se quita (entregarToken).
 */
async function engancharTarjetas(inst: string, suscripciones: { remove(): void }[]) {
  if (!fabricas) return;
  const locales = await leerLocales();
  const vivas = new Set<string>();
  for (const tipo of TIPOS) {
    const todas = fabricas[tipo].getInstances();
    const remotas = todas.filter((a) => !locales[a.getId()]);
    const queda = remotas[remotas.length - 1];
    for (const a of remotas) if (a !== queda) await a.end("immediate").catch(anotar("terminar repetida"));
    for (const a of todas) {
      if (!locales[a.getId()] && a !== queda) continue;
      vivas.add(a.getId());
      if (!enganchadas.has(a.getId())) {
        enganchadas.add(a.getId());
        suscripciones.push(a.addPushTokenListener((e) => { void entregarToken(inst, tipo, a, e.pushToken).catch(() => {}); }));
      }
      // En cada vuelta a la app: la fila abierta pudo cambiar (Fantasy vuelve entre partidos).
      const token = await a.getPushToken().catch(() => null);
      if (token) void entregarToken(inst, tipo, a, token).catch(() => {});
    }
  }
  // Lo local de tarjetas que ya no existen se olvida.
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
  const nueva = fabricas[turno.tipo].start(props, enlaceDe(p.liga, p.partido_id, turno.tipo));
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
  // Una tarjeta que arranca el servidor no avisa a JavaScript: iOS despierta la app unos segundos en
  // segundo plano, pero sin pasar a «active», y nadie la enganchaba. Sin token no recibe marcador ni
  // final (25 dic 2026: dos tarjetas de la NFL trabadas). Se mira si hay una nueva; sin ella, no
  // sale ninguna petición.
  let ocupado = false;
  const vigilar = setInterval(() => {
    if (ocupado || !fabricas) return;
    try {
      if (!TIPOS.some((t) => fabricas![t].getInstances().some((a) => !enganchadas.has(a.getId())))) return;
    } catch { return; }
    ocupado = true;
    void paso().catch(anotar("vigilar")).finally(() => { ocupado = false; });
  }, CADA_VIGILANCIA_MS);
  void (async () => {
    const { addPushToStartTokenListener } = require("expo-widgets") as typeof import("expo-widgets");
    const inst = await instalacion();
    suscripciones.push(addPushToStartTokenListener((e) => { void registrarAparato(inst, e.activityPushToStartToken).catch(() => {}); }));
    await paso();
  })().catch(anotar("arrancar"));
  const alVolver = AppState.addEventListener("change", (s) => { if (s !== "active") return; void quitarPruebas().catch(anotar("quitar pruebas")); void paso().catch(anotar("paso")); });
  return () => { vivo = false; clearInterval(vigilar); alVolver.remove(); suscripciones.splice(0).forEach((s) => s.remove()); enganchadas.clear(); };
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

/**
 * Para encontrar qué pieza deja vacía la tarjeta de la quiniela (26 dic 2026): cuatro tarjetas con
 * los mismos datos de la que falló, la del diseño del 14 de diciembre completa («bde») y una por
 * pieza. La que salga vacía dice cuál es. Se quitan al volver a la app.
 */
const PRUEBAS = ["bde", "b", "d", "e"];
type Fabrica = import("expo-widgets").LiveActivityFactory<object>;
const deEquipo = (c1: string, c2: string, abrev: string, nombre: string) => ({ c1, c2, abrev, nombre, patron: "liso" });
const fabricaPrueba = () => (require("./ios/PartidoQuiniela") as typeof import("./ios/PartidoQuiniela")).pruebaQuiniela as Fabrica;

async function quitarPruebas() {
  for (const a of fabricaPrueba().getInstances()) await a.end("immediate").catch(anotar("terminar prueba"));
}

export async function probarTarjetas(): Promise<object> {
  if (!cargar()) return {};
  await quitarPruebas();
  const r: Record<string, string> = {};
  for (const prueba of PRUEBAS) {
    try {
      r[prueba] = fabricaPrueba().start({ tipo: "quiniela", partido_id: 571, liga: "nfl", local: deEquipo("#4f2683", "#ffc62f", "MIN", "Vikings"), visitante: deEquipo("#5a1414", "#ffb612", "WSH", "Commanders"),
        gl: 10, gv: 3, tu: [31, 27], puntos: 1, casillas: [false, false, true], final: false, reloj: { texto: "Q3 11:28", desde: null }, idioma: "es", prueba }).getId();
    } catch (e) { r[prueba] = `error: ${e instanceof Error ? e.message : String(e)}`; }
  }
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
  r.errores = errores.slice();
  return r;
}
