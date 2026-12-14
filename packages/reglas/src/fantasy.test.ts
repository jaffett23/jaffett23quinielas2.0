import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FANTASY, puntosJugador, precioJugador, validarPlantilla, contarCambios, cambiosConCoin,
  onceFinal, capitanQueDobla, reciboJugador, totalRecibo, puntosJornada, retosJornada, avanceRetos, presupuestoTras, lugaresFantasy,
  topePorEquipo, idaYVuelta, umbralReto, porteriaEnLaRonda, cambiosLibres, ochoPrimeros, estadoEnRonda,
  type CifrasPartido, type JugadorPlantilla, type Plantilla, type Jugado, type JugadoVivo, type Posicion,
} from "./fantasy.ts";

const cifras = (c: Partial<CifrasPartido> = {}): CifrasPartido => ({
  minutos: 90, goles: 0, asistencias: 0, atajadas: 0, penalesAtajados: 0, penalesFallados: 0,
  amarillas: 0, rojas: 0, autogoles: 0, recibidosEnCancha: 1, ...c,
});

/* ── Puntos ─────────────────────────────────────────────────────────────── */

test("sin minutos no suma nada, aunque traiga cifras", () => {
  assert.equal(puntosJugador("DEL", cifras({ minutos: 0, goles: 2 })), 0);
});

test("minutos: 1 por jugar menos de 60, 2 desde 60", () => {
  assert.equal(puntosJugador("MED", cifras({ minutos: 59 })), 1);
  assert.equal(puntosJugador("MED", cifras({ minutos: 60 })), 2);
});

test("el gol vale según la posición y la asistencia 3", () => {
  const gol = (p: Posicion) => puntosJugador(p, cifras({ goles: 1 })) - puntosJugador(p, cifras());
  assert.deepEqual([gol("POR"), gol("DEF"), gol("MED"), gol("DEL")], [6, 6, 5, 4]);
  assert.equal(puntosJugador("DEL", cifras({ asistencias: 2 })), 2 + 6);
});

test("portería en cero: solo con 60 minutos o más y sin goles en cancha", () => {
  assert.equal(puntosJugador("POR", cifras({ recibidosEnCancha: 0 })), 2 + 4);
  assert.equal(puntosJugador("DEF", cifras({ recibidosEnCancha: 0 })), 2 + 4);
  assert.equal(puntosJugador("MED", cifras({ recibidosEnCancha: 0 })), 2 + 1);
  assert.equal(puntosJugador("DEL", cifras({ recibidosEnCancha: 0 })), 2);
  assert.equal(puntosJugador("DEF", cifras({ minutos: 45, recibidosEnCancha: 0 })), 1);
});

test("portero: 1 por cada 3 atajadas y 5 por penal atajado", () => {
  assert.equal(puntosJugador("POR", cifras({ atajadas: 8, penalesAtajados: 1 })), 2 + 2 + 5);
  assert.equal(puntosJugador("DEF", cifras({ atajadas: 8 })), 2, "solo el portero cobra atajadas");
});

test("portero y defensa pierden 1 por cada 2 recibidos en la cancha", () => {
  assert.equal(puntosJugador("POR", cifras({ recibidosEnCancha: 3 })), 2 - 1);
  assert.equal(puntosJugador("DEF", cifras({ recibidosEnCancha: 4 })), 2 - 2);
  assert.equal(puntosJugador("MED", cifras({ recibidosEnCancha: 4 })), 2);
});

test("castigos: penal fallado −2, amarilla −1, roja −3, autogol −2", () => {
  assert.equal(puntosJugador("DEL", cifras({ penalesFallados: 1, amarillas: 1, rojas: 1, autogoles: 1 })), 2 - 8);
});

/* ── Precios ────────────────────────────────────────────────────────────── */

test("el mejor de su posición vale 23 y quien no suma, el piso", () => {
  assert.equal(precioJugador(120, 120), FANTASY.precioTope);
  assert.equal(precioJugador(0, 120), FANTASY.precioPiso);
  assert.equal(precioJugador(-3, 120), FANTASY.precioPiso);
  assert.equal(precioJugador(10, 0), FANTASY.precioPiso);
});

