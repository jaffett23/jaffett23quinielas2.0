/**
 * El gráfico de funciones de la ficha de Google Play (1024 × 500, PNG sin canal alfa).
 * Pedido por Braulio el 7 de diciembre de 2026 para poner la ficha al día con la v2:
 * Último en pie, las seis ligas (sin la Ligue 1 de la v1) y el 23 sin marco.
 *
 * Tres variantes: A · La jornada (clara), B · El 23 (magenta) y C · Tinta (oscura, la heredera
 * de «Dos números bastan»). Reutiliza las prendas y el 23 de scripts/tienda-apple.mjs: mismo
 * dibujo y colores de equipo inventados. Sin escudos ni logotipos de liga.
 *
 * Uso, desde la raíz:  node scripts/tienda-play.mjs [carpeta de salida]
 * Deja play-grafico-{a,b,c}.png (1024 × 500, lo que se sube) y play-grafico-{a,b,c}@2x.png.
 */
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const sharp = require("sharp");

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const salida = resolve(process.argv[2] ?? join(raiz, "marca/tienda-play"));
const fuente = (ruta) => readFileSync(join(raiz, "node_modules/@expo-google-fonts", ruta)).toString("base64");
const V23 = /VEINTITRES_TRAZO =\s*"([^"]+)"/.exec(readFileSync(join(raiz, "apps/movil/src/marca/veintitres.ts"), "utf8"))[1];

// Las prendas, tal cual las dibuja el script de Apple.
const fuenteApple = readFileSync(join(raiz, "scripts/tienda-apple.mjs"), "utf8");
const bloque = fuenteApple.slice(fuenteApple.indexOf("const JERSEY"), fuenteApple.indexOf("/** Reparte prendas"));
const { jersey, casco, prenda } = new Function(`${bloque}; return { jersey, casco, prenda };`)();

const veintitres = (tinta, ancho) => `<svg width="${ancho}" height="${(ancho * 691) / 1090}" viewBox="39 -677 1090 691"><path fill="${tinta}" d="${V23}"/></svg>`;
// Los mismos trazos que ui/Corazones.tsx y ui/Chispa.tsx.
const CORAZON = "M12 20.5S3.5 15.5 3.5 9.3A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 8.5 2.8c0 6.2-8.5 11.2-8.5 11.2z";
const corazon = (llena, t, vacio = "#C9C5D0") => `<svg width="${t}" height="${t}" viewBox="0 0 24 24"><path d="${CORAZON}" fill="${llena ? "#E5484D" : "none"}" stroke="${llena ? "#E5484D" : vacio}" stroke-width="1.8"/></svg>`;
const vidas = (n, t, vacio) => Array.from({ length: 5 }, (_, i) => corazon(i < n, t, vacio)).join("");
const chispa = (t, tono = "#EF3093") => `<svg width="${t}" height="${t}" viewBox="0 0 20 20"><path d="M10 0c.9 5.4 4.6 9.1 10 10-5.4.9-9.1 4.6-10 10-.9-5.4-4.6-9.1-10-10C5.4 9.1 9.1 5.4 10 0z" fill="${tono}"/></svg>`;

const LIGAS = "NFL · Liga MX · LaLiga · Premier · Serie A · Champions";
const W = 1024, H = 500;

const CSS = `
@font-face{font-family:B;src:url(data:font/ttf;base64,${fuente("bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf")})}
@font-face{font-family:D;font-weight:600;src:url(data:font/ttf;base64,${fuente("dm-sans/600SemiBold/DMSans_600SemiBold.ttf")})}
@font-face{font-family:D;font-weight:700;src:url(data:font/ttf;base64,${fuente("dm-sans/700Bold/DMSans_700Bold.ttf")})}
*{box-sizing:border-box;margin:0}
body{margin:0}
.l{position:relative;overflow:hidden;width:${W}px;height:${H}px;font-family:D,sans-serif;color:#0C0B12}
.capa{position:absolute;inset:0}
h1{font-family:B,sans-serif;font-weight:800;letter-spacing:-.035em;line-height:.92}
.caja{font-family:B,sans-serif;font-weight:800;display:grid;place-items:center;background:#fff;border:2px solid rgba(20,10,40,.1);box-shadow:0 10px 24px rgba(20,10,40,.12)}
.lima{font-weight:700;background:#D8FF5E;color:#33420A;border-radius:999px}
.vidrio{background:rgba(255,255,255,.78);border:1.5px solid rgba(255,255,255,.96);box-shadow:0 24px 60px rgba(60,20,90,.16)}
.fila{display:flex;align-items:center}
.mayus{text-transform:uppercase;letter-spacing:.14em;font-weight:700}
`;

