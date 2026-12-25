/**
 * El partido fuera de la app (decidido por Braulio el 7 y 8 de diciembre de 2026,
 * docs/etapa-6/decisiones.md §4). Después de cada consulta en vivo:
 *   · iOS: Live Activities directo a APNs (no por Expo: su servicio no las manda). HTTP/2 con
 *     un JWT ES256 firmado con la llave .p8 de la v1 (APNS_LLAVE, APNS_LLAVE_ID, APNS_EQUIPO).
 *     La llave NO se revoca: la v1 la sigue usando.
 *   · Android: push de solo datos por Expo; la app despierta y redibuja su notificación fija.
 * Qué partido, qué se enseña y cuándo se manda lo decide packages/reglas/src/actividad.ts.
 *
 * Trampas, ya documentadas por Expo (expo-widgets 58):
 *   · `content-state` es `{ name, props }` con `props` en TEXTO JSON. Con los campos sueltos
 *     Apple contesta 200 y no actualiza nada.
 *   · Arrancar desde el servidor exige `alert`, o no arranca.
 *   · El tema es `<bundle>.push-type.liveactivity` y la cabecera `apns-push-type: liveactivity`.
 *   · Un token de una app de desarrollo (Xcode o development client) solo sirve con el servidor
 *     sandbox de Apple. Las internas de EAS (ad hoc, perfil `preview`) y las de tienda usan el de
 *     producción.
 */
import { createPrivateKey, sign } from "node:crypto";
import { connect, type ClientHttp2Session } from "node:http2";
import { afinarDesde, avisoArranque, debeMandar, elegirTurno, huella, prioridad, propsDe, propsFantasy, type Enviado, type FantasyActividad, type PartidoActividad, type Props, type Tipo, type Turno } from "@jaffett23/reglas";
import { rpc, type Base } from "./base.ts";

export const BUNDLE = "com.jaffett23.app";
/** Los nombres con que la app registra cada actividad (`createLiveActivity`). */
export const NOMBRE_ACTIVIDAD: Record<Tipo, string> = { quiniela: "PartidoQuiniela", uep: "PartidoUep", fantasy: "FantasyJornada" };
const MIN = 60;
/** Pasa a `true` cuando la tarjeta con reloj corriendo esté en todos los iPhone (OTA production). */
export const SOLO_ANDROID_CON_MINUTO = false;

/** Cuánto se espera el token de una tarjeta de iOS antes de soltarle el turno a otra. */
export const ESPERA_TOKEN_MS = 10 * 60_000;

/** En Fantasy, `partido_id` es el id de la jornada (actividades_candidatas lo da así, 056). */
type Actual = { partido_id: number; tipo: Tipo; token: string | null; huella: string | null; reloj_desde: string | null; iniciada_en: string; envios: number } | null;
export type Candidato = {
  instalacion: string; plataforma: "ios" | "android"; token: string | null; entorno: "produccion" | "desarrollo";
  idioma: "es" | "en"; encendido: boolean; actual: Actual; cerradas: Turno[]; partidos: PartidoActividad[];
  /** Tu jornada de Fantasy con algo que contar (solo iOS; Android no tiene diseño todavía). */
  fantasy?: FantasyActividad | null;
};
type Evento = "start" | "update" | "end";
type Anotacion = { instalacion: string; partido_id: number; tipo: Tipo; huella?: string | null; reloj_desde?: number | null; terminar?: string | null; token_muerto?: boolean; arranque_muerto?: boolean; inicio?: boolean };
export type Envio = { candidato: Candidato; evento: Evento; props: Props; prioridad: 5 | 10; terminar: string | null; anotar: Anotacion };

const enviadoDe = (a: Actual): Enviado => a?.huella ? { huella: a.huella, desde: a.reloj_desde ? Date.parse(a.reloj_desde) : null } : null;

/** Lo que se enseña de un turno y si ya no queda nada en juego (con qué motivo se cierra). */
type Vista = { props: Props; vivo: boolean; motivo: "final" | "turno" };

