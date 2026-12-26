import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  apuntaHilo, avanzaHilo, creaHilo, enElAro, HILO, hilosAlArrancar, impulsaHilo, quienesHilo, repiteHilo, tocaHilo,
  type ModoHilo, type PartidaHilo, type ToqueHilo,
} from "./ultimo-hilo.ts";

const hastaElFin = (e: PartidaHilo) => { while (!e.fin) avanzaHilo(e); return e; };

/** Juega como lo haría un teléfono: apunta, anota los toques y los devuelve. */
function juega(semilla: number, modo: ModoHilo, bolas = 4, pronos: number | null = 2) {
  const quien = quienesHilo(modo, bolas, 0, pronos), e = creaHilo(semilla, quien), toques: ToqueHilo[] = [];
  while (!e.fin) {
    const b = e.bolas[0]!, toca = modo === "tiros" ? HILO.tiros.includes(e.paso) : e.paso > b.listo + 40;
    const m = b.vivo && toca ? apuntaHilo(e, 0, 0) : null;
    if (m) {
      const t = { paso: e.paso, x: Math.round(m.x * 1000), y: Math.round(m.y * 1000) };
      if (tocaHilo(e, modo, 0, t)) toques.push(t);
    }
    avanzaHilo(e);
  }
  return { e, quien, toques };
}

test("la misma semilla da la misma partida", () => {
  const a = hastaElFin(creaHilo(23, quienesHilo("mira", 4, 0, null))), b = hastaElFin(creaHilo(23, quienesHilo("mira", 4, 0, null)));
  assert.deepEqual(a.lugares, b.lugares);
  assert.equal(a.paso, b.paso);
  assert.deepEqual(a.bolas.map((x) => [x.x, x.y]), b.bolas.map((x) => [x.x, x.y]));
});