test("el precio se redondea a medio punto, las mitades hacia arriba", () => {
  // 5 + 18 × 50 ÷ 120 = 12.5 exacto
  assert.equal(precioJugador(50, 120), 12.5);
  // 5 + 18 × 1 ÷ 8 = 7.25 → 7.5
  assert.equal(precioJugador(1, 8), 7.5);
  // 5 + 18 × 1 ÷ 9 = 7 exacto; 5 + 18 × 1 ÷ 10 = 6.8 → 7
  assert.equal(precioJugador(1, 9), 7);
  assert.equal(precioJugador(1, 10), 7);
});

/* ── Plantilla ──────────────────────────────────────────────────────────── */

// 4-4-2 con dos porteros: ids 1 POR, 2-5 DEF, 6-9 MED, 10-11 DEL; banca 12 POR, 13 DEF, 14 MED.
const posDe = (id: number): Posicion =>
  id === 1 || id === 12 ? "POR" : id <= 5 || id === 13 ? "DEF" : id <= 9 || id === 14 ? "MED" : "DEL";
const jugadores = new Map<number, JugadorPlantilla>(
  Array.from({ length: 16 }, (_, i) => i + 1).map((id) => [id, { id, posicion: posDe(id), equipo: Math.ceil(id / 3), precio: 10 }]),
);
const plantilla = (c: Partial<Plantilla> = {}): Plantilla => ({
  titulares: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], banca: [12, 13, 14], capitan: 10, vice: 6, ...c,
});

test("una plantilla correcta no tiene errores", () => {
  assert.deepEqual(validarPlantilla(plantilla(), jugadores, 150), []);
});

test("presupuesto: 14 × 10 = 140 no cabe en 139", () => {
  assert.deepEqual(validarPlantilla(plantilla(), jugadores, 139), ["presupuesto"]);
});

test("formación: tres porteros titulares o dos en cancha no valen", () => {
  const dosPorteros = plantilla({ titulares: [1, 12, 3, 4, 5, 6, 7, 8, 9, 10, 11], banca: [2, 13, 14] });
  assert.ok(validarPlantilla(dosPorteros, jugadores, 200).includes("formacion"));
  // 4 delanteros: 15 y 16 también son DEL
  const cuatroDel = plantilla({ titulares: [1, 2, 3, 4, 5, 6, 7, 15, 16, 10, 11], banca: [12, 13, 14] });
  assert.ok(validarPlantilla(cuatroDel, jugadores, 200).includes("formacion"));
});

test("más de 3 del mismo equipo", () => {
  const mapa = new Map(jugadores);
  mapa.set(4, { ...mapa.get(4)!, equipo: 1 }); // 1, 2, 3 y 4 del equipo 1
  assert.deepEqual(validarPlantilla(plantilla(), mapa, 200), ["por_equipo"]);
});

test("tamaño, repetidos, desconocidos, capitán y vice", () => {
  assert.ok(validarPlantilla(plantilla({ banca: [12, 13] }), jugadores, 200).includes("tamano"));
  assert.ok(validarPlantilla(plantilla({ banca: [12, 13, 13] }), jugadores, 200).includes("repetido"));
  assert.ok(validarPlantilla(plantilla({ banca: [12, 13, 99] }), jugadores, 200).includes("desconocido"));
  assert.deepEqual(validarPlantilla(plantilla({ capitan: 12 }), jugadores, 200), ["capitan"]);
  assert.deepEqual(validarPlantilla(plantilla({ vice: 10 }), jugadores, 200), ["vice"]);
});

test("no más de dos porteros en la plantilla", () => {
  const mapa = new Map(jugadores);
  mapa.set(13, { ...mapa.get(13)!, posicion: "POR" });
  assert.deepEqual(validarPlantilla(plantilla(), mapa, 200), ["porteros"]);
});

/* ── Cambios ────────────────────────────────────────────────────────────── */

