import assert from "node:assert/strict";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { test } from "node:test";
import type { PartidoActividad } from "@jaffett23/reglas";
import { cuerpoApns, ESPERA_TOKEN_MS, jwtApns, planear, SOLO_ANDROID_CON_MINUTO, tokenMuerto, type Candidato } from "./actividades.ts";

const AHORA = Date.parse("2026-12-12T15:40:00Z");
const eq = (abrev: string) => ({ abrev, c1: "#E0202B", c2: "#FFFFFF", patron: null });
const partido = (o: Partial<PartidoActividad> = {}): PartidoActividad => ({
  partido_id: 7, liga: "premier", deporte: "futbol", inicia_en: "2026-12-12T15:00:00Z", estatus: "en_curso",
  goles_local: 0, goles_visitante: 0, penales: null, minuto: "38'", local: eq("ARS"), visitante: eq("CHE"),
  mi_local: 2, mi_visitante: 1, favorito: false, uep: null, vidas: null, ...o,
});
const cand = (o: Partial<Candidato> = {}): Candidato => ({
  instalacion: "i-1", plataforma: "ios", token: "arranque", entorno: "produccion", idioma: "es", encendido: true,
  actual: null, cerradas: [], partidos: [partido()], ...o,
});

test("sin nada en pantalla arranca el partido en juego", () => {
  const e = planear(cand(), AHORA)[0]!;
  assert.equal(e.evento, "start");
  assert.equal(e.prioridad, 10);
});
test("lo ya enviado no se repite; un gol sí", () => {
  const arranque = planear(cand(), AHORA)[0]!;
  const actual = { partido_id: 7, tipo: "quiniela" as const, token: "act", huella: arranque.anotar.huella!, reloj_desde: new Date(arranque.anotar.reloj_desde!).toISOString(), iniciada_en: "", envios: 1 };
  assert.equal(planear(cand({ actual }), AHORA + 30_000).length, 0);
  const gol = planear(cand({ actual, partidos: [partido({ goles_local: 1 })] }), AHORA + 30_000)[0]!;
  assert.equal(gol.evento, "update");
  assert.equal(gol.prioridad, 10);
});
test("al terminar se manda el final, que se queda 15 minutos", () => {
  const actual = { partido_id: 7, tipo: "quiniela" as const, token: "act", huella: "{}", reloj_desde: null, iniciada_en: "", envios: 3 };
  const fin = planear(cand({ actual, partidos: [partido({ estatus: "final", goles_local: 2, goles_visitante: 1, minuto: null })] }), AHORA)[0]!;
  assert.equal(fin.terminar, "final");
  const aps = (cuerpoApns({ ...fin, idioma: "es" }, AHORA) as { aps: Record<string, unknown> }).aps;
  // Un «end» con el marcador final: iOS solo retira a su hora (dismissal-date) en un «end».
  assert.equal(aps.event, "end");
  assert.equal(aps["dismissal-date"], Math.floor(AHORA / 1000) + 900);
  // Sin vencimiento: es lo que coincide con el final en blanco del 25 dic 2026.
  assert.equal("stale-date" in aps, false);
  assert.equal(JSON.parse((aps["content-state"] as { props: string }).props).final, true);
});
test("Último en pie le quita el turno a la quiniela: termina una y arranca la otra", () => {
  const actual = { partido_id: 7, tipo: "quiniela" as const, token: "act", huella: "{}", reloj_desde: null, iniciada_en: "", envios: 3 };
  const plan = planear(cand({ actual, partidos: [partido(), partido({ partido_id: 8, uep: "local", vidas: 4, mi_local: null, mi_visitante: null })] }), AHORA);
  assert.deepEqual(plan.map((e) => [e.evento, e.props.partido_id, e.terminar]), [["end", 7, "turno"], ["start", 8, null]]);
});
test("lo que la persona quitó no vuelve; apagado en Yo, se termina", () => {
  assert.equal(planear(cand({ cerradas: [{ partido_id: 7, tipo: "quiniela" }] }), AHORA).length, 0);
  const actual = { partido_id: 7, tipo: "quiniela" as const, token: "act", huella: "{}", reloj_desde: null, iniciada_en: "", envios: 3 };
  const fin = planear(cand({ encendido: false, actual }), AHORA)[0]!;
  assert.deepEqual([fin.evento, fin.terminar], ["end", "apagado"]);
});
test("el arranque lleva aviso, atributos y content-state con props en texto", () => {
  const e = planear(cand(), AHORA)[0]!;
  const aps = (cuerpoApns({ ...e, idioma: "es" }, AHORA) as { aps: Record<string, unknown> }).aps;
  assert.equal(aps["attributes-type"], "LiveActivityAttributes");
  assert.equal(aps["stale-date"], Math.floor(AHORA / 1000) + 600);
  assert.deepEqual(aps.alert, { title: "ARS 0–0 CHE", body: "Tú 2–1" });
  const cs = aps["content-state"] as { name: string; props: string };
  assert.equal(cs.name, "PartidoQuiniela");
  assert.equal(typeof cs.props, "string");
  assert.equal(JSON.parse(cs.props).puntos, 0);
  assert.equal(JSON.parse(cs.props).idioma, "es");
});
test("el JWT de APNs es ES256 y se verifica con la llave pública", () => {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwt = jwtApns({ pem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(), id: "ABC123", equipo: "7Q4P7USD7V" }, AHORA);
  const [c, b, f] = jwt.split(".") as [string, string, string];
  assert.deepEqual(JSON.parse(Buffer.from(c, "base64url").toString()), { alg: "ES256", kid: "ABC123" });
  assert.equal(JSON.parse(Buffer.from(b, "base64url").toString()).iss, "7Q4P7USD7V");
  assert.ok(verify("sha256", Buffer.from(`${c}.${b}`), { key: createPublicKey(privateKey), dsaEncoding: "ieee-p1363" }, Buffer.from(f, "base64url")));
});
test("410 y BadDeviceToken matan el token; un 500 no", () => {
  assert.equal(tokenMuerto({ status: 410 }), true);
  assert.equal(tokenMuerto({ status: 400, razon: "BadDeviceToken" }), true);
  assert.equal(tokenMuerto({ status: 500 }), false);
});