const suelta = (html, x, y, giro, op = 1) => `<span style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${giro}deg);opacity:${op}">${html}</span>`;

/** Una tarjeta de partido: dos prendas y el marcador, con sus puntos. */
function tarjetaMarcador(e = 1) {
  const n = (v) => `<span class="caja" style="width:${50 * e}px;height:${58 * e}px;border-radius:${14 * e}px;font-size:${38 * e}px">${v}</span>`;
  return `<div class="vidrio fila" style="gap:${11 * e}px;padding:${13 * e}px ${18 * e}px;border-radius:${26 * e}px">
    ${jersey("#1F86EA", "#FFFFFF", "rayas", 54 * e)}${n(2)}<span style="font-family:B;font-size:${28 * e}px;color:#8E8B99">–</span>${n(1)}${jersey("#EF3093", "#FFFFFF", "banda", 54 * e)}
    <span class="lima" style="font-size:${16 * e}px;padding:${5 * e}px ${11 * e}px">+3</span></div>`;
}

/** Una tarjeta de Último en pie: tu equipo de la jornada y las vidas que te quedan. */
function tarjetaUep(e = 1) {
  return `<div class="vidrio fila" style="gap:${14 * e}px;padding:${13 * e}px ${20 * e}px ${13 * e}px ${16 * e}px;border-radius:${26 * e}px">
    ${jersey("#17A673", "#FFFFFF", "aros", 54 * e)}
    <div style="display:flex;flex-direction:column;gap:${5 * e}px">
      <span style="font-family:B;font-size:${21 * e}px;letter-spacing:-.02em">Último en pie</span>
      <span class="fila" style="gap:${2 * e}px">${vidas(3, 22 * e)}</span>
    </div>
    <span style="font-weight:700;font-size:${14 * e}px;color:#0E6B39;background:#DDF3E6;border-radius:999px;padding:${5 * e}px ${11 * e}px">Sigues</span></div>`;
}

/** A · La jornada: claro, con las luces de la app; las dos mecánicas en dos tarjetas. */
function a() {
  return `<div class="l" style="background:#fff">
    <div class="capa" style="background:radial-gradient(55% 90% at 6% 0%,rgba(239,48,147,.30),transparent 62%),radial-gradient(50% 90% at 96% 100%,rgba(92,176,255,.42),transparent 64%)"></div>
    ${suelta(casco("#0C0B12", "#D8FF5E", 58), 900, 30, 10, 0.9)}${suelta(jersey("#F2B01E", "#0C0B12", "chevron", 54), 610, 392, -12, 0.85)}
    ${suelta(jersey("#5B3FD6", "#5CB0FF", "mitades", 44), 560, 52, 8, 0.55)}
    <div class="capa" style="left:84px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:18px;width:470px">
      <span class="fila" style="gap:12px">${veintitres("#EF3093", 64)}</span>
      <h1 style="font-size:56px">Predice.<br>Sobrevive.<br><span style="color:#EF3093">Gánale a Pronos.</span></h1>
      <span class="mayus" style="font-size:12.5px;color:#5F5C6B">${LIGAS}</span>
    </div>
    <div class="capa" style="left:auto;right:78px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-end;gap:16px">
      <div style="transform:rotate(-3deg) translateX(-26px)">${tarjetaMarcador(1.08)}</div>
      <div style="transform:rotate(2.5deg)">${tarjetaUep(1.08)}</div>
    </div></div>`;
}