test("un cambio es alguien que entra; reacomodar y cambiar capitán no cuenta", () => {
  const antes = plantilla();
  assert.equal(contarCambios(antes, plantilla({ titulares: [1, 2, 3, 4, 13, 6, 7, 8, 9, 10, 11], banca: [12, 5, 14], capitan: 11 })), 0);
  assert.equal(contarCambios(antes, plantilla({ banca: [12, 15, 16] })), 2);
});

test("2 gratis, hasta 2 con Coin, y más ya no", () => {
  assert.equal(cambiosConCoin(0, false), 0);
  assert.equal(cambiosConCoin(2, false), 0);
  assert.equal(cambiosConCoin(3, false), 1);
  assert.equal(cambiosConCoin(4, false), 2);
  assert.equal(cambiosConCoin(5, false), null);
  assert.equal(cambiosConCoin(14, true), 0, "antes de su primera jornada arma sin límite");
});

/* ── La jornada ─────────────────────────────────────────────────────────── */

const jornada = (cambios: Record<number, Partial<Jugado>> = {}) => new Map<number, Jugado>(
  [...jugadores.keys()].map((id) => [id, {
    posicion: posDe(id), titularEnSuPartido: true, puntos: 2, minutos: 90, goles: 0, tarjetas: 0,
    porteriaEnCero: false, termino: true, ...cambios[id],
  }]),
);

test("un titular sin minutos con su partido terminado cede al primero de la banca que deje formación válida", () => {
  // Sale un medio (7); el primero de la banca es portero (12) y no cabe: entra el defensa 13 (5-3-2 vale).
  const r = onceFinal(plantilla(), jornada({ 7: { minutos: 0, puntos: 0 } }));
  assert.deepEqual(r.entraron, [{ sale: 7, entra: 13 }]);
  assert.ok(r.once.includes(13) && !r.once.includes(7));
});

test("el portero solo lo sustituye el portero de la banca", () => {
  const r = onceFinal(plantilla(), jornada({ 1: { minutos: 0, puntos: 0 } }));
  assert.deepEqual(r.entraron, [{ sale: 1, entra: 12 }]);
});

test("si su partido no ha terminado, todavía no entra nadie; y la banca sin minutos tampoco entra", () => {
  assert.deepEqual(onceFinal(plantilla(), jornada({ 7: { minutos: 0, termino: false } })).entraron, []);
  const r = onceFinal(plantilla(), jornada({ 7: { minutos: 0 }, 13: { minutos: 0 } }));
  assert.deepEqual(r.entraron, [{ sale: 7, entra: 14 }]);
});

test("el capitán dobla; si no juega, el vice; si ninguno, nadie", () => {
  const p = plantilla();
  assert.equal(puntosJornada(p, jornada({ 10: { puntos: 9 } })), 10 * 2 + 9 * 2);
  assert.equal(capitanQueDobla(p, jornada({ 10: { minutos: 0, puntos: 0 } })), 6);
  assert.equal(capitanQueDobla(p, jornada({ 10: { minutos: 0 }, 6: { minutos: 0 } })), null);
});

test("puntos de la jornada: los once que cuentan, con quien entró de la banca", () => {
  // 7 no juega, entra 13 con 6 puntos. 10 titulares × 2 + 6 + capitán (10) 2 de nuevo.
  assert.equal(puntosJornada(plantilla(), jornada({ 7: { minutos: 0, puntos: 0 }, 13: { puntos: 6 } })), 20 + 6 + 2);
});

/* ── Retos ──────────────────────────────────────────────────────────────── */

test("los cuatro retos en una jornada perfecta dan 5", () => {
  const r = retosJornada(plantilla(), jornada({ 1: { porteriaEnCero: true }, 10: { puntos: 5 } }));
  // 11 × 2 + 3 + 5 (capitán) = 30 > 25
  assert.deepEqual(r, { seisTitulares: 1, masDe25: 2, muroOGoleada: 1, juegoLimpio: 1, total: 5 });
});

