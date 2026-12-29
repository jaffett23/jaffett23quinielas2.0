/**
 * jaffett23.com/ayuda · la página de soporte que se da a Apple y a Google como «Support URL».
 * Apple rechazó /reglas para eso el 5 de diciembre de 2026 (guía 1.5): pide una página para hacer
 * preguntas y pedir ayuda. Solo dice lo que ya deciden las reglas de la casa (CLAUDE.md) y los
 * textos legales; si una regla cambia, cambia aquí también. Con ?lang=en, en inglés.
 */
import type { Bloque, Idioma } from "@jaffett23/legal";

export const CORREO_AYUDA = "ayuda@jaffett23.com";

export type SeccionAyuda = { id: string; titulo: string; bloques: Bloque[] };
export type TextoAyuda = {
  titulo: string;
  entrada: string;
  enlaces: { reglas: string; terminos: string; privacidad: string; borrar: string; otroIdioma: string };
  secciones: SeccionAyuda[];
};

const es: TextoAyuda = {
  titulo: "Ayuda",
  entrada: "¿Tienes una duda o algo no funciona? Aquí están las respuestas más comunes y cómo escribirnos.",
  enlaces: { reglas: "Reglas", terminos: "Términos", privacidad: "Privacidad", borrar: "Borrar mi cuenta", otroIdioma: "English" },
  secciones: [
    {
      id: "contacto",
      titulo: "Escríbenos",
      bloques: [
        { p: `Escríbenos a **${CORREO_AYUDA}** y te contestamos por correo.` },
        { p: "Para ayudarte más rápido, cuéntanos tu nombre de usuario, si usas iPhone, Android o la web, y qué pasó. Una captura de pantalla ayuda mucho." },
        { p: "Si algo falla en la app, antes toca **Yo › Ajustes › «Enviar diagnóstico»**: nos llega la versión que tienes y el registro de actualizaciones, sin tus marcadores ni tu contraseña." },
      ],
    },
    {
      id: "costo",
      titulo: "¿Cuesta algo?",
      bloques: [
        { p: "No. Jaffett23 no tiene costo de entrada, no tiene apuestas y no da premios. Las Chispas se ganan jugando: no se compran, no se venden y no se cambian por dinero." },
        { p: "Lo único que se compra es **Coin**, en la app del iPhone, y es opcional: sirve para corazones extra en Último en pie y cambios extra en Fantasy. No da puntos en la quiniela." },
      ],
    },
    {
      id: "cierre",
      titulo: "¿Hasta cuándo puedo cambiar mi marcador?",
      bloques: [
        { p: "Hasta la hora de inicio de cada partido, medida por el reloj de nuestro servidor y no por el de tu teléfono. Ya cerrado, el marcador no se puede cambiar, tampoco escribiéndonos." },
      ],
    },
    {
      id: "puntos",
      titulo: "¿Cómo se cuentan los puntos?",
      bloques: [
        { p: "Un punto por acertar los goles (o puntos) del local, otro por los del visitante y otro por el resultado: tres por partido, como máximo. El marcador exacto no da puntos extra; sirve para desempatar. Todo el detalle, en las reglas." },
      ],
    },
    {
      id: "codigo",
      titulo: "No me llega el código",
      bloques: [
        { lista: [
          "Revisa la carpeta de correo no deseado o de promociones.",
          "Espera un par de minutos antes de pedir otro, y usa siempre el último que te llegue.",
          `Si sigue sin llegar, escríbenos a ${CORREO_AYUDA} desde ese mismo correo.`,
        ] },
      ],
    },
    {
      id: "reportar",
      titulo: "¿Cómo reporto o bloqueo a alguien?",
      bloques: [
        { p: "En la ficha de la persona o del grupo, toca **«Reportar»** o **«Bloquear»**. Revisamos cada reporte en menos de 48 horas, y ves cómo va en **Yo › Ajustes**, en «Mis reportes». La otra persona no sabe que fuiste tú." },
      ],
    },
    {
      id: "avisos",
      titulo: "Las notificaciones",
      bloques: [
        { p: "Te llegan como mucho 3 al día, de 8:00 a 22:00 en tu zona horaria. Las prendes o apagas, una por una, en **Yo › Ajustes**." },
      ],
    },
    {
      id: "cuenta",
      titulo: "Tu usuario, tu país y tus datos",
      bloques: [
        { lista: [
          "El nombre de usuario se cambia en **Yo › Ajustes**, una vez cada 30 días.",
          `El país no se cambia desde la app: escríbenos a ${CORREO_AYUDA}.`,
          "Tus datos se descargan en **Yo › Ajustes › «Descargar mis datos»**.",
        ] },
      ],
    },
    {
      id: "borrar",
      titulo: "¿Cómo borro mi cuenta?",
      bloques: [
        { p: "En la app, en **Yo › Ajustes › «Borrar mi cuenta»**, o sin la app en **jaffett23.com/borrar-cuenta**. La cuenta se desactiva al momento y se borra por completo a los 14 días; si entras antes, se recupera." },
      ],
    },
    {
      id: "edad",
      titulo: "¿Quién puede jugar?",
      bloques: [{ p: "Solo mayores de 18 años." }],
    },
  ],
};

