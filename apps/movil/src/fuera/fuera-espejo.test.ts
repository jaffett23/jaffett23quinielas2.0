/**
 * Las funciones 'widget' se convierten en texto y no pueden importar nada: llevan sus colores,
 * textos y nombres de liga copiados entre marcas `espejo:…` y `fin`. Esta prueba falla si una
 * copia se separa de tema.ts, de textos/ o de las reglas.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { nombreCorto } from "@jaffett23/reglas";
import { en } from "../textos/en.ts";
import { es } from "../textos/es.ts";

const aqui = import.meta.dirname;
const archivos = ["ios", "android"].flatMap((d) => readdirSync(join(aqui, d)).filter((f) => f.endsWith(".tsx")).map((f) => join(aqui, d, f)));
const bloque = (fuente: string, cual: string) => [...fuente.matchAll(new RegExp(`/\\* espejo:${cual} \\*/([\\s\\S]*?)/\\* fin \\*/`, "g"))].map((m) => m[1]!);
const pares = (texto: string) => [...texto.matchAll(/"?([\w-]+)"?:\s*"([^"]*)"/g)].map((m) => [m[1]!, m[2]!] as const);

const tema = readFileSync(join(aqui, "..", "tema.ts"), "utf8");
const paleta = new Map(pares(tema.slice(tema.indexOf("export const color"), tema.indexOf("};", tema.indexOf("export const color")))));

test("los colores copiados son los de tema.ts", () => {
  let vistos = 0;
  for (const f of archivos) for (const b of bloque(readFileSync(f, "utf8"), "colores")) for (const [k, v] of pares(b)) {
    vistos++;
    assert.equal(v.toUpperCase(), paleta.get(k)?.toUpperCase(), `${f}: color.${k}`);
  }
  assert.ok(vistos >= 20, "no encontró los bloques de colores");
});

test("los textos copiados son los de textos/es y en", () => {
  const de = (t: typeof es) => ({ ...t.fuera.partido, ...t.fuera.partido.estado, ...t.fuera.fantasy, ...t.fuera.fantasy.motivo, ...t.fuera.fantasy.reto }) as Record<string, unknown>;
  let vistos = 0;
  for (const f of archivos) for (const b of bloque(readFileSync(f, "utf8"), "textos")) {
    for (const [idioma, t] of [["es", es], ["en", en]] as const) {
      const trozo = b.slice(b.indexOf(`${idioma}: {`), b.indexOf("}", b.indexOf(`${idioma}: {`)));
      for (const [k, v] of pares(trozo)) { vistos++; assert.equal(v, de(t)[k], `${f}: ${idioma}.${k}`); }
    }
  }
  assert.ok(vistos >= 10, "no encontró los bloques de textos");
});

test("los nombres cortos de liga son los de las reglas", () => {
  let vistos = 0;
  for (const f of archivos) for (const b of bloque(readFileSync(f, "utf8"), "ligas")) for (const [k, v] of pares(b.slice(b.indexOf("=")))) {
    vistos++;
    assert.equal(v, nombreCorto(k, "?"), `${f}: ${k}`);
  }
  assert.ok(vistos >= 6);
});

// El React Compiler toma por componente a toda función con Mayúscula que devuelve JSX y le mete
// `_c(n)`, su caché. Dentro de la extensión `_c` no existe: el diseño truena y el sistema pinta la
// Live Activity en negro y el widget en blanco (8 de diciembre de 2026). Dentro de una función
// 'widget', las piezas son funciones en minúscula que se llaman: `{prenda(p.local, 26)}`.
test("ninguna función 'widget' trae componentes anidados", () => {
  for (const f of archivos.filter((x) => x.includes("/ios/"))) {
    const anidados = [...readFileSync(f, "utf8").matchAll(/^[ \t]+(?:const\s+([A-Z]\w*)\s*=\s*\(|function\s+([A-Z]\w*))/gm)].map((m) => m[1] ?? m[2]);
    assert.deepEqual(anidados, [], `${f}: ${anidados.join(", ")}`);
  }
});