test("seis titulares: con 6 de los once alcanza, con 5 no", () => {
  const banca = (ids: number[]) => Object.fromEntries(ids.map((id) => [id, { titularEnSuPartido: false }]));
  assert.equal(retosJornada(plantilla(), jornada(banca([2, 3, 4, 5, 6]))).seisTitulares, 1);
  assert.equal(retosJornada(plantilla(), jornada(banca([2, 3, 4, 5, 6, 7]))).seisTitulares, 0);
});

test("más de 25 es estricto: 25 no alcanza", () => {
  // 11 × 2 + 2 (capitán) = 24; con 1 más en el 9, 25.
  assert.equal(retosJornada(plantilla(), jornada({ 9: { puntos: 3 } })).masDe25, 0);
  assert.equal(retosJornada(plantilla(), jornada({ 9: { puntos: 4 } })).masDe25, 2);
});

test("muro o goleada: cero del portero que cuenta, o 3 goles o más entre los once; vale 1 aunque se cumplan los dos", () => {
  assert.equal(retosJornada(plantilla(), jornada({ 10: { goles: 1 }, 11: { goles: 1 } })).muroOGoleada, 0);
  assert.equal(retosJornada(plantilla(), jornada({ 10: { goles: 2 }, 11: { goles: 1 } })).muroOGoleada, 1);
  assert.equal(retosJornada(plantilla(), jornada({ 1: { porteriaEnCero: true }, 10: { goles: 4 } })).muroOGoleada, 1);
  // El portero de la banca no cuenta si el titular jugó.
  assert.equal(retosJornada(plantilla(), jornada({ 12: { porteriaEnCero: true } })).muroOGoleada, 0);
  // Pero sí si entró por él.
  assert.equal(retosJornada(plantilla(), jornada({ 1: { minutos: 0 }, 12: { porteriaEnCero: true } })).muroOGoleada, 1);
});

test("juego limpio: una tarjeta en los once lo pierde; en la banca que no entró, no", () => {
  assert.equal(retosJornada(plantilla(), jornada({ 5: { tarjetas: 1 } })).juegoLimpio, 0);
  assert.equal(retosJornada(plantilla(), jornada({ 14: { tarjetas: 1 } })).juegoLimpio, 1);
});

/* ── Retos en vivo ──────────────────────────────────────────────────────── */

const vivo = (cambios: Record<number, Partial<JugadoVivo>> = {}, base: Partial<JugadoVivo> = {}) => new Map<number, JugadoVivo>(
  [...jornada().entries()].map(([id, j]) => [id, { ...j, empezo: true, recibidos: 0, ...base, ...cambios[id] }]),
);
const sinEmpezar: Partial<JugadoVivo> = { empezo: false, termino: false, titularEnSuPartido: false, puntos: 0, minutos: 0 };

test("avance: antes de la jornada nada está logrado ni perdido", () => {
  const a = avanceRetos(plantilla(), vivo({}, sinEmpezar));
  assert.deepEqual([a.seisTitulares.estado, a.masDe25.estado, a.muroOGoleada.estado, a.juegoLimpio.estado], ["va", "va", "va", "va"]);
  assert.equal(a.seisTitulares.porSaber, 11);
  assert.equal(a.muroOGoleada.porteria, "por_jugar");
  assert.equal(a.logrado, 0);
});

test("avance: en vivo, seis titulares cae al sexto y la tarjeta tumba el juego limpio al momento", () => {
  const enJuego: Partial<JugadoVivo> = { termino: false };
  const a = avanceRetos(plantilla(), vivo({ 5: { tarjetas: 1 }, 10: { goles: 2 } }, enJuego));
  assert.equal(a.seisTitulares.estado, "logrado");
  assert.equal(a.juegoLimpio.estado, "perdido");
  assert.equal(a.muroOGoleada.estado, "va");
  assert.equal(a.muroOGoleada.goles, 2);
  assert.equal(a.muroOGoleada.porteria, "en_juego");
  assert.equal(a.logrado, 3);
});