test("Android manda cada minuto nuevo; iOS solo el añadido (el reloj corre en el teléfono)", () => {
  for (const plataforma of ["ios", "android"] as const) {
    const c = { ...cand(), plataforma };
    const e = planear(c, AHORA)[0]!;
    const actual = { partido_id: e.props.partido_id, tipo: e.props.tipo, token: "t", huella: e.anotar.huella!, reloj_desde: new Date(e.props.reloj.desde!).toISOString(), iniciada_en: new Date(AHORA).toISOString(), envios: 1 };
    const conMinuto = (m: string) => ({ ...c, actual, partidos: c.partidos.map((x) => ({ ...x, minuto: m })) });
    assert.equal(planear(conMinuto("39'"), AHORA + 60_000).length, plataforma === "android" || !SOLO_ANDROID_CON_MINUTO ? 1 : 0, plataforma);
    assert.equal(planear({ ...c, actual }, AHORA + 20_000).length, 0, plataforma);
  }
});

test("estadoApns: falta sin variables, lista con una .p8 que firma, invalida con basura", async () => {
  const { estadoApns } = await import("./actividades.ts");
  const { generateKeyPairSync } = await import("node:crypto");
  const antes = { ...process.env };
  try {
    delete process.env.APNS_LLAVE; delete process.env.APNS_LLAVE_ID; delete process.env.APNS_EQUIPO;
    assert.equal(estadoApns(), "falta");
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    process.env.APNS_LLAVE = privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");
    process.env.APNS_LLAVE_ID = "ABC123DEFG"; process.env.APNS_EQUIPO = "TEAM123456";
    assert.equal(estadoApns(), "lista");
    process.env.APNS_LLAVE = "no es una llave";
    assert.equal(estadoApns(), "invalida");
  } finally { process.env = antes; }
});