/** Lo que hay que mandar a un aparato en esta pasada. Puro: lo prueba actividades.test.ts. */
export function planear(c: Candidato, ahora: number): Envio[] {
  const envios: Envio[] = [];
  // Android enseña el minuto quieto («38'», «90+4'»): cada minuto nuevo es un cambio que se manda.
  // En iOS el reloj corre con segundos en el teléfono y se detiene en 45:00 o 90:00; el añadido
  // llega aparte («+4»). Braulio, 14 de diciembre de 2026 (artefacto 60), sobre lo del 8 de
  // diciembre (minuto quieto también en iOS, porque el reloj se pasaba de 90 y se cortaba).
  // iOS también recibe cada minuto, por decisión de Braulio (14 dic 2026, 14:20 CDMX: «me gusta el
  // envío de cada minuto… que esté lo más actualizado a lo real posible»): cada envío corrige el
  // arranque del reloj con afinarDesde. Con `true`, iOS solo recibiría cambios de lo visible.
  const conMinuto = c.plataforma === "android" || SOLO_ANDROID_CON_MINUTO === false;
  const nota = (props: Props, terminar: string | null, inicio = false): Anotacion => ({
    instalacion: c.instalacion, partido_id: props.partido_id, tipo: props.tipo, huella: huella(props, conMinuto), reloj_desde: props.reloj.desde, terminar,
    ...(inicio ? { inicio } : {}),
  });
  const actual = c.actual;

  // Apagado en Yo: se termina lo que haya.
  if (!c.encendido) {
    if (actual) envios.push({ candidato: c, evento: "end", props: propsVacias(actual), prioridad: 5, terminar: "apagado", anotar: { instalacion: c.instalacion, partido_id: actual.partido_id, tipo: actual.tipo, terminar: "apagado" } });
    return envios;
  }

  const cerradas = new Set(c.cerradas.map((t) => `${t.tipo}:${t.partido_id}`));
  const disponibles = c.partidos.filter((p) => !cerradas.has(`quiniela:${p.partido_id}`) || (p.uep != null && !cerradas.has(`uep:${p.partido_id}`)));
  const fantasy = c.fantasy && !cerradas.has(`fantasy:${c.fantasy.jornada_id}`) ? c.fantasy : null;
  const turno = elegirTurno(disponibles.map((p) => cerradas.has(`uep:${p.partido_id}`) ? { ...p, uep: null } : cerradas.has(`quiniela:${p.partido_id}`) ? { ...p, mi_local: null, mi_visitante: null } : p),
    actual ? { partido_id: actual.partido_id, tipo: actual.tipo } : null, fantasy);

  const vistaDe = (t: Turno): Vista | null => {
    if (t.tipo === "fantasy") {
      const f = c.fantasy;
      if (!f || f.jornada_id !== t.partido_id) return null;
      // Sin nadie en juego: terminó el día (vuelve al siguiente partido) o la jornada. Si ya no
      // queda nadie por jugar, se espera a que la jornada se cierre (la ingesta la cierra cada 5
      // minutos) para que el final traiga los retos y lo que subió el presupuesto.
      const ultimo = f.jugando === 0 && f.por_jugar === 0;
      return { props: propsFantasy(f), vivo: f.en_juego || (ultimo && !f.cerrada), motivo: f.cerrada || ultimo ? "final" : "turno" };
    }
    const p = c.partidos.find((x) => x.partido_id === t.partido_id);
    return p ? { props: propsDe(p, t.tipo, ahora), vivo: p.estatus === "en_curso", motivo: "final" } : null;
  };

  if (actual) {
    const v = vistaDe(actual);
    // Fantasy esperando el cierre de su jornada sigue siendo suya mientras nadie más pida el turno.
    const sigue = (turno && turno.partido_id === actual.partido_id && turno.tipo === actual.tipo) || (!turno && actual.tipo === "fantasy" && !!v?.vivo);
    // En iOS, soltar una tarjeta que aún no manda su token es dejarla huérfana: el final o el
    // «termina» no tienen a dónde ir y se queda congelada (18 dic 2026: Frosinone–Lazio en 0–0 y
    // 45:00 con el partido 0–2, porque Fantasy tomó el turno a los 3 minutos). Se le dan unos
    // minutos para que el teléfono lo mande; luego se suelta como siempre.
    const sinToken = c.plataforma === "ios" && !actual.token && ahora - Date.parse(actual.iniciada_en) < ESPERA_TOKEN_MS;
    if (!sigue && sinToken) return envios;
    if (!sigue) {
      // Terminó lo que seguía: se manda el final, que se queda unos minutos. Si no, perdió el turno.
      // El final va como «end» con su marcador: iOS solo respeta la hora de retiro (dismissal-date)
      // en un «end». Como «update» se quedaba horas en la pantalla de bloqueo (18 dic 2026, Lecce
      // 1–5 Inter con «Final» tres horas después).
      if (v && !v.vivo) {
        envios.push({ candidato: c, evento: "end", props: v.props, prioridad: 10, terminar: "final", anotar: nota(v.props, v.motivo) });
      } else {
        // Sin vista (lo que seguía ya no está en los datos) se retira al momento: unas props vacías
        // con 15 minutos dejaban una tarjeta «Final 0–0» sin equipos, y en una de Fantasy cambiaban
        // hasta el diseño, porque el nombre viaja con las props (21 dic 2026, dos jornadas de
        // Fantasy en juego a la vez: la otra le ganó el turno a la que estaba en pantalla).
        envios.push({ candidato: c, evento: "end", props: v?.props ?? propsVacias(actual), prioridad: 5, terminar: "turno",
          anotar: { instalacion: c.instalacion, partido_id: actual.partido_id, tipo: actual.tipo, terminar: v ? "turno" : "final" } });
      }
    } else if (v) {
      const previo = enviadoDe(actual);
      // El arranque del reloj se afina con cada lectura, sin brincos (afinarDesde, en reglas).
      if (v.props.reloj.desde != null) v.props = { ...v.props, reloj: { ...v.props.reloj, desde: afinarDesde(previo?.desde ?? null, v.props.reloj.desde) } } as Props;
      if (debeMandar(previo, v.props, conMinuto)) envios.push({ candidato: c, evento: "update", props: v.props, prioridad: prioridad(previo, v.props), terminar: null, anotar: nota(v.props, null) });
      return envios;
    }
  }
  if (turno && !(actual && turno.partido_id === actual.partido_id && turno.tipo === actual.tipo)) {
    const v = vistaDe(turno);
    if (v && v.vivo) envios.push({ candidato: c, evento: "start", props: v.props, prioridad: 10, terminar: null, anotar: nota(v.props, null, true) });
  }
  return envios;
}