test("avance: seis titulares se pierde cuando ya no alcanzan los que faltan", () => {
  const tit = (ids: number[], v: Partial<JugadoVivo>) => Object.fromEntries(ids.map((id) => [id, v]));
  const a = avanceRetos(plantilla(), vivo({ ...tit([1, 2, 3, 4, 5], { titularEnSuPartido: false, termino: false }), ...tit([6, 7, 8, 9, 10, 11], sinEmpezar) }));
  assert.equal(a.seisTitulares.estado, "va", "0 con 6 por saber: aún se puede");
  const b = avanceRetos(plantilla(), vivo({ ...tit([1, 2, 3, 4, 5, 6], { titularEnSuPartido: false, termino: false }), ...tit([7, 8, 9, 10, 11], sinEmpezar) }));
  assert.equal(b.seisTitulares.estado, "perdido");
});

test("avance: con todo terminado da exactamente lo de retosJornada (1000 jornadas al azar)", () => {
  let semilla = 23;
  const azar = (n: number) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla % n; };
  for (let k = 0; k < 1000; k++) {
    const cambios: Record<number, Partial<JugadoVivo>> = {};
    for (const id of jugadores.keys()) {
      const minutos = azar(4) === 0 ? 0 : 1 + azar(95);
      cambios[id] = { minutos, puntos: minutos ? azar(9) - 1 : 0, goles: azar(5) === 0 ? 1 + azar(2) : 0, tarjetas: azar(6) === 0 ? 1 : 0,
        titularEnSuPartido: azar(3) > 0, porteriaEnCero: minutos >= 60 && azar(3) === 0, recibidos: azar(3) };
    }
    const j = vivo(cambios);
    const r = retosJornada(plantilla(), j), a = avanceRetos(plantilla(), j);
    assert.deepEqual(
      [a.seisTitulares.estado, a.masDe25.estado, a.muroOGoleada.estado, a.juegoLimpio.estado],
      [r.seisTitulares, r.masDe25, r.muroOGoleada, r.juegoLimpio].map((x) => (x > 0 ? "logrado" : "perdido")),
    );
    assert.equal(a.logrado, r.total * 3);
  }
});

/* ── Presupuesto y tabla ────────────────────────────────────────────────── */

test("cada punto de reto sube 3 el presupuesto, sin pasar de 200", () => {
  assert.equal(presupuestoTras(150, 5), 165);
  assert.equal(presupuestoTras(195, 2), 200);
  assert.equal(presupuestoTras(200, 1), 200);
  assert.equal(presupuestoTras(170, -3), 170);
});

test("sin desempate: los mismos puntos comparten lugar y el siguiente se salta", () => {
  const t = lugaresFantasy([{ u: "c", puntos: 40 }, { u: "a", puntos: 52 }, { u: "b", puntos: 52 }, { u: "d", puntos: 12 }]);
  assert.deepEqual(t.map((f) => f.lugar), [1, 1, 3, 4]);
  assert.equal(t[2]?.u, "c");
});

/* ── El recibo de la ficha ──────────────────────────────────────────────── */

test("recibo: la suma de lo que cuenta es igual a los puntos del jugador, en mil casos", () => {
  const pos: Posicion[] = ["POR", "DEF", "MED", "DEL"];
  let semilla = 7;
  const azar = (n: number) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla % n; };
  for (let i = 0; i < 1000; i++) {
    const p = pos[azar(4)]!;
    const c = cifras({
      minutos: azar(95), goles: azar(3), asistencias: azar(3), atajadas: azar(9), penalesAtajados: azar(2),
      penalesFallados: azar(2), amarillas: azar(2), rojas: azar(2), autogoles: azar(2), recibidosEnCancha: azar(4),
    });
    for (const enJuego of [true, false]) {
      assert.equal(totalRecibo(reciboJugador(p, c, { enJuego })), puntosJugador(p, c));
      assert.equal(totalRecibo(reciboJugador(p, c, { enJuego, capitan: true })), 2 * puntosJugador(p, c));
    }
  }
});

