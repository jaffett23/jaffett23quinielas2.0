// El correo del lanzamiento de la 2.0.0 · uno por persona, por la API de lotes de Resend.
// Uso (desde una sesión con la llave de Resend como secreto de red de api.resend.com):
//       node anuncio.mjs vista            → escribe vista.html/.txt y la versión sin nombre, para mandar con CCO
//       node anuncio.mjs enviar lista.json → manda (lista = [{ usuario, correo }])
import { readFileSync, writeFileSync } from "node:fs";

const DE = "Jaffett23 <hola@envios.jaffett23.com>";
const RESPONDER = "ayuda@jaffett23.com";
const ASUNTO = "La nueva Jaffett23 ya está aquí, y Último en pie ya abrió";
const APPLE = "https://apps.apple.com/mx/app/jaffett23-quinielas/id6808300755";
const WEB = "https://jaffett23.com/app/acceso";
const AYUDA = "https://jaffett23.com/ayuda";
const M = "#EF3093", T = "#0C0B12", T2 = "#5F5C6B", L = "#ECEAF0";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function texto(usuario) {
  return `${usuario ? `Hola, ${usuario}:` : "Hola:"}

Jaffett23 estrenó versión. Te contamos lo importante en tres puntos.

1. LA APP NUEVA YA ESTÁ EN LA APP STORE
Es la misma Jaffett23, rehecha desde cero: más rápida, con los partidos en vivo, tus grupos y tus amigos a un toque.
· iPhone: actualízala desde la App Store. Si no la tienes: ${APPLE}
· Android: la versión nueva llega muy pronto a Google Play. Mientras tanto, juega desde el navegador: ${WEB}
Entras con el mismo correo de siempre, o con Google o Apple si así entrabas. La primera vez te pedimos aceptar los términos nuevos.
Un cambio en las reglas: cada partido cierra a la hora en que empieza, ya no 5 minutos antes.

2. ÚLTIMO EN PIE YA ABRIÓ
Cada jornada eliges un equipo. Si gana, sigues; si empata o pierde, te cuesta una de tus 5 vidas. No puedes repetir equipo en la edición. Quien elige desde la primera jornada juega como oficial; quien entra después juega de espectador hasta la siguiente edición.
· Premier League: elige a más tardar el domingo 6 de diciembre (el último partido de la jornada es a las 10:30, hora del centro de México).
· NFL: desde el jueves 10 de diciembre (19:15).
· Serie A y LaLiga: desde el viernes 11 de diciembre (13:45 y 14:00).
· Liga MX: con el próximo torneo.

3. TODO LO TUYO SE VINO CONTIGO
Tus puntos, tus predicciones, tus grupos, tus amigos y tus reconocimientos pasaron a la versión nueva, y revisamos partido por partido que los puntos fueran los mismos. La Ligue 1 ya no está en la app, así que sus predicciones no se pasaron. Lo único que empieza de cero, para todos por igual, son las Chispas: la moneda del juego, que se gana jugando.

Jaffett23 es gratis: sin costo de entrada, sin apuestas y sin premios.
¿Dudas? Responde a este correo o entra a ${AYUDA}

Te escribimos porque aceptaste recibir correos de Jaffett23. Si no quieres más, contéstanos «baja».`;
}

const boton = (href, txt) =>
  `<a href="${href}" style="display:inline-block;background:${M};color:#fff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:999px">${txt}</a>`;
const punto = (n, titulo, cuerpo) => `
<tr><td style="padding:22px 0 0">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td valign="top" width="40" style="padding-top:2px"><div style="width:30px;height:30px;border-radius:999px;background:${M};color:#fff;font-weight:800;font-size:15px;line-height:30px;text-align:center">${n}</div></td>
    <td valign="top"><div style="font-size:18px;font-weight:800;color:${T};margin:0 0 6px">${titulo}</div>${cuerpo}</td>
  </tr></table>
</td></tr>`;
const p = (s) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.55;color:${T}">${s}</p>`;
const li = (s) => `<li style="margin:0 0 6px;font-size:15px;line-height:1.5;color:${T}">${s}</li>`;
const ul = (xs) => `<ul style="margin:0 0 10px;padding-left:18px">${xs.map(li).join("")}</ul>`;

function html(usuario) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(ASUNTO)}</title></head>
<body style="margin:0;background:#F6F5F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">La app nueva, Último en pie abierto y todo tu historial, contigo.</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#F6F5F8"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;background:#fff;border-radius:24px;border:1px solid ${L}">
<tr><td style="padding:30px 28px 8px">
  <div style="display:inline-block;background:${T};color:${M};font-weight:900;font-size:22px;letter-spacing:-1px;padding:6px 10px;border-radius:12px">23</div>
  <h1 style="margin:18px 0 8px;font-size:26px;line-height:1.15;color:${T};letter-spacing:-.5px">${usuario ? `Hola, ${esc(usuario)}: ` : ""}Jaffett23 estrenó versión</h1>
  ${p(`Te contamos lo importante en tres puntos.`)}
