import assert from "node:assert/strict";
import { test } from "node:test";
import { DESCRIPCION_MAX, PAGINAS_JUEGO, TITULO_MAX, descripcionDeJuego, otrasDelJuego, paginaDeRuta, pestanasDe, tituloDeJuego } from "./juegos-publicos.ts";

const j = (nombre: string, tipo = "regular") => ({ numero: 1, nombre, tipo });

test("dieciséis páginas: seis de quiniela, cinco de Último en pie y cinco de Fantasy, sin repetir", () => {
  assert.equal(PAGINAS_JUEGO.length, 16);
  assert.equal(new Set(PAGINAS_JUEGO.map((p) => p.ruta)).size, 16);
  assert.equal(otrasDelJuego("ultimo-en-pie").length, 5);
  assert.equal(otrasDelJuego("fantasy").length, 5);
});

test("las direcciones siguen el molde de la quiniela", () => {
  assert.equal(paginaDeRuta("ultimo-en-pie-premier-league")?.liga.clave, "premier");
  assert.equal(paginaDeRuta("fantasy-liga-mx")?.liga.clave, "liga-mx");
  assert.equal(paginaDeRuta("fantasy-champions-league")?.juego, "fantasy");
  assert.equal(paginaDeRuta("quiniela-nfl")?.juego, "quiniela");
  assert.equal(paginaDeRuta("ultimo-en-pie-champions-league"), null);
  assert.equal(paginaDeRuta("fantasy-nfl"), null);
});

test("las pestañas: solo los juegos de la liga, siempre en el mismo orden", () => {
  assert.deepEqual(pestanasDe("premier").map((p) => p.juego), ["quiniela", "ultimo-en-pie", "fantasy"]);
  assert.deepEqual(pestanasDe("champions").map((p) => p.juego), ["quiniela", "fantasy"]);
  assert.deepEqual(pestanasDe("nfl").map((p) => p.juego), ["quiniela", "ultimo-en-pie"]);
});

test("el título cabe en 60, nombra la jornada si cabe, y el Fantasy no usa el nombre del juego oficial", () => {
  for (const p of PAGINAS_JUEGO.filter((x) => x.juego !== "quiniela"))
    for (const r of [null, j("Jornada 16"), j("Semana 15"), j("Round of 16", "eliminatoria")]) assert.ok(tituloDeJuego(p, r).length <= TITULO_MAX, tituloDeJuego(p, r));
  assert.equal(tituloDeJuego(paginaDeRuta("ultimo-en-pie-nfl")!, j("Semana 15")), "Último en pie NFL Semana 15 gratis · Jaffett23");
  assert.equal(tituloDeJuego(paginaDeRuta("fantasy-premier-league")!, j("Jornada 16")), "Fantasy de la Premier League Jornada 16 gratis · Jaffett23");
  assert.ok(!PAGINAS_JUEGO.some((p) => p.juego === "fantasy" && tituloDeJuego(p, null).includes("Fantasy Premier League")));
});

test("la descripción cabe en 160 y dice «survivor» en Último en pie", () => {
  for (const p of PAGINAS_JUEGO.filter((x) => x.juego !== "quiniela")) {
    const d = descripcionDeJuego(p);
    assert.ok(d.length <= DESCRIPCION_MAX, d);
    assert.ok(d.includes("Sin costo, sin apuestas y sin premios."));
    if (p.juego === "ultimo-en-pie") assert.ok(d.includes("survivor"));
  }
});
