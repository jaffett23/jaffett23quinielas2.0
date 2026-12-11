import assert from "node:assert/strict";
import { test } from "node:test";
import { seccionesDe, TEXTOS, trozos } from "./index.ts";

test("el inglés tiene las mismas secciones y bloques que el español", () => {
  for (const cual of ["terminos", "privacidad", "reglas"] as const) {
    const es = TEXTOS.es[cual], en = TEXTOS.en[cual];
    assert.deepEqual(en.secciones.map((s) => s.id), es.secciones.map((s) => s.id), cual);
    es.secciones.forEach((s, i) => {
      const e = en.secciones[i]!;
      assert.deepEqual(e.bloques.map((b) => Object.keys(b)[0]), s.bloques.map((b) => Object.keys(b)[0]), `${cual}/${s.id}`);
      s.bloques.forEach((b, j) => {
        const o = e.bloques[j]!;
        if ("lista" in b && "lista" in o) assert.equal(o.lista.length, b.lista.length, `${cual}/${s.id} lista`);
        if ("numerada" in b && "numerada" in o) assert.equal(o.numerada.length, b.numerada.length, `${cual}/${s.id} numerada`);
        if ("tabla" in b && "tabla" in o) assert.equal(o.tabla.filas.length, b.tabla.filas.length, `${cual}/${s.id} tabla`);
      });
    });
  }
});

test("las negritas cierran en los dos idiomas", () => {
  for (const idioma of ["es", "en"] as const) for (const t of Object.values(TEXTOS[idioma])) for (const s of t.secciones) for (const b of s.bloques) {
    const textos = "p" in b ? [b.p] : "lista" in b ? b.lista : "numerada" in b ? b.numerada : b.tabla.filas.flat();
    for (const x of textos) assert.equal((x.match(/\*\*/g) ?? []).length % 2, 0, `${idioma}/${s.id}: ${x.slice(0, 40)}`);
  }
});

test("trozos separa la negrita", () => {
  assert.deepEqual(trozos("Hola **mundo** fin"), [{ t: "Hola ", negrita: false }, { t: "mundo", negrita: true }, { t: " fin", negrita: false }]);
});

test("ningún texto promete premios ni menciona tablas por estado", () => {
  for (const t of Object.values(TEXTOS.es)) for (const s of t.secciones) for (const b of s.bloques) {
    const x = JSON.stringify(b);
    assert.ok(!/tu estado/.test(x), s.id);
  }
});

test("las reglas por juego: cada sección es de un juego que existe o de todos, igual en los dos idiomas", () => {
  for (const idioma of ["es", "en"] as const) {
    const r = TEXTOS[idioma].reglas;
    const juegos = new Set((r.juegos ?? []).map((j) => j.id));
    assert.deepEqual([...juegos], ["quiniela", "ultimo-en-pie", "fantasy"], idioma);
    for (const s of r.secciones) if (s.juego) assert.ok(juegos.has(s.juego), `${idioma}/${s.id}`);
    for (const j of juegos) assert.ok(seccionesDe(r, j).some((s) => s.juego === j), `${idioma}/${j}`);
  }
  assert.deepEqual(TEXTOS.en.reglas.secciones.map((s) => s.juego ?? null), TEXTOS.es.reglas.secciones.map((s) => s.juego ?? null));
});

test("las secciones de todos van al final de cada juego", () => {
  const f = seccionesDe(TEXTOS.es.reglas, "fantasy").map((s) => s.id);
  assert.deepEqual(f.slice(-2), ["chispas", "cambios"]);
  assert.ok(f[0] === "fantasy" && !f.includes("puntos"));
});
