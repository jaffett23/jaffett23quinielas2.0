/**
 * Las instrucciones para quien ya está en la prueba cerrada de Android (artefacto 95 · B «Tres
 * pasos con botones», elegido el 28 dic 2026). Puro y con su prueba: el HTML va en tablas y
 * estilos en línea, lo único que respetan los clientes de correo, y lleva su versión en texto.
 */
export const RESPONDER_A = "ayuda@jaffett23.com";
export const ACEPTAR = "https://play.google.com/apps/testing/com.jaffett23.app";
export const INSTALAR = "https://play.google.com/store/apps/details?id=com.jaffett23.app";

export type Destino = { usuario: string; correo: string };

const T = {
  asunto: "Ya puedes instalar Jaffett23 en tu Android",
  previa: "Revisa tu cuenta, acepta la prueba e instala.",
  cuenta: "Revisa tu cuenta", cuentaPie: ["En Google Play usa ", ". Con otra, la prueba no aparece."],
  aceptar: "Acepta la prueba", aceptarPie: "Google Play te pide confirmar que quieres participar.", aceptarBoton: "Aceptar la prueba",
  instalar: "Instala y entra", instalarPie: ["Usa tu cuenta ", ". Tus marcadores ya están ahí."], instalarBoton: "Instalar la app",
  noEsta: "¿Dice que no está disponible?", espera: "Espera unos minutos y vuelve a intentar.",
  falla: "¿Algo falla?", responde: "Responde a este correo.",
} as const;

const F = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fuerte = (s: string) => `<b style="color:#0C0B12">${esc(s)}</b>`;
const tabla = (dentro: string, estilo: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;${estilo}">${dentro}</table>`;

function paso(n: number, titulo: string, pie: string, boton?: { texto: string; url: string }): string {
  const linea = n < 3 ? "border-bottom:1px solid #E9E6EE;" : "";
  return `<tr><td width="44" valign="top" style="padding:20px 0 20px 24px;${linea}"><div style="width:36px;height:36px;border-radius:18px;background:#0C0B12;color:#ffffff;${F};font-size:17px;font-weight:800;line-height:36px;text-align:center">${n}</div></td>`
    + `<td valign="top" style="padding:20px 24px 20px 14px;${linea}${F};color:#0C0B12"><div style="font-size:18px;font-weight:800;line-height:1.3;padding-top:5px">${titulo}</div>`
    + `<div style="font-size:15px;line-height:1.5;color:#5F5C6B;margin:4px 0 ${boton ? "14px" : "0"}">${pie}</div>`
    + (boton ? `<a href="${boton.url}" style="display:inline-block;background:#C81F78;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;line-height:1.2;padding:15px 24px;border-radius:12px;text-align:center">${boton.texto}</a>` : "")
    + `</td></tr>`;
}

export function correoPruebaAndroid({ usuario, correo }: Destino): { asunto: string; html: string; texto: string } {
  const tarjeta = tabla(
    `<tr><td colspan="2" style="padding:26px 24px 20px;background:#EF3093;border-radius:18px 18px 0 0;${F}"><div style="font-size:30px;font-weight:900;line-height:1;color:#ffffff">23</div><div style="font-size:25px;font-weight:800;line-height:1.2;color:#0C0B12;margin-top:14px">${T.asunto}</div></td></tr>`
    + paso(1, T.cuenta, `${T.cuentaPie[0]}${fuerte(correo)}${T.cuentaPie[1]}`)
    + paso(2, T.aceptar, T.aceptarPie, { texto: T.aceptarBoton, url: ACEPTAR })
    + paso(3, T.instalar, `${T.instalarPie[0]}${fuerte(usuario)}${T.instalarPie[1]}`, { texto: T.instalarBoton, url: INSTALAR })
    + `<tr><td colspan="2" style="padding:18px 24px 22px;background:#F7F6F9;border-radius:0 0 18px 18px;${F};font-size:14px;line-height:1.55;color:#5F5C6B">${fuerte(T.noEsta)} ${T.espera}<br>${fuerte(T.falla)} ${T.responde}</td></tr>`,
    "background:#ffffff;border-radius:18px;max-width:560px;margin:0 auto");
  return {
    asunto: T.asunto,
    html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${T.asunto}</title></head>`
      + `<body style="margin:0;background:#EFEDF3"><div style="display:none;max-height:0;overflow:hidden">${T.previa}</div>`
      + tabla(`<tr><td align="center" style="padding:18px 12px;text-align:left">${tarjeta}</td></tr>`, "background:#EFEDF3") + `</body></html>`,
    texto: [
      T.asunto, "",
      `1. ${T.cuenta}`, `${T.cuentaPie[0]}${correo}${T.cuentaPie[1]}`, "",
      `2. ${T.aceptar}`, T.aceptarPie, ACEPTAR, "",
      `3. ${T.instalar}`, `${T.instalarPie[0]}${usuario}${T.instalarPie[1]}`, INSTALAR, "",
      `${T.noEsta} ${T.espera}`, `${T.falla} ${T.responde}`,
    ].join("\n"),
  };
}
