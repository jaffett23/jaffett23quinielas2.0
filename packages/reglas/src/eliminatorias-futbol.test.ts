import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SORTEO_SIN_CAMBIOS, ganaSerie, sorteosCompatibles, liguillaMx, llaveChampions, sorteoAlAzar, type Serie, type SorteoChampions } from "./eliminatorias-futbol.ts";

const F = JSON.parse(readFileSync(new URL("./datos-prueba/futbol-2023-2026.json", import.meta.url), "utf8"));
type Pierna = [string, string, number, number, string | null];
const par = (a: string, b: string) => [a, b].sort().join("|");

/** Un `gana` que contesta con lo que pasó de verdad. Truena si la llave arma una serie que no existió. */
function real(rondas: Record<string, Pierna[]>, empateAlMejor: (r: string) => boolean) {
  const series = new Map<string, Pierna[]>();
  for (const [r, ps] of Object.entries(rondas)) for (const x of ps) {
    const k = `${r}:${par(x[0], x[1])}`;
    series.set(k, [...(series.get(k) ?? []), x]);
  }
  return (s: Serie, r: string) => {
    const ps = series.get(`${r}:${par(s.alto, s.bajo)}`);
    if (!ps) throw new Error(`serie que no existió: ${r} ${s.alto}–${s.bajo}`);
    let a = 0, b = 0, pen: string | null = null;
    for (const [l, v, gl, gv, p] of ps) {
      if (l === s.alto) { a += gl; b += gv; } else { a += gv; b += gl; }
      if (p) pen = p === "L" ? l : v;
    }
    return ganaSerie(s, a, b, empateAlMejor(r)) ?? pen!;
  };
}

const sorteos = function* (): Generator<SorteoChampions> {
  for (let m = 0; m < 2048; m++) {
    const b = (i: number) => !!((m >> i) & 1);
    yield { playoff: [b(0), b(1), b(2), b(3)], octavos: [b(4), b(5), b(6), b(7)], mitades: [b(8), b(9), b(10)] };
  }
};

for (const c of F.champions) {
  test(`Champions ${c.temporada}: el Anexo B explica la llave real con un solo sorteo, y sale el campeón real`, () => {
    const gana = real({ playoff: c.playoff, octavos: c.octavos, cuartos: c.cuartos, semis: c.semis, final: c.final }, () => false);
    const buenos: ReturnType<typeof llaveChampions>[] = [];
    for (const s of sorteos()) { try { buenos.push(llaveChampions(c.tabla, s, gana)); } catch { /* ese sorteo arma una serie que no existió */ } }
    assert.equal(buenos.length, 1);
    const L = buenos[0]!;
    const [l, v, gl, gv, p] = c.final[0] as Pierna;
    assert.equal(L.campeon, gl > gv ? l : gl < gv ? v : p === "L" ? l : v);
    // En el playoff y en octavos el mejor de la tabla cierra en casa.
    for (const [r, ss] of [["playoff", L.playoff], ["octavos", L.octavos]] as const) for (const s of ss) {
      const piernas = (c[r] as Pierna[]).filter((x) => par(x[0], x[1]) === par(s.alto, s.bajo));
      assert.equal(piernas.at(-1)![0], s.alto, `${r}: ${s.alto} cierra en casa`);
    }
  });
}

test("Champions: estructura fija sin sorteo · 9–24, los de 15/16–17/18 contra el 1 y el 2, mitades 1·7·3·5 y 2·8·4·6", () => {
  const orden = Array.from({ length: 36 }, (_, i) => String(i + 1));
  const L = llaveChampions(orden, SORTEO_SIN_CAMBIOS, (s) => s.alto); // siempre pasa el mejor
  assert.deepEqual(L.playoff.slice(0, 2).map((s) => [s.alto, s.bajo]), [["9", "24"], ["10", "23"]]);
  assert.deepEqual(L.octavos.map((s) => [s.alto, s.bajo]), [["1", "15"], ["7", "9"], ["3", "13"], ["5", "11"], ["2", "16"], ["8", "10"], ["4", "14"], ["6", "12"]]);
  assert.deepEqual(L.cuartos.map((s) => [s.alto, s.bajo]), [["1", "7"], ["3", "5"], ["2", "8"], ["4", "6"]]);
  assert.deepEqual([L.semis[0]!.alto, L.semis[0]!.bajo, L.final.alto, L.final.bajo, L.campeon], ["1", "3", "1", "2", "1"]);
});

