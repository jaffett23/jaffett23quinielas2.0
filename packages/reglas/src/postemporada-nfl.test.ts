import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { llaveNfl, sembrarNfl, type EquipoNfl, type ResultadoNfl } from "./postemporada-nfl.ts";

/**
 * Las tres últimas temporadas completas, tal como las da API-Sports (pedidas el
 * 14 de diciembre de 2026: tres peticiones). Las siembras esperadas se cotejan
 * además contra los cruces reales de comodines que vienen en el mismo archivo.
 */
type Fixture = { divisiones: Record<string, string>; temporadas: Record<string, { reg: [string, string, number, number][]; post: [string, string, string, number, number][] }> };
const F: Fixture = JSON.parse(readFileSync(new URL("./datos-prueba/nfl-2023-2025.json", import.meta.url), "utf8"));
const EQUIPOS: EquipoNfl[] = Object.entries(F.divisiones).map(([id, division]) => ({ id, division, conferencia: division.slice(0, 3) as "AFC" | "NFC" }));
const temporada = (s: string): ResultadoNfl[] => F.temporadas[s]!.reg.map(([local, visita, pl, pv]) => ({ local, visita, puntosLocal: pl, puntosVisita: pv, ganador: pl > pv ? local : pv > pl ? visita : null }));

const REALES: Record<string, { AFC: string[]; NFC: string[] }> = {
  "2023": { AFC: ["BAL", "BUF", "KC", "HOU", "CLE", "MIA", "PIT"], NFC: ["SF", "DAL", "DET", "TB", "PHI", "LAR", "GB"] },
  "2024": { AFC: ["KC", "BUF", "BAL", "HOU", "LAC", "PIT", "DEN"], NFC: ["DET", "PHI", "TB", "LAR", "MIN", "WSH", "GB"] },
  "2025": { AFC: ["DEN", "NE", "JAX", "PIT", "HOU", "BUF", "LAC"], NFC: ["SEA", "CHI", "PHI", "CAR", "LAR", "SF", "GB"] },
};

for (const s of Object.keys(REALES)) {
  test(`siembra real ${s}: los catorce, en su orden`, () => {
    const r = sembrarNfl(EQUIPOS, temporada(s));
    assert.deepEqual(r.AFC.sembrados, REALES[s]!.AFC);
    assert.deepEqual(r.NFC.sembrados, REALES[s]!.NFC);
  });
  test(`siembra real ${s}: coincide con los cruces de comodines que se jugaron`, () => {
    const cruces = F.temporadas[s]!.post.filter((p) => p[0] === "Wild Card").map(([, l, v]) => `${l}-${v}`).sort();
    const esperados = (["AFC", "NFC"] as const).flatMap((c) => [[1, 6], [2, 5], [3, 4]].map(([a, b]) => `${REALES[s]![c][a!]}-${REALES[s]![c][b!]}`)).sort();
    assert.deepEqual(cruces, esperados);
  });
}

test("2023: Dallas es el 2 de la NFC y no Detroit (los dos 12-5): le ganó el cara a cara", () => {
  const r = sembrarNfl(EQUIPOS, temporada("2023"));
  assert.deepEqual(r.NFC.sembrados.slice(1, 3), ["DAL", "DET"]);
  assert.deepEqual(r.motivos.DAL, { paso: "cara_a_cara", sobre: ["DET"], ambito: "comodin" });
});

// ── Casos de laboratorio: una conferencia chica para aislar cada regla ─────

const LAB: EquipoNfl[] = [
  { id: "A1", division: "AFC Norte", conferencia: "AFC" }, { id: "A2", division: "AFC Norte", conferencia: "AFC" }, { id: "A3", division: "AFC Norte", conferencia: "AFC" },
  { id: "B1", division: "AFC Sur", conferencia: "AFC" }, { id: "B2", division: "AFC Sur", conferencia: "AFC" },
  { id: "C1", division: "AFC Este", conferencia: "AFC" }, { id: "C2", division: "AFC Este", conferencia: "AFC" },
  { id: "D1", division: "AFC Oeste", conferencia: "AFC" }, { id: "D2", division: "AFC Oeste", conferencia: "AFC" },
];
const g = (local: string, visita: string, ganador: string | null): ResultadoNfl => ({ local, visita, ganador });

test("un empate cuenta como medio ganado y medio perdido", () => {
  const r = sembrarNfl(LAB, [g("A1", "A2", null), g("A1", "B1", "A1")]);
  assert.deepEqual(r.registros.A1, { g: 1, p: 0, e: 1 });
  assert.equal(r.divisiones["AFC Norte"]![0], "A1");
});

test("división, dos equipos: decide el cara a cara antes que todo lo demás", () => {
  const r = sembrarNfl(LAB, [g("A1", "A2", "A2"), g("A1", "C1", "A1"), g("A2", "C1", "C1")]);
  assert.equal(r.divisiones["AFC Norte"]![0], "A2");
  assert.equal(r.motivos.A2!.paso, "cara_a_cara");
});

test("división, tres empatados: el cara a cara de tres saca al primero y los otros dos empiezan de nuevo", () => {
  // Los tres 2-2. Entre ellos: A1 2-1, A3 1-1 y A2 1-2. A1 sale primero; A2 y A3 vuelven
  // al paso 1 de dos, donde A3 le ganó a A2.
  const r = sembrarNfl(LAB, [
    g("A1", "A2", "A1"), g("A2", "A1", "A2"), g("A1", "A3", "A1"), g("A3", "A2", "A3"),
    g("A1", "D2", "D2"), g("A2", "C1", "A2"), g("A3", "C1", "C1"), g("A3", "D1", "A3"),
  ]);
  for (const id of ["A1", "A2", "A3"]) assert.deepEqual(r.registros[id], { g: 2, p: 2, e: 0 });
  assert.deepEqual(r.divisiones["AFC Norte"], ["A1", "A3", "A2"]);
  assert.deepEqual(r.motivos.A1, { paso: "cara_a_cara", sobre: ["A2", "A3"], ambito: "division" });
  assert.equal(r.motivos.A3!.paso, "cara_a_cara");
});