// ── Fantasy (artefacto 52) ──
const fantasia = (o: Partial<NonNullable<Candidato["fantasy"]>> = {}): NonNullable<Candidato["fantasy"]> => ({
  jornada_id: 900, liga: "liga-mx", numero: 9, puntos: 28, en_juego: true, jugando: 3, por_jugar: 3, hechos: 5,
  capitan: { nombre: "Rondón", abrev: "PAC", c1: "#1D3F8F", c2: "#FFFFFF", patron: null, puntos: 0 },
  evento: null, cerrada: false, retos: null, sube: 0, ...o,
});
test("Fantasy arranca con la jornada en juego y abre su pantalla", () => {
  const e = planear(cand({ partidos: [partido({ liga: "liga-mx" })], fantasy: fantasia() }), AHORA)[0]!;
  assert.deepEqual([e.evento, e.props.tipo, e.props.partido_id, e.anotar.inicio], ["start", "fantasy", 900, true]);
  const cuerpo = cuerpoApns({ ...e, idioma: "es" }, AHORA) as { aps: { attributes: { url: string }; "content-state": { name: string } } };
  assert.equal(cuerpo.aps.attributes.url, "jaffett23://fantasy/liga-mx");
  assert.equal(cuerpo.aps["content-state"].name, "FantasyJornada");
});
test("Fantasy: entre partidos se despide con el día; al cerrar la jornada, con el final", () => {
  const actual = { partido_id: 900, tipo: "fantasy" as const, token: "act", huella: "x", reloj_desde: null, iniciada_en: "", envios: 3 };
  const pausa = planear(cand({ partidos: [], actual, fantasy: fantasia({ en_juego: false, jugando: 0 }) }), AHORA)[0]!;
  assert.deepEqual([pausa.evento, pausa.terminar, pausa.anotar.terminar], ["end", "final", "turno"]);
  // Ya no queda nadie por jugar, pero la jornada aún no se cierra: espera los retos, sin despedirse.
  const espera = planear(cand({ partidos: [], actual, fantasy: fantasia({ en_juego: false, jugando: 0, por_jugar: 0 }) }), AHORA);
  assert.deepEqual(espera.map((e) => [e.evento, e.terminar]), [["update", null]]);
  const fin = planear(cand({ partidos: [], actual, fantasy: fantasia({ en_juego: false, jugando: 0, por_jugar: 0, cerrada: true,
    retos: { seis_titulares: 1, mas_de_25: 2, muro_o_goleada: 0, juego_limpio: 1, total: 4 }, sube: 12 }) }), AHORA)[0]!;
  assert.deepEqual([fin.evento, fin.terminar, fin.anotar.terminar], ["end", "final", "final"]);
  assert.deepEqual(fin.props.tipo === "fantasy" && [fin.props.retos, fin.props.sube], [["seis_titulares", "mas_de_25", "juego_limpio"], 12]);
});
test("Fantasy no le cede el turno a un partido de su liga, sí al de otra", () => {
  const actual = { partido_id: 900, tipo: "fantasy" as const, token: "act", huella: "x", reloj_desde: null, iniciada_en: "", envios: 3 };
  assert.equal(planear(cand({ partidos: [partido({ liga: "liga-mx" })], actual, fantasy: fantasia() }), AHORA)[0]?.evento, "update");
  const otra = planear(cand({ partidos: [partido()], actual, fantasy: fantasia() }), AHORA);
  assert.deepEqual(otra.map((e) => [e.evento, e.props.tipo]), [["end", "fantasy"], ["start", "quiniela"]]);
});

test("lo que desaparece de los datos se retira al momento, nunca como «Final» vacío (21 dic 2026)", () => {
  // Dos jornadas de Fantasy en juego: los datos traen la otra y la de la pantalla queda sin vista.
  const actual = { partido_id: 900, tipo: "fantasy" as const, token: "act", huella: "x", reloj_desde: null, iniciada_en: "", envios: 3 };
  const fin = planear(cand({ partidos: [], actual, fantasy: fantasia({ jornada_id: 901 }) }), AHORA)[0]!;
  assert.deepEqual([fin.evento, fin.terminar], ["end", "turno"]);
  const aps = (cuerpoApns({ ...fin, idioma: "es" }, AHORA) as { aps: Record<string, unknown> }).aps;
  assert.equal(aps["dismissal-date"], Math.floor(AHORA / 1000));
});

test("iOS: una tarjeta sin token no suelta el turno en sus primeros minutos (se quedaría huérfana)", () => {
  const actual = { partido_id: 7, tipo: "quiniela" as const, token: null, huella: "{}", reloj_desde: null, iniciada_en: new Date(AHORA - 3 * 60_000).toISOString(), envios: 1 };
  const otro = [partido(), partido({ partido_id: 8, uep: "local", vidas: 4, mi_local: null, mi_visitante: null })];
  assert.equal(planear(cand({ actual, partidos: otro }), AHORA).length, 0);
  // Pasado el plazo se suelta como siempre.
  const tarde = { ...actual, iniciada_en: new Date(AHORA - ESPERA_TOKEN_MS - 1).toISOString() };
  assert.deepEqual(planear(cand({ actual: tarde, partidos: otro }), AHORA).map((e) => e.evento), ["end", "start"]);
  // Con token, al momento; y en Android no aplica (no hay token por tarjeta).
  assert.deepEqual(planear(cand({ actual: { ...actual, token: "act" }, partidos: otro }), AHORA).map((e) => e.evento), ["end", "start"]);
  assert.deepEqual(planear(cand({ plataforma: "android", token: "fcm", actual, partidos: otro }), AHORA).map((e) => e.evento), ["end", "start"]);
});