test("recibo: un defensa en el 34' sin gol en contra tiene la portería y el 60' por venir", () => {
  const f = reciboJugador("DEF", cifras({ minutos: 34, recibidosEnCancha: 0, goles: 1 }), { enJuego: true });
  assert.deepEqual(f.map((x) => [x.concepto, x.valor, x.estado]), [
    ["minutos", 1, "cuenta"], ["minutos60", 1, "va"], ["gol", 6, "cuenta"], ["porteria_cero", 4, "va"],
  ]);
});

test("recibo: con el partido terminado no quedan pendientes, y la portería perdida va tachada", () => {
  const terminado = reciboJugador("DEF", cifras({ minutos: 45, recibidosEnCancha: 0 }));
  assert.ok(terminado.every((x) => x.estado !== "va"));
  const perdida = reciboJugador("POR", cifras({ minutos: 90, recibidosEnCancha: 3, atajadas: 7 }), { enJuego: true });
  assert.deepEqual(perdida.map((x) => [x.concepto, x.valor, x.estado]), [
    ["minutos60", 2, "cuenta"], ["porteria_cero", 0, "perdido"], ["atajadas", 2, "cuenta"], ["recibidos", -1, "cuenta"],
  ]);
});

test("recibo: el delantero no tiene portería en cero y el capitán dobla lo que ya cuenta", () => {
  const uno = reciboJugador("DEF", cifras({ minutos: 90, recibidosEnCancha: 1 }));
  assert.deepEqual(uno.map((x) => [x.concepto, x.valor]), [["minutos60", 2], ["porteria_cero", 0], ["recibidos", 0]]);
  const f = reciboJugador("DEL", cifras({ minutos: 70, goles: 2, amarillas: 1 }), { capitan: true, enJuego: true });
  assert.deepEqual(f.map((x) => [x.concepto, x.valor]), [["minutos60", 2], ["gol", 8], ["amarilla", -1], ["capitan", 9]]);
  assert.deepEqual(reciboJugador("MED", cifras({ minutos: 0, goles: 1 })), []);
});

/* ── La Champions con eliminatorias (066) ───────────────────────────────── */

const ronda = (equipos: number, partidos: number, eliminatoria = true) => ({ eliminatoria, equipos, partidos });

test("Champions: el tope por equipo crece con las rondas (D4)", () => {
  assert.equal(topePorEquipo(ronda(36, 18, false)), 3);
  assert.equal(topePorEquipo(ronda(16, 16)), 3); // Playoff y Octavos, ida y vuelta
  assert.equal(topePorEquipo(ronda(8, 8)), 4); // Cuartos
  assert.equal(topePorEquipo(ronda(4, 4)), 5); // Semifinales
  assert.equal(topePorEquipo(ronda(2, 1)), 8); // Final
  assert.equal(topePorEquipo(ronda(0, 0)), 3); // sin partidos todavía
  assert.equal(topePorEquipo(ronda(8, 4, false)), 3); // una jornada regular chica no cambia nada
});

test("Champions: la final con 8 deja armar 8 + 6", () => {
  const mapa = new Map([...jugadores].map(([id, j]) => [id, { ...j, equipo: id <= 8 ? 1 : 2 }]));
  assert.deepEqual(validarPlantilla(plantilla(), mapa, 200, 8), []);
  assert.deepEqual(validarPlantilla(plantilla(), mapa, 200, 5), ["por_equipo"]);
  assert.deepEqual(validarPlantilla(plantilla(), mapa, 200), ["por_equipo"]);
});

test("Champions: Más de 40 solo en ida y vuelta (D8)", () => {
  assert.equal(idaYVuelta(ronda(16, 16)), true);
  assert.equal(idaYVuelta(ronda(2, 1)), false);
  assert.equal(idaYVuelta(ronda(36, 18)), false);
  assert.equal(idaYVuelta(ronda(4, 4, false)), false);
  assert.equal(umbralReto(ronda(16, 16)), 40);
  assert.equal(umbralReto(ronda(2, 1)), 25);
  // Base 24 (11 × 2 y el capitán doble): con 18 del medio 9 son 40, que no pasa; con 19, sí.
  assert.equal(retosJornada(plantilla(), jornada({ 9: { puntos: 18 } }), 40).masDe25, 0);
  assert.equal(retosJornada(plantilla(), jornada({ 9: { puntos: 19 } }), 40).masDe25, 2);
  assert.equal(retosJornada(plantilla(), jornada({ 9: { puntos: 4 } })).masDe25, 2);
  const a = avanceRetos(plantilla(), vivo({ 9: { puntos: 19 } }, { empezo: true, recibidos: 0 }), 40);
  assert.equal(a.masDe25.umbral, 40);
  assert.equal(a.masDe25.estado, "logrado");
});

