import assert from "node:assert/strict";
import { test } from "node:test";
import { afinarDesde, avisoArranque, debeMandar, elegirTurno, huella, prioridad, propsDe, propsFantasy, puntosVivos, relojDe, type FantasyActividad, type PartidoActividad } from "./actividad.ts";

const eq = (abrev: string) => ({ abrev, c1: "#000000", c2: "#FFFFFF", patron: null });
const p = (o: Partial<PartidoActividad> & { partido_id: number }): PartidoActividad => ({
  liga: "premier", deporte: "futbol", inicia_en: "2026-12-12T15:00:00Z", estatus: "en_curso",
  goles_local: 0, goles_visitante: 0, penales: null, minuto: "10'", local: eq("ARS"), visitante: eq("CHE"),
  mi_local: 2, mi_visitante: 1, favorito: false, uep: null, vidas: null, ...o,
});
const AHORA = Date.parse("2026-12-12T15:40:00Z");

test("un partido de Último en pie en juego gana el turno a la quiniela", () => {
  const t = elegirTurno([p({ partido_id: 1, favorito: true }), p({ partido_id: 2, uep: "local", mi_local: null, mi_visitante: null })], { partido_id: 1, tipo: "quiniela" });
  assert.deepEqual(t, { partido_id: 2, tipo: "uep" });
});
test("lo que ya se lleva se respeta mientras siga en juego", () => {
  const t = elegirTurno([p({ partido_id: 1 }), p({ partido_id: 2, favorito: true })], { partido_id: 1, tipo: "quiniela" });
  assert.deepEqual(t, { partido_id: 1, tipo: "quiniela" });
});
test("al arrancar: favorito, luego más puntos vivos, luego el que empezó primero", () => {
  const muerto = p({ partido_id: 1, goles_local: 3, goles_visitante: 2, inicia_en: "2026-12-12T14:00:00Z" });
  const vivo = p({ partido_id: 2 });
  assert.equal(elegirTurno([muerto, vivo])?.partido_id, 2);
  assert.equal(elegirTurno([vivo, p({ partido_id: 3, favorito: true, goles_local: 3, goles_visitante: 3 })])?.partido_id, 3);
  assert.equal(elegirTurno([p({ partido_id: 5, inicia_en: "2026-12-12T15:30:00Z" }), p({ partido_id: 4 })])?.partido_id, 4);
});
test("sin predicción ni Último en pie no hay turno; un terminado tampoco lo lleva", () => {
  assert.equal(elegirTurno([p({ partido_id: 1, mi_local: null, mi_visitante: null })]), null);
  assert.equal(elegirTurno([p({ partido_id: 1, estatus: "final" })], { partido_id: 1, tipo: "quiniela" }), null);
});
test("puntos vivos: los marcadores solo suben", () => {
  assert.equal(puntosVivos({ goles_local: 0, goles_visitante: 0, mi_local: 2, mi_visitante: 1 }), 3);
  assert.equal(puntosVivos({ goles_local: 3, goles_visitante: 2, mi_local: 2, mi_visitante: 1 }), 1);
});

test("el reloj del futbol cuenta desde el minuto consultado; el añadido se suma", () => {
  assert.deepEqual(relojDe({ deporte: "futbol", estatus: "en_curso", minuto: "38'" }, AHORA), { texto: "38'", desde: AHORA - 38 * 60_000 - 30_000, tope: 45, anadido: null });
  assert.deepEqual(relojDe({ deporte: "futbol", estatus: "en_curso", minuto: "45+2'" }, AHORA), { texto: "45+2'", desde: AHORA - 47 * 60_000 - 30_000, tope: 45, anadido: "+2" });
  assert.deepEqual(relojDe({ deporte: "futbol", estatus: "en_curso", minuto: "MT" }, AHORA), { texto: "MT", desde: null });
  assert.deepEqual(relojDe({ deporte: "futbol", estatus: "final", minuto: null }, AHORA), { texto: "Final", desde: null });
});
test("el reloj del teléfono se detiene en 45, 90, 105 o 120; el añadido va aparte (artefacto 60)", () => {
  const r = (minuto: string) => relojDe({ deporte: "futbol", estatus: "en_curso", minuto }, AHORA);
  assert.equal(r("46'").tope, 90);
  assert.equal(r("90'").tope, 90);
  assert.deepEqual([r("90+8'").tope, r("90+8'").anadido], [90, "+8"]);
  assert.equal(r("97'").tope, 105);
  assert.equal(r("118'").tope, 120);
});
test("con el reloj corriendo, cambia lo que se ve al cambiar de tiempo o de añadido, no con cada minuto", () => {
  const a = propsDe(p({ partido_id: 1, minuto: "44'" }), "quiniela", AHORA);
  const enviado = { huella: huella(a), desde: a.reloj.desde };
  assert.equal(debeMandar(enviado, propsDe(p({ partido_id: 1, minuto: "45'" }), "quiniela", AHORA + 60_000)), false);
  assert.equal(debeMandar(enviado, propsDe(p({ partido_id: 1, minuto: "45+1'" }), "quiniela", AHORA + 120_000)), true);
  const b = propsDe(p({ partido_id: 1, minuto: "45+1'" }), "quiniela", AHORA);
  assert.equal(debeMandar({ huella: huella(b), desde: b.reloj.desde }, propsDe(p({ partido_id: 1, minuto: "46'" }), "quiniela", AHORA)), true);
});
test("en la NFL el reloj se enseña quieto, como lo da el proveedor", () => {
  assert.deepEqual(relojDe({ deporte: "americano", estatus: "en_curso", minuto: "Q2 08:31" }, AHORA), { texto: "Q2 08:31", desde: null });
});