test("el motor no usa funciones que cada teléfono redondea distinto", () => {
  const codigo = readFileSync(new URL("./ultimo-hilo.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const usa = [...codigo.matchAll(/Math\.(\w+)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(usa)].sort(), ["abs", "floor", "imul", "max", "min", "sqrt"]);
  assert.ok(!codigo.includes("**"));
});

test("el aro propio coincide con el coseno y el seno", () => {
  for (let k = -40; k <= 40; k++) {
    const p = enElAro(k / 40);
    assert.ok(Math.abs(p.x - Math.cos((k / 40) * 2 * Math.PI)) < 1e-9);
    assert.ok(Math.abs(p.y - Math.sin((k / 40) * 2 * Math.PI)) < 1e-9);
  }
});

test("de 3 a 8 bolas, nunca más de 200 hilos al arrancar y siempre hay un orden completo", () => {
  for (let n = HILO.minBolas; n <= HILO.maxBolas; n++) {
    assert.ok(hilosAlArrancar(n) * n <= HILO.hilosEnTotal);
    for (let s = 1; s <= 5; s++) {
      const e = hastaElFin(creaHilo(s, quienesHilo("mira", n, 0, null)));
      assert.deepEqual([...e.lugares].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i));
      assert.equal(e.lugares[0], e.gana);
      assert.ok(e.paso <= HILO.tope);
    }
  }
  assert.throws(() => quienesHilo("mira", 2, 0, null), RangeError);
  assert.throws(() => quienesHilo("mira", 9, 0, null), RangeError);
  assert.throws(() => quienesHilo("mueve", 4, 1, 1), RangeError);
});

test("una pelota rompe todos los hilos que toca: al final de cada paso ninguno la atraviesa", () => {
  for (const n of [3, 4, 8]) for (let s = 1; s <= 3; s++) {
    const e = creaHilo(s, quienesHilo("mueve", n, 0, 1));
    while (!e.fin) {
      avanzaHilo(e);
      for (const b of e.bolas) if (b.vivo) for (const h of b.hilos) for (const o of e.bolas) {
        if (o === b || !o.vivo) continue;
        // Se mide con puntos sobre el hilo, sin usar la cuenta del motor.
        for (let k = 0; k <= 24; k++) {
          const d = Math.hypot(b.x + ((h.x - b.x) * k) / 24 - o.x, b.y + ((h.y - b.y) * k) / 24 - o.y);
          if (d < HILO.radio) assert.fail(`semilla ${s}, ${n} pelotas, paso ${e.paso}: un hilo quedó a ${d.toFixed(3)}`);
        }
      }
    }
  }
});

test("la partida ni se acaba en un parpadeo ni se eterniza", () => {
  for (const n of [3, 4, 8]) {
    const dura = Array.from({ length: 200 }, (_, s) => hastaElFin(creaHilo(s + 1, quienesHilo("mira", n, 0, null))).paso / 120).sort((a, b) => a - b);
    assert.ok(dura[100]! > 12 && dura[100]! < 35, `${n} pelotas: ${dura[100]}`);
    assert.ok(dura.at(-1)! < 60, `${n} pelotas: ${dura.at(-1)}`);
  }
});

test("en «mira» nadie mueve nada; Pronos solo juega si se le invita", () => {
  assert.deepEqual(quienesHilo("mira", 3, 0, 1), ["solo", "solo", "solo"]);
  assert.deepEqual(quienesHilo("mueve", 3, 0, 1), ["tu", "pronos", "solo"]);
  assert.deepEqual(quienesHilo("mueve", 3, 1, null), ["solo", "tu", "solo"]);
});

test("ningún lugar de salida lleva ventaja", () => {
  const N = 600, gana = [0, 0, 0];
  for (let s = 1; s <= N; s++) gana[hastaElFin(creaHilo(s, quienesHilo("mira", 3, 0, null))).gana!]!++;
  // Lo parejo son 200; 60 son cinco desviaciones.
  for (const g of gana) assert.ok(Math.abs(g - N / 3) < 60, String(gana));
});

test("el servidor repite la partida del teléfono y llega al mismo lugar", () => {
  for (const modo of ["mueve", "tiros"] as const) for (let s = 1; s <= 12; s++) {
    const { e, quien, toques } = juega(s, modo);
    assert.ok(toques.length > 0);
    assert.deepEqual(repiteHilo(s, quien, modo, 0, toques), { valida: true, lugar: e.lugares.indexOf(0) + 1, pasos: e.paso });
  }
});

test("los toques imposibles anulan la partida", () => {
  const { quien, toques } = juega(3, "mueve"), uno = toques[0]!;
  const mala = (t: ToqueHilo[]) => assert.deepEqual(repiteHilo(3, quien, "mueve", 0, t), { valida: false });
  mala([uno, { ...uno, paso: uno.paso + 10 }]); // sin recargar
  mala([uno, uno]); // dos en el mismo paso
  mala([{ ...uno, x: 5000 }]); // fuera de la arena
  mala([{ ...uno, x: 0.5 }]); // sin redondear
  mala([{ ...uno, x: Number.NaN }]);
  mala([...toques, { paso: HILO.tope + 1, x: 0, y: 0 }]); // después del final
  mala([toques[1]!, uno]); // fuera de orden
  assert.deepEqual(repiteHilo(3, quien, "tiros", 0, [{ paso: 500, x: 0, y: 0 }]), { valida: false });
  assert.deepEqual(repiteHilo(3, quienesHilo("mira", 4, 0, null), "mira", 0, [{ paso: 0, x: 0, y: 0 }]), { valida: false });
});

test("apuntar gana bastante más que no tocar nada", () => {
  let con = 0, sin = 0;
  for (let s = 1; s <= 300; s++) {
    if (juega(s, "mueve").e.gana === 0) con++;
    if (hastaElFin(creaHilo(s, quienesHilo("mueve", 4, 0, 2))).gana === 0) sin++;
  }
  assert.ok(con > sin * 1.3, `${con} contra ${sin}`);
});

test("quien ya salió no puede impulsarse", () => {
  const e = hastaElFin(creaHilo(7, quienesHilo("mueve", 4, 0, null))), fuera = e.lugares.at(-1)!;
  assert.equal(impulsaHilo(e, fuera, 0.1, 0.1), false);
});
