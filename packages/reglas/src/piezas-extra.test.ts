import assert from "node:assert/strict";
import { test } from "node:test";
import { capasDeAccesorios, tieneDibujo, unaPorRanura } from "./accesorios.ts";
import { adn, silueta } from "./blobatar.ts";
import { blobatarSvg, semillaDeUsuario } from "./blobatar-svg.ts";
import { anclar, claveDesde, coloresDe, mapaValido, recolorear, resanear, sanearSvg, type PiezaExtra } from "./piezas-extra.ts";

const ok = (t: string, p = "pz-x-") => { const r = sanearSvg(t, p); assert.ok(r.ok, JSON.stringify(r)); return (r as { svg: string }).svg; };

test("deja pasar formas y degradados", () => {
  const s = ok(`<svg viewBox="0 0 120 120"><defs><linearGradient id="a"><stop offset="0" stop-color="#fff"/></linearGradient></defs><path d="M1 2L3 4z" fill="url(#a)" stroke="#1B1030" stroke-width="2"/><circle cx="60" cy="20" r="5" fill="#EF3093"/></svg>`);
  assert.match(s, /<path d="M1 2L3 4z" fill="url\(#pz-x-a\)" stroke="#1B1030" stroke-width="2"\/>/);
  assert.match(s, /<linearGradient id="pz-x-a">/);
  assert.match(s, /<circle cx="60" cy="20" r="5" fill="#EF3093"\/>/);
});

test("tira scripts, eventos, enlaces, imágenes, estilos y textos", () => {
  const malo = `<?xml version="1.0"?><!DOCTYPE svg><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" onload="alert(1)">
    <script>alert(1)</script><style>*{fill:red}</style><image href="https://x.test/a.png"/><a href="javascript:alert(1)"><path d="M0 0h9"/></a>
    <foreignObject><div>hola</div></foreignObject><text>hola</text><use href="#b"/>
    <path d="M0 0h10" onclick="alert(1)" fill="url(https://x.test/#a)" style="stroke:#000;behavior:url(x)" xlink:href="#q"/>
    <rect width="javascript:1" height="10" transform="rotate(4) url(x)"/></svg>`;
  const s = ok(malo);
  for (const nada of ["script", "alert", "style", "image", "href", "foreignObject", "text", "use", "onclick", "onload", "https", "javascript", "behavior", "<a"]) assert.ok(!s.includes(nada), `${nada} en ${s}`);
  assert.match(s, /<path d="M0 0h10" stroke="#000"\/>/);
  assert.match(s, /<rect height="10"\/>/);
});

test("lleva otro lienzo al de 120×120 y es idempotente", () => {
  const s = ok(`<svg width="240" height="240"><rect x="0" y="0" width="240" height="240" fill="#000"/></svg>`);
  assert.match(s, /^<g transform="translate\(0 0\) scale\(0.5\)">/);
  assert.equal(resanear(s, "pz-x-"), s);
  const t = ok(`<svg viewBox="0 0 120 120"><g id="c"><path d="M0 0h1" fill="url(#c)"/></g></svg>`);
  assert.equal(resanear(t, "pz-x-"), t);
});

test("rechaza lo vacío, lo que no es SVG y lo enorme", () => {
  assert.deepEqual(sanearSvg("<html><body>hola</body></html>"), { ok: false, error: "no_es_svg" });
  assert.deepEqual(sanearSvg(`<svg viewBox="0 0 120 120"><script>x</script></svg>`), { ok: false, error: "vacio" });
  assert.deepEqual(sanearSvg("<svg>" + "x".repeat(70000) + "</svg>"), { ok: false, error: "muy_grande" });
  const muchos = `<svg viewBox="0 0 120 120">${'<circle cx="1" cy="1" r="1"/>'.repeat(301)}</svg>`;
  assert.deepEqual(sanearSvg(muchos), { ok: false, error: "demasiadas_formas" });
});

test("cierra lo que el archivo dejó abierto y no anida mal", () => {
  const s = ok(`<svg viewBox="0 0 120 120"><g><path d="M0 0h1"></g><g><circle r="1"/>`);
  assert.equal(s, `<g><path d="M0 0h1"></path></g><g><circle r="1"/></g>`);
});

test("recolor: colores del dibujo, mapa válido y reemplazo", () => {
  assert.deepEqual(coloresDe(`<a fill="#ef3093"/><b fill="#EF3093" stroke="#1b1030"/>`), ["#EF3093", "#1B1030"]);
  assert.ok(mapaValido({ "#EF3093": "#9BE15D" }));
  assert.ok(!mapaValido({}));
  assert.ok(!mapaValido({ "#EF3093": "red" }));
  assert.ok(!mapaValido(Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`#00000${i}`, "#FFFFFF"]))));
  assert.equal(recolorear(`fill="#ef3093" stroke="#C81F78"`, { "#EF3093": "#9be15d" }), `fill="#9BE15D" stroke="#C81F78"`);
});