const en: TextoAyuda = {
  titulo: "Help",
  entrada: "Have a question or something isn't working? Here are the most common answers and how to reach us.",
  enlaces: { reglas: "Rules", terminos: "Terms", privacidad: "Privacy", borrar: "Delete my account", otroIdioma: "Español" },
  secciones: [
    {
      id: "contacto",
      titulo: "Contact us",
      bloques: [
        { p: `Write to **${CORREO_AYUDA}** and we will reply by email.` },
        { p: "To help you faster, tell us your username, whether you use iPhone, Android or the web, and what happened. A screenshot helps a lot." },
        { p: "If something fails in the app, first tap **Me › Settings › «Send diagnostics»**: it sends us your app version and its update log, without your picks or your password." },
      ],
    },
    {
      id: "costo",
      titulo: "Does it cost anything?",
      bloques: [
        { p: "No. Jaffett23 has no entry fee, no betting and no prizes. Chispas are earned by playing: they cannot be bought, sold or exchanged for money." },
        { p: "The only thing you can buy is **Coin**, in the iPhone app, and it is optional: it gets you extra hearts in Survivor and extra transfers in Fantasy. It gives no points in the pools." },
      ],
    },
    {
      id: "cierre",
      titulo: "Until when can I change my pick?",
      bloques: [
        { p: "Until each match's kickoff time, measured by our server's clock and not your phone's. Once a match closes, the pick cannot be changed, not even by writing to us." },
      ],
    },
    {
      id: "puntos",
      titulo: "How are points counted?",
      bloques: [
        { p: "One point for the home team's goals (or points), one for the away team's and one for the result: three per match at most. An exact score gives no extra points; it is used as a tiebreaker. All the details are in the rules." },
      ],
    },
    {
      id: "codigo",
      titulo: "I didn't get the code",
      bloques: [
        { lista: [
          "Check your spam or promotions folder.",
          "Wait a couple of minutes before asking for another one, and always use the latest one you receive.",
          `If it still doesn't arrive, write to ${CORREO_AYUDA} from that same email address.`,
        ] },
      ],
    },
    {
      id: "reportar",
      titulo: "How do I report or block someone?",
      bloques: [
        { p: "On the person's or group's page, tap **«Report»** or **«Block»**. We review every report in less than 48 hours, and you can follow it in **Me › Settings**, under «My reports». The other person doesn't know it was you." },
      ],
    },
    {
      id: "avisos",
      titulo: "Notifications",
      bloques: [
        { p: "You get at most 3 a day, from 8:00 to 22:00 in your time zone. Turn each one on or off in **Me › Settings**." },
      ],
    },
    {
      id: "cuenta",
      titulo: "Your username, your country and your data",
      bloques: [
        { lista: [
          "You can change your username in **Me › Settings**, once every 30 days.",
          `Your country cannot be changed in the app: write to ${CORREO_AYUDA}.`,
          "Download your data in **Me › Settings › «Download my data»**.",
        ] },
      ],
    },
    {
      id: "borrar",
      titulo: "How do I delete my account?",
      bloques: [
        { p: "In the app, under **Me › Settings › «Delete my account»**, or without the app at **jaffett23.com/borrar-cuenta**. The account is deactivated right away and completely deleted after 14 days; if you sign in before then, it is restored." },
      ],
    },
    {
      id: "edad",
      titulo: "Who can play?",
      bloques: [{ p: "Only people 18 and older." }],
    },
  ],
};

export const textoAyuda = (idioma: Idioma): TextoAyuda => (idioma === "en" ? en : es);
