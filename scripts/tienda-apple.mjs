/**
 * Los recursos creativos de la App Store (iOS 27): el encabezado de la página del producto y la
 * imagen de los resultados de la búsqueda, en tres variantes. Medidas de Apple, leídas el 4 de
 * diciembre de 2026 en «Creative assets specifications»:
 *   · Encabezado: 21:9, 3840 × 1646, PNG. Zona segura 1646 × 661 en (1097, 493).
 *   · Búsqueda:   3:2, hasta 3840 × 2560, JPEG o PNG. Zona segura 2168 × 1030 en (836, 765).
 *   · Sin canal alfa. Sin precios, direcciones web ni otras plataformas. Aptas para 4+.
 * Todo lo que importa cae dentro de la zona segura; fuera solo hay ambiente. Sin logotipos de
 * liga ni escudos: camisetas y cascos con colores inventados.
 *
 *   node scripts/tienda-apple.mjs            escribe marca/tienda-apple/*.png
 *   node scripts/tienda-apple.mjs --guias=<carpeta>   las escribe ahí, con su *-guia.png (zona segura pintada)
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const sharp = require("sharp");

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dirGuias = process.argv.find((x) => x.startsWith("--guias="))?.slice(8);
const salida = dirGuias ? resolve(dirGuias) : join(raiz, "marca/tienda-apple");
const guias = Boolean(dirGuias);
const fuente = (ruta) => readFileSync(join(raiz, "node_modules/@expo-google-fonts", ruta)).toString("base64");

const V23 = /VEINTITRES_TRAZO =\s*"([^"]+)"/.exec(readFileSync(join(raiz, "apps/movil/src/marca/veintitres.ts"), "utf8"))[1];
const veintitres = (color, ancho) => `<svg width="${ancho}" height="${(ancho * 691) / 1090}" viewBox="39 -677 1090 691"><path fill="${color}" d="${V23}"/></svg>`;

const JERSEY = "M11 4L3.5 8l2.7 6.3 3.3-1.3V28h13V13l3.3 1.3L28.5 8 21 4c-.9 2.1-2.7 3.1-5 3.1S11.9 6.1 11 4z";
const MANGAS = "M3.5 8l2.7 6.3 3.3-1.3V8.2L11 4zM28.5 8l-2.7 6.3-3.3-1.3V8.2L21 4z";
const PATRON = {
  liso: (c) => `<path d="${MANGAS}" fill="${c}"/>`,
  rayas: (c) => `<path d="M9.5 0v32M16 0v32M22.5 0v32" stroke="${c}" stroke-width="3.4"/>`,
  aros: (c) => `<path d="M0 12h32M0 18.5h32M0 25h32" stroke="${c}" stroke-width="3.2"/>`,
  banda: (c) => `<path d="M3 30L29 4" stroke="${c}" stroke-width="6.5"/>`,
  mitades: (c) => `<rect x="16" width="16" height="32" fill="${c}"/>`,
  chevron: (c) => `<path d="M3 7.5l13 12 13-12" stroke="${c}" stroke-width="5" fill="none"/>`,
};
let serie = 0;
function jersey(c1, c2, patron, t) {
  const id = `j${serie++}`;
  return `<svg width="${t}" height="${t}" viewBox="0 0 32 32"><defs><clipPath id="${id}"><path d="${JERSEY}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="32" height="32" fill="${c1}"/>${PATRON[patron](c2)}</g><path d="${JERSEY}" fill="none" stroke="rgba(10,0,20,.22)" stroke-width=".7"/></svg>`;
}
function casco(c1, c2, t) {
  return `<svg width="${t}" height="${t}" viewBox="0 0 32 32"><path d="M4.2 19.6L3.4 15.2C3.1 12.2 4.6 9 7.8 7.1 10 5.8 12.6 5.4 15.2 5.6c4 .3 6.9 2.4 8.4 5.8.3.6-.1 1.3-.8 1.4l-3.4.5c-.7.1-1.2.7-1.2 1.4L18 17.5c0 .7.5 1.3 1.2 1.5l3.2.8c.7.2 1.1.8.9 1.5l-.9 3.1c-.4 1.2-1.5 1.9-2.8 1.9h-5c-1.4 0-2.6-.7-3.3-1.9L9.8 21.9c-.4-.7-1.1-1.1-1.9-1.1l-2.5-.1c-.7 0-1.1-.5-1.2-1.1z" fill="${c1}"/><path d="M4.2 19.6L3.4 15.2C3.1 12.2 4.6 9 7.8 7.1 10 5.8 12.6 5.4 15.2 5.6c4 .3 6.9 2.4 8.4 5.8.3.6-.1 1.3-.8 1.4l-1.8.3c-1.2-3.2-3.4-4.8-6.1-5-3.7-.2-7.1 1.5-8.5 4.9-.6 1.5-.6 3-.3 4.7l.6 3h-1.3c-.7 0-1.1-.5-1.2-1.1z" fill="${c2}"/><circle cx="14.2" cy="20.2" r="1.35" fill="${c2}"/><path d="M18.8 15.3h8c.9 0 1.4.7 1.2 1.6l-1.2 6.4c-.2.7-.8 1.2-1.6 1.2h-4.6M21.4 19.9h6" fill="none" stroke="#6B6B76" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/** El ambiente: prendas sueltas a los lados, fuera de la zona segura. Colores inventados. */