test("el ancla sigue a la cabeza y a las manos", () => {
  assert.equal(anclar("<p/>", "fijo", { t: 20, i: 20, d: 100 }), "<p/>");
  assert.equal(anclar("<p/>", "cabeza", { t: 25, i: 26, d: 94 }), `<g transform="translate(0 -4)"><p/></g>`);
  assert.equal(anclar("<p/>", "mano_der", { t: 29, i: 26, d: 97.5 }), `<g transform="translate(3.5 0)"><p/></g>`);
  assert.equal(anclar("<p/>", "mano_izq", { t: 29, i: 24, d: 94 }), `<g transform="translate(-2 0)"><p/></g>`);
});

test("las piezas del panel se dibujan como las del código", () => {
  const f = silueta(adn(23));
  const extras: Record<string, PiezaExtra> = {
    gorra_lima: { clave: "gorra_lima", ranura: "cabeza", base: "gorra", colores: { "#EF3093": "#9BE15D" } },
    estrellita: { clave: "estrellita", ranura: "mano", dibujo: { svg: `<circle cx="100" cy="80" r="6" fill="#FFC53D"/>`, capa: "del", ancla: "mano_der" } },
    fondo_raro: { clave: "fondo_raro", ranura: "fondo", dibujo: { svg: `<script>x</script>`, capa: "fon", ancla: "fijo" } },
  };
  assert.deepEqual(unaPorRanura(["gorra", "gorra_lima", "estrellita"], extras).sort(), ["estrellita", "gorra_lima"]);
  const c = capasDeAccesorios(f, ["gorra_lima", "estrellita"], false, extras);
  assert.ok(c.delante.includes("#9BE15D") && !c.delante.includes("#EF3093"));
  assert.ok(c.delante.includes(`r="6" fill="#FFC53D"`));
  assert.ok(tieneDibujo("gorra_lima", extras) && tieneDibujo("estrellita", extras));
  assert.ok(!tieneDibujo("fondo_raro", extras), "un dibujo que no pasa el saneador no se pinta");
  assert.deepEqual(capasDeAccesorios(f, ["fondo_raro"], false, extras), { detras: "", delante: "" });
  // Una pieza del código no se puede «recolorear» con su propia clave desde la base.
  assert.ok(capasDeAccesorios(f, ["gorra"], false, { gorra: { clave: "gorra", ranura: "cabeza", base: "gorra", colores: { "#EF3093": "#000000" } } }).delante.includes("#EF3093"));
});

test("el Blobatar como texto: mismo ADN, ids propios y la semilla del usuario", () => {
  assert.equal(semillaDeUsuario("braulio"), semillaDeUsuario("braulio"));
  const a = blobatarSvg(7, ["marco", "gorra"], { id: "uno" }), b = blobatarSvg(7, ["marco"], { chico: true, id: "dos" });
  assert.match(a, /^<svg viewBox="0 0 120 120"/);
  assert.match(b, /^<svg viewBox="10 2 100 100"/);
  assert.ok(a.includes(`url(#aro-uno)`) && a.includes(`id="aro-uno"`) && a.includes(`url(#g-uno)`));
  assert.ok(!a.includes(`url(#aro)`));
  assert.ok(blobatarSvg(1, [], { titulo: "a<b" }).includes("<title>ab</title>"));
});

test("la clave de una pieza nueva sale de su nombre", () => {
  assert.equal(claveDesde("Gorra lima ñoña #2"), "gorra_lima_nona_2");
});

test("la capa «referencia» de la plantilla nunca entra en la pieza", async () => {
  const { plantillaSvg } = await import("./blobatar-svg.ts");
  const p = plantillaSvg();
  assert.deepEqual(sanearSvg(p), { ok: false, error: "vacio" });
  const conPieza = p.replace('<g id="pieza"></g>', '<g id="pieza"><circle cx="60" cy="20" r="8" fill="#FFCC00"/></g>');
  const r = sanearSvg(conPieza);
  assert.ok(r.ok);
  assert.ok(r.ok && !r.svg.includes("stroke-dasharray") && r.svg.includes("#FFCC00"));
  const sola = sanearSvg('<svg viewBox="0 0 120 120"><rect id="referencia" x="0" y="0" width="5" height="5"/><circle cx="1" cy="1" r="1"/></svg>');
  assert.ok(sola.ok && !sola.svg.includes("<rect"));
});

test("los colores recoloreables salen del dibujo de la pieza", async () => {
  const { coloresRecoloreables } = await import("./accesorios.ts");
  const c = coloresRecoloreables("gorra");
  assert.ok(c.length >= 1 && c.length <= 8 && c.every((x) => /^#[0-9A-F]{6}$/.test(x)));
  assert.deepEqual(coloresRecoloreables("no_existe"), []);
});
