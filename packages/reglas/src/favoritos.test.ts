import assert from "node:assert/strict";
import { test } from "node:test";
import { buscarEquipos, cabeEnLiga, esFavorito, llano, nombresFavoritos, subirFavoritos, type EquipoBuscable } from "./favoritos.ts";

const E: EquipoBuscable[] = [
  { id: 1, liga_clave: "liga-mx", nombre: "América", abreviatura: "AME", alias: ["aguilas", "las aguilas"], favorito: true },
  { id: 2, liga_clave: "liga-mx", nombre: "Chivas", nombre_largo: "Guadalajara", abreviatura: "GDL", alias: ["guadalajara", "rebano"] },
  { id: 3, liga_clave: "liga-mx", nombre: "Rayados", nombre_largo: "Monterrey", abreviatura: "MTY", alias: ["monterrey", "la pandilla"] },
  { id: 4, liga_clave: "laliga", nombre: "Barcelona", abreviatura: "BAR", alias: ["barca", "blaugrana"], favorito: true },
  { id: 5, liga_clave: "nfl", nombre: "Eagles", abreviatura: "PHI", alias: ["philadelphia", "aguilas"] },
  { id: 6, liga_clave: "liga-mx", nombre: "Pumas", abreviatura: "UNAM", alias: ["unam"], favorito: true },
];
const nombres = (q: string, liga: string | null = null) => buscarEquipos(E, q, liga).map((h) => h.equipo.nombre);

test("sin escribir nada devuelve todo en el orden de la base, o solo una liga", () => {
  assert.deepEqual(nombres(""), E.map((e) => e.nombre));
  assert.deepEqual(nombres("  ", "laliga"), ["Barcelona"]);
});

test("encuentra por apodo sin acentos ni mayúsculas, y dice cuál casó", () => {
  assert.deepEqual(buscarEquipos(E, "Barça").map((h) => [h.equipo.nombre, h.apodo]), [["Barcelona", "barca"]]);
  assert.deepEqual(buscarEquipos(E, "guadalaj").map((h) => [h.equipo.nombre, h.apodo]), [["Chivas", "guadalajara"]]);
  assert.deepEqual(nombres("AMERICA"), ["América"]);
});

test("el nombre que empieza con lo escrito va antes que un apodo; la abreviatura exacta cuenta", () => {
  assert.deepEqual(nombres("aguilas"), ["América", "Eagles"]);
  assert.deepEqual(nombres("mty"), ["Rayados"]);
  assert.deepEqual(nombres("pandilla"), ["Rayados"]);
  assert.deepEqual(nombres("xyz"), []);
});

test("un partido es de mis equipos por nombre, también en otra liga (la Champions)", () => {
  const f = nombresFavoritos(E);
  assert.ok(esFavorito(f, "Inter", "barcelona"));
  assert.ok(!esFavorito(f, "Chivas", "Rayados"));
  assert.equal(llano("  Atlético   de Madrid "), "atletico de madrid");
});

test("los partidos de mis equipos suben sin perder el orden de la hora", () => {
  const ps = [{ local_nombre: "Chivas", visitante_nombre: "Rayados", h: 1 }, { local_nombre: "Eagles", visitante_nombre: "Bears", h: 2 },
    { local_nombre: "Pumas", visitante_nombre: "Toluca", h: 3 }, { local_nombre: "Getafe", visitante_nombre: "Barcelona", h: 4 }];
  assert.deepEqual(subirFavoritos(ps, nombresFavoritos(E)).map((p) => p.h), [3, 4, 1, 2]);
  assert.deepEqual(subirFavoritos(ps, new Set()).map((p) => p.h), [1, 2, 3, 4]);
});

test("tope por liga: tres de la Liga MX ya no dejan un cuarto; quitar uno siempre se puede", () => {
  const tres = E.map((e) => (e.id === 3 ? { ...e, favorito: true } : e));
  assert.ok(!cabeEnLiga(tres, E[1]!, 3));
  assert.ok(cabeEnLiga(tres, tres[0]!, 3));
  assert.ok(cabeEnLiga(E, E[1]!, 3));
  assert.ok(cabeEnLiga(tres, E[4]!, 3));
});
