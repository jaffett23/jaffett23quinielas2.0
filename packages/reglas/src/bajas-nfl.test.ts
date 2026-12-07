import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bajasDelPartido, cuentaBajasNfl, leerBajaNfl, semanaNfl, unidadNfl, zonaNflEs, type BajaNflApi } from "./bajas-nfl.ts";

// Respuestas crudas de API-Sports del 7 de diciembre de 2026 (docs/proveedores/muestras).
const muestra = JSON.parse(readFileSync(new URL("../../../docs/proveedores/muestras/nfl-injuries-2026-12-07.json", import.meta.url), "utf8")) as
  { equipos: Record<string, { response: BajaNflApi[] }> };
const de = (equipo: number) => muestra.equipos[String(equipo)]!.response;
const r = (status: string, description: string, name = "X", date = "2026-12-04"): BajaNflApi => ({ player: { id: 1, name }, date, status, description });

test("se lee por partes: designación, zona, semana, práctica y regreso", () => {
  assert.deepEqual(leerBajaNfl(r("Sidelined", "Quadriceps - Out for Week 13 vs. Houston. Expected Return - Week 14")),
    { jugador: "X", id: 1, tipo: "fuera", zona: "Quadriceps", semana: 13, regreso: 14, practica: null, dia: null, fecha: "2026-12-04" });
  const duda = leerBajaNfl(r("Questionable", "Shoulder - Limited Practice on Friday. Questionable for Week 13 at Pittsburgh"));
  assert.equal(duda.tipo, "duda"); assert.equal(duda.zona, "Shoulder"); assert.equal(duda.practica, 1); assert.equal(duda.dia, "Friday"); assert.equal(duda.semana, 13);
  assert.equal(leerBajaNfl(r("Questionable", "Illness - Full Practice on Friday. Questionable for Week 13 vs. Houston")).practica, 2);
  assert.equal(leerBajaNfl(r("Sidelined", "Knee - ACL - Out for Week 13 vs. Dallas")).zona, "Knee - ACL");
});

test("el inactivo del día trae la zona en `status`; la decisión técnica no tiene zona", () => {
  const i = leerBajaNfl(r("Knee - MCL", "Inactive for Week 13 at Tampa Bay"));
  assert.equal(i.tipo, "inactivo"); assert.equal(i.zona, "Knee - MCL"); assert.equal(i.semana, 13);
  const t = leerBajaNfl(r("Sidelined", "Coach&apos;s Decision - Inactive for Week 13 at L.A. Rams"));
  assert.equal(t.tipo, "tecnica"); assert.equal(t.zona, null); assert.equal(t.semana, 13);
});

test("la lista de lesionados, PUP y NFI son «lista»; el regreso esperado no es la semana", () => {
  assert.equal(leerBajaNfl(r("I.L.", "I.L. - Knee - ACL")).tipo, "lista");
  const pup = leerBajaNfl(r("PUP", "Ankle - Physically Unable to Perform. Expected Return - Week 15"));
  assert.equal(pup.tipo, "lista"); assert.equal(pup.semana, null); assert.equal(pup.regreso, 15);
  assert.equal(leerBajaNfl(r("NFI", "Knee - NFI-R for Week 14 vs. Tennessee")).tipo, "lista");
});

test("Steelers–Texans, semana 13: 3 y 6 bajas, sin la lista de lesionados", () => {
  const pit = bajasDelPartido(de(22), 13, "2026-12-07T01:20:00Z", { 961: "CB", 14295: "LB", 1580: "TE" })!;
  assert.deepEqual(pit.map((b) => [b.jugador, b.tipo, b.pos]), [
    ["Brandin Echols", "fuera", "CB"], ["Jack Sawyer", "fuera", "LB"], ["Pat Freiermuth", "duda", "TE"],
  ]);
  const hou = bajasDelPartido(de(26), 13, "2026-12-07T01:20:00Z")!;
  assert.deepEqual(cuentaBajasNfl(hou), { fuera: 4, duda: 2, inactivo: 0, tecnica: 0, total: 6 });
});

test("Browns–Bengals, semana 13: los inactivos y la decisión técnica entran; lo de la semana 14 no", () => {
  const cle = bajasDelPartido(de(9), 13, "2026-12-06T18:00:00Z")!;
  assert.deepEqual(cuentaBajasNfl(cle), { fuera: 0, duda: 0, inactivo: 2, tecnica: 5, total: 7 });
  assert.ok(!cle.some((b) => b.jugador === "Carson Schwesinger"), "Out for Week 14 no es de este partido");
  assert.ok(!cle.some((b) => b.jugador === "Deshaun Watson"), "la lista de lesionados no se enseña");
  assert.ok(cle.every((b) => !b.jugador.includes("&")));
});

test("lo de otra temporada no entra, aunque no traiga semana", () => {
  const was = bajasDelPartido(de(18), 14, "2026-12-13T18:00:00Z")!;
  assert.ok(!was.some((b) => b.jugador === "Logan Thomas" || b.jugador === "Chase Young"));
});

test("sin un solo registro es «no lo mandó» (null); con registros pero ninguno de la semana es []", () => {
  assert.equal(bajasDelPartido(de(1), 14, "2026-12-13T21:05:00Z"), null);
  assert.deepEqual(bajasDelPartido(de(22), 14, "2026-12-15T01:15:00Z"), []);
});

test("sin semana en el texto: entra si es de los 7 días antes del partido", () => {
  const fase = [r("Sidelined", "Knee - Out for Wild Card vs. Buffalo", "A", "2027-01-08"), r("Sidelined", "Knee - Out for Wild Card vs. Buffalo", "B", "2026-12-20")];
  assert.deepEqual(bajasDelPartido(fase, null, "2027-01-10T18:00:00Z")!.map((b) => b.jugador), ["A"]);
});

test("semana, unidad y zona", () => {
  assert.equal(semanaNfl("Semana 13"), 13); assert.equal(semanaNfl("Comodines"), null); assert.equal(semanaNfl(null), null);
  assert.equal(unidadNfl("WR"), "ataque"); assert.equal(unidadNfl("CB"), "defensa"); assert.equal(unidadNfl("K"), "especiales"); assert.equal(unidadNfl(null), "sin");
  assert.equal(zonaNflEs("Knee - MCL"), "rodilla, ligamento colateral");
  assert.equal(zonaNflEs("Lower Leg"), "pierna");
  assert.equal(zonaNflEs("Something Odd"), "Something Odd");
  assert.equal(zonaNflEs(null), null);
});
