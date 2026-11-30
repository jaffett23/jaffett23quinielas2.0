import assert from "node:assert/strict";
import { test } from "node:test";
import { imagenDe, leerFeed, limpiar } from "./noticias.ts";

const feed = { liga: "liga-mx", fuente: "Marca", url: "https://ejemplo.test/rss" };
const item = (dentro: string) => `<rss><channel><item>${dentro}</item></channel></rss>`;
const base = `<title><![CDATA[ Cruz Azul golea &amp; avanza ]]></title><link>https://ejemplo.test/nota.html</link><pubDate>Mon, 30 Nov 2026 01:38:26 +0100</pubDate>`;

test("limpiar quita CDATA, HTML y entidades", () => {
  assert.equal(limpiar("<![CDATA[ <p>El &quot;Tri&quot; gan&oacute;</p> ]]>"), 'El "Tri" ganó');
  assert.equal(limpiar("A&#241;o &#xF1;"), "Año ñ");
  assert.equal(limpiar(undefined), "");
});

test("una nota con imagen y crédito", () => {
  const [n] = leerFeed(item(`${base}<media:content type="image/jpeg" medium="image" url="https://cdn.test/a.jpeg"/><media:credit>Juan Pérez (AFP)</media:credit>`), feed);
  assert.equal(n!.titular, "Cruz Azul golea & avanza");
  assert.equal(n!.imagen, "https://cdn.test/a.jpeg");
  assert.equal(n!.credito, "Juan Pérez (AFP)");
  assert.equal(n!.publicada, "2026-11-30T00:38:26.000Z");
});

test("un video no es la imagen; la miniatura sí", () => {
  const x = `<media:content url="https://v.test/clip.mp4" type="video/mp4" medium="video"><media:thumbnail url="https://cdn.test/t.jpg"/></media:content>`;
  assert.equal(imagenDe(x), "https://cdn.test/t.jpg");
  assert.equal(imagenDe(`<media:content url="https://v.test/clip.mp4" type="video/mp4" medium="video"/>`), null);
  assert.equal(imagenDe(`<enclosure url="http://inseguro.test/a.jpg" type="image/jpeg"/>`), null);
});

test("sin imagen no hay crédito, y la nota entra igual", () => {
  const [n] = leerFeed(item(`${base}<media:credit>Alguien</media:credit>`), feed);
  assert.equal(n!.imagen, null);
  assert.equal(n!.credito, null);
});

test("lo de apuestas no entra", () => {
  assert.equal(leerFeed(item(base.replace("ejemplo.test/nota", "ejemplo.test/apuestas-deportivas/nota")), feed).length, 0);
  assert.equal(leerFeed(item(base.replace("Cruz Azul golea", "Momios del América")), feed).length, 0);
  assert.equal(leerFeed(item(base.replace("Cruz Azul golea", "Resultados Progol 2361: premios")), feed).length, 0);
});

test("sin titular, sin https o sin fecha no entra", () => {
  assert.equal(leerFeed(item(`<link>https://ejemplo.test/a</link><pubDate>Mon, 30 Nov 2026 01:38:26 +0100</pubDate>`), feed).length, 0);
  assert.equal(leerFeed(item(base.replace("https://", "http://")), feed).length, 0);
  assert.equal(leerFeed(item(base.replace(/<pubDate>.*<\/pubDate>/, "<pubDate>ayer</pubDate>")), feed).length, 0);
});

test("una fecha adelantada se recorta a ahora", () => {
  const ahora = Date.parse("2026-11-29T00:00:00Z");
  assert.equal(leerFeed(item(base), feed, ahora)[0]!.publicada, "2026-11-29T00:00:00.000Z");
});
