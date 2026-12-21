import assert from "node:assert/strict";
import { test } from "node:test";
import { ordenarFantasy, ordenarPorCierre, proximoCierre } from "./orden-cierre.ts";

const AHORA = Date.parse("2026-12-04T00:54:00Z");
const en = (horas: number) => new Date(AHORA + horas * 3_600_000).toISOString();
type L = { nombre: string; orden: number; cierra_en: string | null; aparte_cierra_en?: string | null };
const cierres = (l: L) => [l.cierra_en, l.aparte_cierra_en];
const nombres = (ls: L[]) => ordenarPorCierre(ls, AHORA, cierres).map((l) => l.nombre);

test("primero la que cierra antes; sin cierre, al final en el orden del catálogo", () => {
  const ligas: L[] = [
    { nombre: "NFL", orden: 1, cierra_en: en(65) }, { nombre: "Liga MX", orden: 2, cierra_en: null },
    { nombre: "LaLiga", orden: 3, cierra_en: en(19.1) }, { nombre: "Premier", orden: 4, cierra_en: en(35.5) },
    { nombre: "Serie A", orden: 5, cierra_en: en(18.8) }, { nombre: "Champions", orden: 6, cierra_en: en(96) },
  ];
  assert.deepEqual(nombres(ligas), ["Serie A", "LaLiga", "Premier", "NFL", "Champions", "Liga MX"]);
});

test("un cierre que ya pasó no cuenta", () => {
  assert.deepEqual(nombres([{ nombre: "A", orden: 1, cierra_en: en(-1) }, { nombre: "B", orden: 2, cierra_en: en(5) }]), ["B", "A"]);
  assert.equal(proximoCierre([en(-1), null, "basura"], AHORA), null);
});

test("un aplazado que cierra antes que la jornada adelanta a su liga", () => {
  assert.deepEqual(nombres([{ nombre: "A", orden: 1, cierra_en: en(10) }, { nombre: "B", orden: 2, cierra_en: en(40), aparte_cierra_en: en(2) }]), ["B", "A"]);
});

test("dos que cierran a la vez, y dos sin cierre, quedan en el orden del catálogo", () => {
  assert.deepEqual(nombres([{ nombre: "B", orden: 2, cierra_en: en(3) }, { nombre: "A", orden: 1, cierra_en: en(3) }]), ["A", "B"]);
  assert.deepEqual(nombres([{ nombre: "D", orden: 4, cierra_en: null }, { nombre: "C", orden: 3, cierra_en: null }]), ["C", "D"]);
});

test("no cambia la lista que recibe", () => {
  const ligas: L[] = [{ nombre: "A", orden: 1, cierra_en: null }, { nombre: "B", orden: 2, cierra_en: en(1) }];
  ordenarPorCierre(ligas, AHORA, cierres);
  assert.equal(ligas[0]!.nombre, "A");
});

test("Fantasy: primero las que juegan, luego la que empieza antes, al final sin partido", () => {
  const A = Date.parse("2026-12-21T20:00:00Z");
  const ls = [
    { clave: "nfl", orden: 1, vivo: false, prox: null },
    { clave: "liga-mx", orden: 2, vivo: false, prox: "2027-01-09T03:00:00Z" },
    { clave: "laliga", orden: 3, vivo: true, prox: "2026-12-21T21:00:00Z" },
    { clave: "premier", orden: 4, vivo: false, prox: "2026-12-22T20:00:00Z" },
    { clave: "serie-a", orden: 5, vivo: true, prox: null },
    { clave: "champions", orden: 6, vivo: false, prox: "2026-12-21T19:00:00Z" }, // ya pasó: cuenta como sin partido
  ];
  const r = ordenarFantasy(ls, A, (l) => l.vivo, (l) => l.prox).map((l) => l.clave);
  assert.deepEqual(r, ["laliga", "serie-a", "premier", "liga-mx", "nfl", "champions"]);
});