const PRENDAS = [
  ["j", "#1F86EA", "#FFFFFF", "rayas"], ["c", "#0C0B12", "#D8FF5E"], ["j", "#EF3093", "#FFFFFF", "banda"], ["j", "#17A673", "#FFFFFF", "aros"],
  ["c", "#EF3093", "#FFFFFF"], ["j", "#F2B01E", "#0C0B12", "chevron"], ["j", "#5B3FD6", "#5CB0FF", "mitades"], ["c", "#1F86EA", "#FFFFFF"],
  ["j", "#E5484D", "#FFFFFF", "liso"], ["j", "#0C0B12", "#EF3093", "rayas"], ["c", "#17A673", "#D8FF5E"], ["j", "#FFFFFF", "#1F86EA", "aros"],
];
const prenda = (i, t) => { const [k, a, b, p] = PRENDAS[i % PRENDAS.length]; return k === "c" ? casco(a, b, t) : jersey(a, b, p, t); };
/** Reparte prendas en dos abanicos, uno por lado, dejando libre el centro. */
function ambiente(w, h, { opacidad = 1, libre = 0.5, filas = 3, t = 150 } = {}) {
  const piezas = [];
  const margen = (w * (1 - libre)) / 2;
  const porFila = Math.max(1, Math.floor(margen / (t * 1.55)));
  let n = 0;
  for (let f = 0; f < filas; f++) for (let c = 0; c < porFila; c++) for (const lado of [0, 1]) {
    const paso = margen / porFila;
    // Ninguna prenda se corta en la orilla ni se mete a la zona segura.
    const crudo = (lado ? w - margen : 0) + c * paso + (f % 2 ? paso * 0.42 : paso * 0.08);
    const x = lado ? Math.min(Math.max(crudo, w - margen + t * 0.12), w - t * 1.08) : Math.max(Math.min(crudo, margen - t * 1.12), t * 0.08);
    const y = (h / filas) * f + (h / filas - t) / 2 + ((c + f) % 2 ? 26 : -22);
    const giro = ((n * 37) % 28) - 14;
    const cerca = porFila === 1 ? 1 : lado ? c / (porFila - 1) : 1 - c / (porFila - 1); // 1 = pegado al borde
    piezas.push(`<span style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${giro}deg);opacity:${(0.35 + 0.65 * cerca) * opacidad}">${prenda(n++, t)}</span>`);
  }
  return piezas.join("");
}

const CSS = `
@font-face{font-family:B;src:url(data:font/ttf;base64,${fuente("bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf")})}
@font-face{font-family:D;font-weight:600;src:url(data:font/ttf;base64,${fuente("dm-sans/600SemiBold/DMSans_600SemiBold.ttf")})}
@font-face{font-family:D;font-weight:700;src:url(data:font/ttf;base64,${fuente("dm-sans/700Bold/DMSans_700Bold.ttf")})}
*{box-sizing:border-box;margin:0}
body{margin:0}
.l{position:relative;overflow:hidden;font-family:D,sans-serif;color:#0C0B12}
.seg{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.guia .seg{outline:3px dashed #00C2FF;background:rgba(0,194,255,.08)}
h1{font-family:B,sans-serif;font-weight:800;letter-spacing:-.035em;line-height:.95}
.sello{border-radius:50%;background:#EF3093;display:grid;place-items:center;box-shadow:0 18px 40px rgba(239,48,147,.45)}
.caja{font-family:B,sans-serif;font-weight:800;display:grid;place-items:center;background:#fff;border:2px solid rgba(20,10,40,.1);box-shadow:0 14px 34px rgba(20,10,40,.12)}
.lima{font-family:D;font-weight:700;background:#D8FF5E;color:#33420A;border-radius:999px}
.vidrio{background:rgba(255,255,255,.72);border:2px solid rgba(255,255,255,.95);box-shadow:0 30px 80px rgba(60,20,90,.16)}
`;

/** A · El marcador: blanco con las luces de la app y un partido llenado. */
function a({ w, h, s, e }) {
  // e: escala de lo de dentro respecto al encabezado.
  const marcador = (n) => `<span class="caja" style="width:${96 * e}px;height:${112 * e}px;border-radius:${26 * e}px;font-size:${76 * e}px">${n}</span>`;
  return `<div class="l" style="width:${w}px;height:${h}px;background:#fff">
    <div style="position:absolute;inset:0;background:radial-gradient(60% 90% at 12% 0%,rgba(239,48,147,.34),transparent 62%),radial-gradient(55% 90% at 92% 100%,rgba(92,176,255,.42),transparent 64%)"></div>
    ${ambiente(w, h, { libre: s.w / w + 0.08, t: 132 * e, filas: h > 900 ? 5 : 3 })}
    <div class="seg" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;gap:${26 * e}px">
      <div class="vidrio" style="display:flex;align-items:center;gap:${22 * e}px;padding:${22 * e}px ${34 * e}px;border-radius:${44 * e}px">
        ${jersey("#1F86EA", "#FFFFFF", "rayas", 104 * e)}${marcador(2)}<span style="font-family:B;font-size:${54 * e}px;color:#8E8B99">–</span>${marcador(1)}${jersey("#EF3093", "#FFFFFF", "banda", 104 * e)}
        <span class="lima" style="font-size:${30 * e}px;padding:${8 * e}px ${18 * e}px;margin-left:${6 * e}px">+3</span>
      </div>
      <h1 style="font-size:${78 * e}px">Atínale al <span style="color:#EF3093">marcador</span></h1>
    </div></div>`;
}