/** B · El 23: magenta entero, la marca en grande y las cinco vidas debajo. */
function b() {
  const anillos = [1, 2, 3].map((i) => `<div style="position:absolute;left:50%;top:50%;width:${260 + i * 190}px;height:${260 + i * 190}px;transform:translate(-50%,-50%);border-radius:50%;border:2px solid rgba(255,255,255,${0.24 - i * 0.05})"></div>`).join("");
  const lado = [[58, 52, -14, 0], [150, 300, 10, 4], [40, 380, 8, 2], [180, 120, -6, 7], [890, 40, 12, 1], [930, 250, -10, 5], [820, 360, 9, 3], [800, 150, -8, 6]]
    .map(([x, y, g, i]) => suelta(prenda(i, 62), x, y, g, 0.3)).join("");
  return `<div class="l" style="background:#EF3093;color:#fff">
    <div class="capa" style="background:radial-gradient(45% 75% at 50% 46%,rgba(255,255,255,.26),transparent 70%),radial-gradient(40% 80% at 0% 100%,rgba(92,30,214,.5),transparent 70%),radial-gradient(40% 80% at 100% 0%,rgba(255,140,90,.45),transparent 70%)"></div>
    ${anillos}<div class="capa" style="filter:saturate(0) brightness(3)">${lado}</div>
    <div class="capa" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center">
      ${veintitres("#fff", 236)}
      <h1 style="font-size:40px;letter-spacing:-.02em;line-height:1">Quinielas y Último en pie</h1>
      <span class="fila" style="gap:4px;margin-top:2px">${Array.from({ length: 5 }, () => `<svg width="26" height="26" viewBox="0 0 24 24"><path d="${CORAZON}" fill="#fff"/></svg>`).join("")}</span>
    </div></div>`;
}

/** C · Tinta: oscura, tipografía grande a la izquierda (la heredera de «Dos números bastan»). */
function c() {
  const columna = [[0, 2], [1, 9], [2, 3], [3, 10], [4, 7], [5, 6]];
  return `<div class="l" style="background:#0C0B12;color:#fff">
    <div class="capa" style="background:radial-gradient(40% 80% at 18% 110%,rgba(239,48,147,.5),transparent 70%),radial-gradient(35% 70% at 100% 0%,rgba(31,134,234,.42),transparent 70%),radial-gradient(30% 60% at 80% 100%,rgba(216,255,94,.14),transparent 70%)"></div>
    <div class="capa" style="left:84px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:20px;width:560px">
      <h1 style="font-size:70px">Dos números.<br><span style="color:#EF3093">Cinco vidas.</span></h1>
      <span class="mayus" style="font-size:12.5px;color:rgba(255,255,255,.78)">${LIGAS}</span>
      <span class="mayus fila" style="font-size:11.5px;color:#D8FF5E;gap:8px">${chispa(12, "#D8FF5E")} Sin costo · sin apuestas · sin premios</span>
    </div>
    <div class="capa" style="left:auto;right:92px;top:0;bottom:0;width:300px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:22px">
      <span style="display:grid;place-items:center;width:92px;height:92px;border-radius:50%;background:#EF3093;box-shadow:0 16px 40px rgba(239,48,147,.5)">${veintitres("#fff", 64)}</span>
      <div style="display:grid;grid-template-columns:repeat(3,64px);gap:14px 22px">${columna.map(([i, k]) => `<span style="opacity:${i === 2 ? 1 : 0.92}">${prenda(k, 64)}</span>`).join("")}</div>
      <span class="fila" style="gap:4px">${vidas(4, 26, "rgba(255,255,255,.35)")}</span>
    </div></div>`;
}

const VARIANTES = { a, b, c };
mkdirSync(salida, { recursive: true });
const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
for (const [clave, dibujo] of Object.entries(VARIANTES)) {
  await pagina.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${dibujo()}</body></html>`);
  await pagina.evaluate(() => document.fonts.ready);
  const doble = await pagina.locator(".l").screenshot();
  await sharp(doble).flatten({ background: "#ffffff" }).removeAlpha().png().toFile(join(salida, `play-grafico-${clave}@2x.png`));
  // Lo que se sube: 1024 × 500 exactos, sin alfa, reducido desde el doble para que el trazo salga fino.
  await sharp(doble).resize(W, H, { kernel: "lanczos3" }).flatten({ background: "#ffffff" }).removeAlpha().png().toFile(join(salida, `play-grafico-${clave}.png`));
  console.log(`play-grafico-${clave}.png`);
}
await navegador.close();