function propsVacias(a: NonNullable<Actual>): Props {
  const eq = { abrev: "", c1: null, c2: null, patron: null };
  return { tipo: "quiniela", partido_id: a.partido_id, liga: "", local: eq, visitante: eq, gl: 0, gv: 0, reloj: { texto: "", desde: null }, tu: [0, 0], puntos: 0, casillas: [false, false, false], final: true };
}

/** A dónde abre la tarjeta. La app arma el mismo para las suyas (fuera/base.ts). */
export const enlaceActividad = (p: Props) => p.tipo === "fantasy"
  ? `jaffett23://fantasy/${p.liga}`
  : `jaffett23://liga/${p.liga}?partido=${p.partido_id}&actividad=${p.tipo}`;

/** El cuerpo para APNs, tal como lo lee expo-widgets. */
export function cuerpoApns(e: Pick<Envio, "evento" | "props" | "terminar"> & { idioma: "es" | "en" }, ahora: number): object {
  const t = Math.floor(ahora / 1000);
  const aps: Record<string, unknown> = {
    timestamp: t,
    event: e.evento,
    // El idioma viaja con las props: la tarjeta trae sus textos en los dos idiomas (no puede importar).
    "content-state": { name: NOMBRE_ACTIVIDAD[e.props.tipo], props: JSON.stringify({ ...e.props, idioma: e.idioma }) },
  };
  // Sin noticias en 10 minutos, iOS la marca como vieja. En un «end» no va: el final no envejece y se
  // queda 15 minutos, así que a los 10 iOS lo volvía a dibujar para nada (25 dic 2026: Bears–Packers
  // terminó a las 15:19 CDMX, venció a las 15:29:35 y a las 15:30 la tarjeta estaba en blanco).
  if (e.evento !== "end") aps["stale-date"] = t + 10 * MIN;
  if (e.evento === "start") {
    const aviso = avisoArranque(e.props, e.idioma);
    aps["attributes-type"] = "LiveActivityAttributes";
    aps.attributes = { url: enlaceActividad(e.props) };
    aps.alert = { title: aviso.titulo, body: aviso.cuerpo };
  }
  if (e.terminar === "final") aps["dismissal-date"] = t + 15 * MIN;
  if (e.evento === "end") aps["dismissal-date"] = e.terminar === "final" ? t + 15 * MIN : t;
  return { aps };
}