test("la quiniela enseña tus puntos si terminara ahora, con sus tres casillas", () => {
  const props = propsDe(p({ partido_id: 1, goles_local: 1, goles_visitante: 1, minuto: "67'" }), "quiniela", AHORA);
  assert.equal(props.tipo, "quiniela");
  if (props.tipo !== "quiniela") return;
  assert.equal(props.puntos, 1);
  assert.deepEqual(props.casillas, [false, true, false]);
});
test("con penales en una eliminatoria, el resultado lo gana quien dijo al que pasó", () => {
  const props = propsDe(p({ partido_id: 1, estatus: "final", goles_local: 1, goles_visitante: 1, penales: "local", minuto: null }), "quiniela", AHORA);
  assert.equal(props.tipo === "quiniela" && props.puntos, 2);
});
test("Último en pie: va ganando, empatando o perdiendo; al final, sigue o cae", () => {
  const u = (gl: number, gv: number, estatus: PartidoActividad["estatus"] = "en_curso") =>
    propsDe(p({ partido_id: 1, uep: "visitante", vidas: 4, goles_local: gl, goles_visitante: gv, estatus }), "uep", AHORA);
  assert.equal(u(0, 1).tipo === "uep" && (u(0, 1) as { estado: string }).estado, "gana");
  assert.equal((u(1, 1) as { estado: string; riesgo: boolean }).riesgo, true);
  assert.equal((u(2, 1) as { estado: string }).estado, "pierde");
  assert.equal((u(0, 1, "final") as { estado: string }).estado, "sigue");
  assert.equal((u(1, 1, "final") as { estado: string }).estado, "cae");
});

test("se manda la primera vez, cuando cambia lo que se ve y cuando el reloj se desfasa", () => {
  const a = propsDe(p({ partido_id: 1, minuto: "38'" }), "quiniela", AHORA);
  assert.equal(debeMandar(null, a), true);
  const enviado = { huella: huella(a), desde: a.reloj.desde };
  // 30 segundos después el proveedor dice 38' o 39': mismo reloj, no se manda.
  assert.equal(debeMandar(enviado, propsDe(p({ partido_id: 1, minuto: "39'" }), "quiniela", AHORA + 30_000)), false);
  // Un gol sí.
  assert.equal(debeMandar(enviado, propsDe(p({ partido_id: 1, minuto: "39'", goles_local: 1 }), "quiniela", AHORA + 30_000)), true);
  // El segundo tiempo arrancó tarde: el reloj del teléfono va tres minutos adelantado.
  assert.equal(debeMandar(enviado, propsDe(p({ partido_id: 1, minuto: "38'" }), "quiniela", AHORA + 180_000)), true);
  // El descanso cambia lo que se ve.
  assert.equal(debeMandar(enviado, propsDe(p({ partido_id: 1, minuto: "MT" }), "quiniela", AHORA)), true);
});
test("prioridad 10 para el arranque, el gol y el final; 5 para lo demás", () => {
  const a = propsDe(p({ partido_id: 1, minuto: "38'" }), "quiniela", AHORA);
  const enviado = { huella: huella(a), desde: a.reloj.desde };
  assert.equal(prioridad(null, a), 10);
  assert.equal(prioridad(enviado, propsDe(p({ partido_id: 1, minuto: "MT" }), "quiniela", AHORA)), 5);
  assert.equal(prioridad(enviado, propsDe(p({ partido_id: 1, goles_visitante: 1 }), "quiniela", AHORA)), 10);
  assert.equal(prioridad(enviado, propsDe(p({ partido_id: 1, estatus: "final", minuto: null }), "quiniela", AHORA)), 10);
});
test("el aviso de arranque lleva solo cifras", () => {
  assert.deepEqual(avisoArranque(propsDe(p({ partido_id: 1 }), "quiniela", AHORA), "es"), { titulo: "ARS 0–0 CHE", cuerpo: "Tú 2–1" });
  assert.deepEqual(avisoArranque(propsDe(p({ partido_id: 1, uep: "local", vidas: 4 }), "uep", AHORA), "en"), { titulo: "ARS 0–0 CHE", cuerpo: "Last one standing · ARS · 4 ♥" });
});