test("Champions: la portería en cero cuenta en cada partido que jugó (D8)", () => {
  const cero = cifras({ minutos: 90, recibidosEnCancha: 0 });
  assert.equal(porteriaEnLaRonda([cero, cero]), true);
  assert.equal(porteriaEnLaRonda([cero, cifras({ minutos: 90, recibidosEnCancha: 1 })]), false);
  assert.equal(porteriaEnLaRonda([cero, cifras({ minutos: 0 })]), true); // la vuelta no la jugó
  assert.equal(porteriaEnLaRonda([cero, cifras({ minutos: 45, recibidosEnCancha: 0 })]), false); // jugó, sin 60
  assert.equal(porteriaEnLaRonda([cifras({ minutos: 0 })]), false);
  assert.equal(porteriaEnLaRonda([]), false);
});

test("Champions: cambios libres hasta que empieza la ronda (D3)", () => {
  const ahora = new Date("2027-02-16T12:00:00Z");
  const r = { eliminatoria: true, primerInicio: new Date("2027-02-16T17:45:00Z"), algunoEmpezo: false };
  assert.equal(cambiosLibres(r, ahora), true);
  assert.equal(cambiosLibres({ ...r, algunoEmpezo: true }, ahora), false);
  assert.equal(cambiosLibres(r, new Date("2027-02-16T17:45:00Z")), false);
  assert.equal(cambiosLibres({ ...r, eliminatoria: false }, ahora), false);
  assert.equal(cambiosLibres({ ...r, primerInicio: null }, ahora), false);
  assert.equal(cambiosConCoin(9, false, true), 0);
  assert.equal(cambiosConCoin(9, false), null);
});

test("Champions: los ocho primeros con 3/1/0, diferencia y goles a favor", () => {
  const p = (local: number, visitante: number, golesLocal: number, golesVisitante: number) => ({ local, visitante, golesLocal, golesVisitante });
  const top = ochoPrimeros([
    p(1, 9, 3, 0), p(2, 10, 3, 0), p(3, 11, 3, 0), p(4, 12, 3, 0), p(5, 6, 1, 0), p(7, 8, 1, 1),
  ]);
  assert.deepEqual(top, [1, 2, 3, 4, 5, 7, 8, 6]);
  assert.deepEqual(ochoPrimeros([p(1, 2, 2, 2), p(3, 4, 4, 4)]), [3, 4, 1, 2]); // empate: más goles a favor
  assert.deepEqual(ochoPrimeros([]), []);
});

test("Champions: fuera y descansa (D5)", () => {
  const base = { eliminatoria: true, juegan: new Set([9, 10]), playoff: true, ochoPrimeros: new Set([1, 2]) };
  assert.equal(estadoEnRonda(9, base), null);
  assert.equal(estadoEnRonda(1, base), "descansa");
  assert.equal(estadoEnRonda(13, base), "fuera");
  assert.equal(estadoEnRonda(1, { ...base, playoff: false }), "fuera");
  assert.equal(estadoEnRonda(13, { ...base, eliminatoria: false }), null);
});

test("Champions: el eliminado suma 0 y entra la banca por él", () => {
  // El medio 7 está fuera: sin minutos y sin partido por jugar. Entra el defensa 13.
  const r = onceFinal(plantilla(), jornada({ 7: { minutos: 0, puntos: 0, titularEnSuPartido: false } }));
  assert.deepEqual(r.entraron, [{ sale: 7, entra: 13 }]);
});