// ── APNs ────────────────────────────────────────────────────────────────────

type Llave = { pem: string; id: string; equipo: string };
function llaveDelEntorno(): Llave | null {
  const pem = process.env.APNS_LLAVE?.replace(/\\n/g, "\n"), id = process.env.APNS_LLAVE_ID, equipo = process.env.APNS_EQUIPO;
  return pem && id && equipo ? { pem, id, equipo } : null;
}
const b64 = (x: Buffer | string) => Buffer.from(x).toString("base64url");
export function jwtApns(l: Llave, ahora: number): string {
  const cabeza = b64(JSON.stringify({ alg: "ES256", kid: l.id })), cuerpo = b64(JSON.stringify({ iss: l.equipo, iat: Math.floor(ahora / 1000) }));
  const firma = sign("sha256", Buffer.from(`${cabeza}.${cuerpo}`), { key: createPrivateKey(l.pem), dsaEncoding: "ieee-p1363" });
  return `${cabeza}.${cuerpo}.${b64(firma)}`;
}

/**
 * ¿Están las tres variables y la .p8 firma? Firma un JWT de prueba, sin red y sin enseñar nada
 * de la llave: solo dice «lista», «falta» o «invalida». La ruta lo deja una vez en el registro.
 */
export function estadoApns(ahora = Date.now()): "lista" | "falta" | "invalida" {
  const l = llaveDelEntorno();
  if (!l) return "falta";
  try { jwtApns(l, ahora); return "lista"; } catch { return "invalida"; }
}

type Respuesta = { status: number; razon?: string };
function mandarApns(sesion: ClientHttp2Session, jwt: string, token: string, cuerpo: object, prio: 5 | 10): Promise<Respuesta> {
  return new Promise((ok) => {
    const req = sesion.request({
      ":method": "POST", ":path": `/3/device/${token}`, authorization: `bearer ${jwt}`,
      "apns-topic": `${BUNDLE}.push-type.liveactivity`, "apns-push-type": "liveactivity", "apns-priority": String(prio),
      "content-type": "application/json",
    });
    let status = 0, texto = "";
    req.setTimeout(10_000, () => { req.close(); ok({ status: 0, razon: "timeout" }); });
    req.on("response", (h) => { status = Number(h[":status"]); });
    req.on("data", (d) => { texto += d; });
    req.on("end", () => { let razon: string | undefined; try { razon = texto ? (JSON.parse(texto) as { reason?: string }).reason : undefined; } catch { razon = texto; } ok({ status, razon }); });
    req.on("error", (e) => ok({ status: 0, razon: e.message }));
    req.end(JSON.stringify(cuerpo));
  });
}
/** 410, o un token que Apple no reconoce: ese token no vuelve a servir. */
export const tokenMuerto = (r: Respuesta) => r.status === 410 || (r.status === 400 && (r.razon === "BadDeviceToken" || r.razon === "DeviceTokenNotForTopic"));

// ── La pasada ───────────────────────────────────────────────────────────────

export type ResultadoActividades = { aparatos: number; envios: number; ok: number; muertos: number; errores: string[] };