test("Android: el minuto cuenta como cambio; en iOS lo cuenta el teléfono", () => {
  const a = propsDe(p({ partido_id: 1, minuto: "38'" }), "quiniela", AHORA);
  const b = propsDe(p({ partido_id: 1, minuto: "39'" }), "quiniela", AHORA + 60_000);
  const previoIos = { huella: huella(a), desde: a.reloj.desde };
  const previoAndroid = { huella: huella(a, true), desde: a.reloj.desde };
  assert.equal(debeMandar(previoIos, b), false);
  assert.equal(debeMandar(previoAndroid, b, true), true);
  assert.equal(debeMandar(previoAndroid, a, true), false);
});

// ── Fantasy (artefacto 52, turno decidido el 8 dic 2026 a las 18:15 de CDMX) ──
const fx = (o: Partial<FantasyActividad> = {}): FantasyActividad => ({
  jornada_id: 900, liga: "liga-mx", numero: 9, puntos: 28, en_juego: true, jugando: 3, por_jugar: 3, hechos: 5,
  capitan: { nombre: "Rondón", abrev: "PAC", c1: "#1D3F8F", c2: "#FFFFFF", patron: null, puntos: 0 },
  evento: { nombre: "Cuevas", puntos: 6, motivo: "cero" }, cerrada: false, retos: null, sube: 0, ...o,
});
test("Fantasy toma el turno a la quiniela de un partido de la Liga MX", () => {
  const mx = p({ partido_id: 1, liga: "liga-mx" });
  assert.deepEqual(elegirTurno([mx], { partido_id: 1, tipo: "quiniela" }, fx()), { partido_id: 900, tipo: "fantasy" });
});
test("la quiniela de otra liga recupera el turno; Último en pie sigue ganando", () => {
  assert.deepEqual(elegirTurno([p({ partido_id: 1, liga: "liga-mx" }), p({ partido_id: 2 })], { partido_id: 900, tipo: "fantasy" }, fx()), { partido_id: 2, tipo: "quiniela" });
  assert.deepEqual(elegirTurno([p({ partido_id: 3, liga: "liga-mx", uep: "local" })], null, fx()), { partido_id: 3, tipo: "uep" });
});
test("sin partido de la jornada en juego, Fantasy no lleva turno", () => {
  assert.equal(elegirTurno([], null, fx({ en_juego: false })), null);
  assert.deepEqual(elegirTurno([p({ partido_id: 1, liga: "liga-mx" })], null, fx({ en_juego: false })), { partido_id: 1, tipo: "quiniela" });
});
test("la tarjeta de Fantasy: retos solo al cerrar; su prioridad sigue al total", () => {
  const vivo = propsFantasy(fx());
  assert.deepEqual([vivo.retos, vivo.sube, vivo.final], [[], 0, false]);
  const cierre = propsFantasy(fx({ en_juego: false, cerrada: true, retos: { seis_titulares: 1, mas_de_25: 2, muro_o_goleada: 0, juego_limpio: 0, total: 3 }, sube: 9 }));
  assert.deepEqual([cierre.retos, cierre.sube, cierre.final], [["seis_titulares", "mas_de_25"], 9, true]);
  const previo = { huella: huella(vivo, true), desde: null };
  assert.equal(debeMandar(previo, vivo, true), false);
  assert.equal(prioridad(previo, { ...vivo, jugando: 2 }), 5);
  assert.equal(prioridad(previo, { ...vivo, puntos: 40 }), 10);
  assert.deepEqual(avisoArranque(vivo, "es"), { titulo: "Fantasy · J9", cuerpo: "28 pts · 3 jugando" });
});

test("afinarDesde: conserva el arranque si cabe, se recorre lo justo si no, y nunca brinca al centro", () => {
  const r = (minuto: string, t: number) => relojDe({ deporte: "futbol", estatus: "en_curso", minuto }, t).desde;
  assert.equal(afinarDesde(null, r("10'", AHORA)), r("10'", AHORA));
  assert.equal(afinarDesde(5, null), null);
  // Arranque real: AHORA − 10:50. Lecturas cada 30 s, como la ingesta.
  const real = AHORA - 650_000;
  const lectura = (t: number) => `${Math.floor((t - real) / 60_000)}'`;
  let d = afinarDesde(null, r(lectura(AHORA), AHORA))!;
  for (let k = 1; k <= 20; k++) {
    const t = AHORA + k * 30_000;
    const nuevo = afinarDesde(d, r(lectura(t), t))!;
    // Nunca se aleja del real más de 30 s y, mientras cabe, no se mueve (sin brincos).
    assert.ok(Math.abs(nuevo - real) <= 30_000, `paso ${k}`);
    assert.ok(Math.abs(nuevo - d) <= 30_000, `paso ${k}`);
    d = nuevo;
  }
  assert.equal(d, AHORA - 630_000);
  // Una lectura que contradice el arranque lo lleva al borde más cercano: aquí, el segundo tiempo.
  const t2 = AHORA + 40 * 60_000;
  assert.equal(afinarDesde(d, r("46'", t2)), r("46'", t2)! - 30_000);
  // Y uno que se adelantó de más se regresa al borde de arriba.
  assert.equal(afinarDesde(AHORA, r("10'", AHORA)), r("10'", AHORA)! + 30_000);
});