test("Champions: cada sorteo cambia solo lo suyo y nadie juega dos veces", () => {
  const orden = Array.from({ length: 36 }, (_, i) => String(i + 1));
  for (let i = 0; i < 50; i++) {
    let k = i * 7919;
    const s = sorteoAlAzar(() => ((k = (k * 48271) % 2147483647) / 2147483647));
    const L = llaveChampions(orden, s, (x) => x.bajo); // siempre pasa el peor
    const enOctavos = L.octavos.flatMap((x) => [x.alto, x.bajo]);
    assert.equal(new Set(enOctavos).size, 16);
    assert.ok(enOctavos.every((id) => +id <= 8 || +id >= 17), "pasaron los de abajo del playoff");
    assert.equal(L.pasan.final.length, 1);
  }
});

for (const t of F.ligamx.filter((t: { playin: boolean }) => !t.playin)) {
  test(`Liguilla ${t.torneo}: 1–8 · 2–7 · 3–6 · 4–5, re-siembra y campeón real`, () => {
    const gana = real({ cuartos: t.cuartos, semis: t.semis, final: t.final }, (r) => r !== "final");
    const L = liguillaMx(t.tabla, gana);
    const [l, v, gl, gv, p] = t.final.at(-1) as Pierna;
    const ida = t.final[0] as Pierna;
    const globalL = gl + (ida[0] === l ? ida[2] : ida[3]), globalV = gv + (ida[0] === v ? ida[2] : ida[3]);
    assert.equal(L.campeon, globalL > globalV ? l : globalL < globalV ? v : p === "L" ? l : v);
    assert.equal(L.semis.length, 2);
  });
}

test("Liguilla: el empate global lo gana el mejor sembrado en cuartos y semis, no en la final", () => {
  const s = { alto: "A", bajo: "B" };
  assert.equal(ganaSerie(s, 2, 2, true), "A");
  assert.equal(ganaSerie(s, 2, 2, false), null);
  assert.equal(ganaSerie(s, 1, 3, true), "B");
});

test("Liguilla: re-siembra · si pasan el 8, el 7, el 3 y el 4, las semis son 3–8 y 4–7", () => {
  const orden = ["1", "2", "3", "4", "5", "6", "7", "8"];
  const pasan = new Set(["8", "7", "3", "4"]);
  const L = liguillaMx(orden, (s, r) => (r === "cuartos" ? (pasan.has(s.alto) ? s.alto : s.bajo) : s.alto));
  assert.deepEqual(L.semis.map((s) => [s.alto, s.bajo]), [["3", "8"], ["4", "7"]]);
  assert.deepEqual([L.final.alto, L.final.bajo, L.campeon], ["3", "4", "3"]);
});

for (const c of F.champions) {
  test(`Champions ${c.temporada}: los cruces publicados fijan el sorteo poco a poco (2,048 → 128 → 8 → 1)`, () => {
    const cr = (ps: Pierna[]) => ps.map((x) => [x[0], x[1]] as [string, string]);
    assert.equal(sorteosCompatibles(c.tabla, []).length, 2048);
    assert.equal(sorteosCompatibles(c.tabla, cr(c.playoff)).length, 128, "el playoff fija sus 4 decisiones");
    assert.equal(sorteosCompatibles(c.tabla, cr([...c.playoff, ...c.octavos])).length, 8, "octavos fija las suyas; faltan las mitades");
    const todo = cr([...c.playoff, ...c.octavos, ...c.cuartos, ...c.semis, ...c.final]);
    assert.equal(sorteosCompatibles(c.tabla, todo).length, 1);
    assert.equal(sorteosCompatibles(c.tabla, [[c.tabla[0], c.tabla[1]]]).length, 0, "el 1 y el 2 no se cruzan en octavos");
  });
}