export async function correrActividades(base: Base, ahora = Date.now()): Promise<ResultadoActividades> {
  const r: ResultadoActividades = { aparatos: 0, envios: 0, ok: 0, muertos: 0, errores: [] };
  const candidatos = (await rpc<Candidato[]>(base, "actividades_candidatas")) ?? [];
  r.aparatos = candidatos.length;
  if (!candidatos.length) return r;
  const plan = candidatos.flatMap((c) => planear(c, ahora));
  if (!plan.length) return r;

  const anotaciones: Anotacion[] = [];
  const ios = plan.filter((e) => e.candidato.plataforma === "ios");
  if (ios.length) {
    const llave = llaveDelEntorno();
    if (!llave) r.errores.push("Faltan APNS_LLAVE, APNS_LLAVE_ID o APNS_EQUIPO en Vercel");
    else {
      const jwt = jwtApns(llave, ahora);
      const sesiones = new Map<string, ClientHttp2Session>();
      const sesion = (entorno: string) => {
        const host = entorno === "desarrollo" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
        let s = sesiones.get(host);
        if (!s || s.closed || s.destroyed) { s = connect(host); s.on("error", () => {}); sesiones.set(host, s); }
        return s;
      };
      try {
        for (const e of ios) {
          // Arrancar usa el token del aparato; actualizar y terminar, el de la actividad.
          const token = e.evento === "start" ? e.candidato.token : e.candidato.actual?.token;
          if (!token) {
            // Sin el token de la actividad todavía (el teléfono lo manda al arrancar): se anota el
            // final o el turno, para no insistir; una actualización espera a la siguiente pasada.
            if (e.terminar) anotaciones.push(e.anotar);
            continue;
          }
          r.envios++;
          const res = await mandarApns(sesion(e.candidato.entorno), jwt, token, cuerpoApns({ ...e, idioma: e.candidato.idioma }, ahora), e.prioridad);
          if (res.status === 200) { r.ok++; anotaciones.push(e.anotar); continue; }
          if (tokenMuerto(res)) {
            r.muertos++;
            anotaciones.push(e.evento === "start"
              ? { instalacion: e.candidato.instalacion, partido_id: e.props.partido_id, tipo: e.props.tipo, arranque_muerto: true }
              : { ...e.anotar, token_muerto: true, terminar: "token" });
          } else r.errores.push(`apns ${res.status} ${res.razon ?? ""}`.trim());
        }
      } finally { for (const s of sesiones.values()) s.close(); }
    }
  }

  const android = plan.filter((e) => e.candidato.plataforma === "android" && e.candidato.token && e.props.tipo !== "fantasy");
  if (android.length) {
    const cabeceras: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
    if (process.env.EXPO_ACCESS_TOKEN) cabeceras.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
    // Solo datos (sin título ni cuerpo): la app despierta y redibuja su notificación fija.
    const mensajes = android.map((e) => ({ to: e.candidato.token, priority: "high", _contentAvailable: true,
      data: { tipo: "actividad", evento: e.evento, terminar: e.terminar, props: { ...e.props, idioma: e.candidato.idioma } } }));
    try {
      const res = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers: cabeceras, body: JSON.stringify(mensajes), signal: AbortSignal.timeout(15_000) });
      const cuerpo = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
      r.envios += android.length;
      android.forEach((e, i) => {
        const t = cuerpo?.data?.[i];
        if (t?.status === "ok") { r.ok++; anotaciones.push(e.anotar); }
        else if (t?.details?.error === "DeviceNotRegistered") { r.muertos++; anotaciones.push({ instalacion: e.candidato.instalacion, partido_id: e.props.partido_id, tipo: e.props.tipo, arranque_muerto: true }); }
        else r.errores.push(`expo ${res.status} ${t?.details?.error ?? ""}`.trim());
      });
    } catch (e) { r.errores.push(e instanceof Error ? e.message : String(e)); }
  }

  if (anotaciones.length) await rpc(base, "actividades_anotar", { p: anotaciones });
  return r;
}