test("comodín, tres de divisiones distintas: la barrida sube a quien le ganó a todos", () => {
  // A2, B2 y C2 quedan 2-1. B2 les ganó a A2 y a C2: es el primer comodín por barrida.
  const r = sembrarNfl(LAB, [
    ...["A1", "B1", "C1"].flatMap((c) => [g(c, "A3", c), g(c, "A3", c), g(c, "A3", c)]),
    g("D1", "D2", "D1"), g("D1", "D2", "D1"), g("D1", "D2", "D1"),
    g("B2", "A2", "B2"), g("B2", "C2", "B2"), g("D2", "B2", "D2"),
    g("A2", "D2", "A2"), g("A2", "D2", "A2"), g("C2", "D2", "C2"), g("C2", "D2", "C2"),
  ]);
  for (const id of ["A2", "B2", "C2"]) assert.deepEqual(r.registros[id], { g: 2, p: 1, e: 0 });
  assert.deepEqual(r.AFC.sembrados.slice(0, 4).sort(), ["A1", "B1", "C1", "D1"]);
  assert.equal(r.AFC.sembrados[4], "B2");
  assert.equal(r.motivos.B2!.paso, "barrida");
});

test("comodín con dos de la misma división: primero se deja solo al mejor de la división", () => {
  // A2 y A3 (misma división) y B2 empatan 1-0. A3 le ganó a A2, así que A2 no puede salir antes que A3.
  const r = sembrarNfl(LAB, [g("A3", "A2", "A3"), g("A2", "D2", "A2"), g("A2", "D2", "A2"), g("B2", "D2", "B2"), g("B2", "D2", "B2"), g("A3", "D2", "A3"), g("A1", "D2", "A1"), g("A1", "D2", "A1"), g("A1", "D2", "A1")]);
  const orden = [...r.AFC.sembrados, ...r.AFC.fuera];
  assert.ok(orden.indexOf("A3") < orden.indexOf("A2"));
});

test("la moneda es determinista: el mismo escenario da el mismo lugar, y la semilla lo cambia", () => {
  const dos: EquipoNfl[] = [{ id: "X", division: "NFC Norte", conferencia: "NFC" }, { id: "Y", division: "NFC Norte", conferencia: "NFC" }];
  const a = sembrarNfl(dos, [], "s1").divisiones["NFC Norte"];
  assert.deepEqual(sembrarNfl(dos, [], "s1").divisiones["NFC Norte"], a);
  assert.equal(sembrarNfl(dos, [], "s1").motivos[a![0]!]!.paso, "moneda");
  const caras = new Set(["s1", "s2", "s3", "s4", "s5", "s6"].map((s) => sembrarNfl(dos, [], s).divisiones["NFC Norte"]![0]));
  assert.equal(caras.size, 2);
});

test("un simulado sin marcador no suma puntos; con marcador, sí decide los netos", () => {
  // A1 y A2 idénticos salvo los puntos: con marcador decide 'netos' (o antes un ranking).
  const sin = [g("A1", "C1", "A1"), g("A2", "C2", "A2")];
  const con: ResultadoNfl[] = [{ local: "A1", visita: "C1", ganador: "A1", puntosLocal: 30, puntosVisita: 10 }, { local: "A2", visita: "C2", ganador: "A2", puntosLocal: 20, puntosVisita: 17 }];
  assert.equal(sembrarNfl(LAB, sin, "z").motivos[sembrarNfl(LAB, sin, "z").divisiones["AFC Norte"]![0]!]!.paso, "moneda");
  const r = sembrarNfl(LAB, con, "z");
  assert.equal(r.divisiones["AFC Norte"]![0], "A1");
  assert.notEqual(r.motivos.A1!.paso, "moneda");
});

test("la llave: 2–7, 3–6, 4–5; el 1 recibe al peor que siga vivo", () => {
  const s = { AFC: { sembrados: ["a1", "a2", "a3", "a4", "a5", "a6", "a7"], fuera: [] }, NFC: { sembrados: ["n1", "n2", "n3", "n4", "n5", "n6", "n7"], fuera: [] } };
  // Gana siempre la visita en comodines: siguen 7, 6 y 5. El 1 recibe al 7.
  const l = llaveNfl(s, (c) => (c.ronda === "comodines" ? c.visita : c.local));
  const d1 = l.cruces.find((c) => c.clave === "AFC-d1")!;
  assert.deepEqual([d1.local, d1.visita], ["a1", "a7"]);
  const d2 = l.cruces.find((c) => c.clave === "AFC-d2")!;
  assert.deepEqual([d2.local, d2.visita], ["a5", "a6"]);
  assert.equal(l.cruces.length, 13);
  assert.equal(l.campeon, "a1");
});

test("la llave ignora una elección que no es de ese cruce y deja al local", () => {
  const s = { AFC: { sembrados: ["a1", "a2", "a3", "a4", "a5", "a6", "a7"], fuera: [] }, NFC: { sembrados: ["n1", "n2", "n3", "n4", "n5", "n6", "n7"], fuera: [] } };
  const l = llaveNfl(s, () => "nadie");
  assert.equal(l.campeon, "a1");
});