/** B · El 23: magenta entero, la marca en grande. */
function b({ w, h, s, e }) {
  return `<div class="l" style="width:${w}px;height:${h}px;background:#EF3093;color:#fff">
    <div style="position:absolute;inset:0;background:radial-gradient(50% 80% at 50% 45%,rgba(255,255,255,.26),transparent 70%),radial-gradient(40% 70% at 0% 100%,rgba(92,30,214,.5),transparent 70%),radial-gradient(40% 70% at 100% 0%,rgba(255,140,90,.45),transparent 70%)"></div>
    ${[1, 2, 3].map((i) => `<div style="position:absolute;left:50%;top:50%;width:${s.h * (1.5 + i * 1.1)}px;height:${s.h * (1.5 + i * 1.1)}px;transform:translate(-50%,-50%);border-radius:50%;border:${3 * e}px solid rgba(255,255,255,${0.22 - i * 0.05})"></div>`).join("")}
    <div style="filter:saturate(.0) brightness(3)">${ambiente(w, h, { libre: s.w / w + 0.1, t: 128 * e, filas: h > 900 ? 5 : 3, opacidad: 0.28 })}</div>
    <div class="seg" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;gap:${20 * e}px">
      ${veintitres("#fff", 330 * e)}
      <h1 style="font-size:${58 * e}px;letter-spacing:-.02em">Quinielas con tus amigos</h1>
    </div></div>`;
}

/** C · Tinta: fondo oscuro, el sello y las tres palabras. */
function c({ w, h, s, e }) {
  return `<div class="l" style="width:${w}px;height:${h}px;background:#0C0B12;color:#fff">
    <div style="position:absolute;inset:0;background:radial-gradient(45% 80% at 50% 110%,rgba(239,48,147,.55),transparent 70%),radial-gradient(35% 60% at 8% 0%,rgba(31,134,234,.4),transparent 70%),radial-gradient(35% 60% at 94% 6%,rgba(216,255,94,.16),transparent 70%)"></div>
    ${ambiente(w, h, { libre: s.w / w + 0.08, t: 132 * e, filas: h > 900 ? 5 : 3, opacidad: 0.9 })}
    <div class="seg" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;gap:${24 * e}px">
      <span class="sello" style="width:${120 * e}px;height:${120 * e}px">${veintitres("#fff", 84 * e)}</span>
      <h1 style="font-size:${82 * e}px">Predice. Compite. <span style="color:#D8FF5E">Presume.</span></h1>
    </div></div>`;
}

// Se dibuja a la mitad y se captura al doble: 3840 × 1646 y 3840 × 2560.
const LIENZOS = {
  encabezado: { w: 1920, h: 823, s: { x: 548.5, y: 246.5, w: 823, h: 330.5 }, e: 1 },
  busqueda: { w: 1920, h: 1280, s: { x: 418, y: 382.5, w: 1084, h: 515 }, e: 1.42 },
};
const VARIANTES = { "a-marcador": a, "b-23": b, "c-tinta": c };

mkdirSync(salida, { recursive: true });
const navegador = await chromium.launch();
for (const [lienzo, medidas] of Object.entries(LIENZOS)) for (const [nombre, dibujar] of Object.entries(VARIANTES)) for (const conGuia of guias ? [false, true] : [false]) {
  serie = 0;
  const pagina = await navegador.newPage({ viewport: { width: medidas.w, height: medidas.h }, deviceScaleFactor: 2 });
  await pagina.setContent(`<style>${CSS}</style><body class="${conGuia ? "guia" : ""}">${dibujar(medidas)}`);
  await pagina.evaluate(() => document.fonts.ready);
  const png = await pagina.screenshot({ type: "png" });
  const archivo = join(salida, `${lienzo}-${nombre}${conGuia ? "-guia" : ""}.png`);
  // Apple no admite canal alfa: se aplana sobre blanco y se escribe RGB.
  const info = await sharp(png).flatten({ background: "#ffffff" }).removeAlpha().png({ compressionLevel: 9 }).toFile(archivo);
  console.log(`${archivo.replace(raiz + "/", "")} · ${info.width} × ${info.height} · ${info.channels} canales · ${(info.size / 1024).toFixed(0)} KB`);
  await pagina.close();
}
await navegador.close();