</td></tr>
<tr><td style="padding:0 28px">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%">
${punto(1, "La app nueva ya está en la App Store",
  p("Es la misma Jaffett23, rehecha desde cero: más rápida, con los partidos en vivo, tus grupos y tus amigos a un toque.") +
  ul([
    `<b>iPhone:</b> actualízala desde la App Store.`,
    `<b>Android:</b> la versión nueva llega muy pronto a Google Play. Mientras tanto, juega desde el navegador en <a href="${WEB}" style="color:${M};font-weight:700">jaffett23.com/app/acceso</a>.`,
  ]) +
  p(`Entras con el mismo correo de siempre, o con Google o Apple si así entrabas. La primera vez te pedimos aceptar los términos nuevos.`) +
  p(`<span style="color:${T2}">Un cambio en las reglas: cada partido cierra a la hora en que empieza, ya no 5 minutos antes.</span>`) +
  `<div style="margin:6px 0 4px">${boton(APPLE, "Abrir en la App Store")}</div>`)}
${punto(2, "Último en pie ya abrió",
  p("Cada jornada eliges un equipo. Si gana, sigues; si empata o pierde, te cuesta una de tus <b>5 vidas</b>. No puedes repetir equipo en la edición. Quien elige desde la primera jornada juega como oficial; quien entra después juega de espectador hasta la siguiente edición.") +
  ul([
    `<b>Premier League:</b> elige a más tardar el <b>domingo 6 de diciembre</b> (el último partido de la jornada es a las 10:30, hora del centro de México).`,
    `<b>NFL:</b> desde el jueves 10 de diciembre (19:15).`,
    `<b>Serie A y LaLiga:</b> desde el viernes 11 de diciembre (13:45 y 14:00).`,
    `<b>Liga MX:</b> con el próximo torneo.`,
  ]))}
${punto(3, "Todo lo tuyo se vino contigo",
  p("Tus puntos, tus predicciones, tus grupos, tus amigos y tus reconocimientos pasaron a la versión nueva, y revisamos partido por partido que los puntos fueran los mismos. La Ligue 1 ya no está en la app, así que sus predicciones no se pasaron.") +
  p("Lo único que empieza de cero, para todos por igual, son las <b>Chispas</b>: la moneda del juego, que se gana jugando."))}
</table>
</td></tr>
<tr><td style="padding:26px 28px 30px">
  <div style="border-top:1px solid ${L};padding-top:18px">
  ${p(`<b>Jaffett23 es gratis:</b> sin costo de entrada, sin apuestas y sin premios.`)}
  ${p(`¿Dudas? Responde a este correo o entra a <a href="${AYUDA}" style="color:${M};font-weight:700">jaffett23.com/ayuda</a>.`)}
  <p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:${T2}">Te escribimos porque aceptaste recibir correos de Jaffett23. Si no quieres más, contéstanos «baja».</p>
  </div>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

const [, , orden, archivo] = process.argv;
if (orden === "vista") {
  writeFileSync(new URL("./vista.html", import.meta.url), html("braulio"));
  writeFileSync(new URL("./vista.txt", import.meta.url), texto("braulio"));
  writeFileSync(new URL("./correo-anuncio-2.0.0.html", import.meta.url), html(""));
  writeFileSync(new URL("./correo-anuncio-2.0.0.txt", import.meta.url), `Asunto: ${ASUNTO}\nDe: Jaffett23 · Responder a: ${RESPONDER}\n\n` + texto(""));
  console.log("listos");
} else if (orden === "enviar") {
  const lista = JSON.parse(readFileSync(archivo, "utf8"));
  const lotes = [];
  for (let i = 0; i < lista.length; i += 100) lotes.push(lista.slice(i, i + 100));
  let ok = 0;
  for (const lote of lotes) {
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: "Bearer proxy-injected", "Content-Type": "application/json", "Idempotency-Key": `anuncio-2.0.0-${lotes.indexOf(lote)}` },
      body: JSON.stringify(lote.map(({ usuario, correo }) => ({ from: DE, to: [correo], reply_to: RESPONDER, subject: ASUNTO, html: html(usuario), text: texto(usuario) }))),
    });
    const cuerpo = await res.json().catch(() => null);
    if (!res.ok) { console.log("error", res.status, JSON.stringify(cuerpo)); process.exit(1); }
    ok += cuerpo?.data?.length ?? 0;
  }
  console.log(`enviados a Resend: ${ok} de ${lista.length}`);
} else {
  console.log("uso: node anuncio.mjs vista | enviar lista.json");
}
