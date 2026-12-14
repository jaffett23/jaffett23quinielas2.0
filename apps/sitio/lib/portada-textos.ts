/**
 * Los textos de la portada del sitio y a dónde mandan sus botones. Ningún texto visible va
 * escrito en el JSX de la portada: todo sale de aquí (la preparación para el inglés).
 * Variante B («La app»), elegida el 4 de diciembre de 2026: docs/etapa-5/decisiones.md.
 */

/** La ficha de cada tienda. El botón principal de la portada manda a la tienda. */
export const TIENDAS = {
  apple: "https://apps.apple.com/mx/app/jaffett23-quinielas/id6808300755",
  google: "https://play.google.com/store/apps/details?id=com.jaffett23.app",
} as const;

/**
 * La app web vive en este mismo dominio, en /app. Mientras no exista, la portada no la ofrece:
 * un botón que no lleva a nada es peor que ninguno. Se enciende aquí y solo aquí.
 */
export const APP_WEB = { ruta: "/app", lista: true } as const;

export const PORTADA = {
  meta: {
    titulo: "Jaffett23 · La quiniela de tus amigos",
    descripcion:
      "Predice el marcador de cada partido y compite con tus amigos en la NFL, la Liga MX, LaLiga, la Premier, la Serie A y la Champions. Sin costo, sin apuestas y sin premios.",
  },
  marca: "Jaffett23",
  nav: { trae: "Qué trae", simuladores: "Simuladores", reglas: "Reglas", entrar: "Entrar" },
  sello: "Nueva versión · iPhone, Android y web",
  titulo: { antes: "La quiniela de tus amigos, en ", rosa: "tu bolsillo." },
  sub: "Llena tu jornada en un minuto, míralo en vivo y entérate cuando alguien te rebasa. Sin costo, sin apuestas y sin premios.",
  tiendas: {
    apple: "Descárgala en el App Store",
    google: "Disponible en Google Play",
    web: "Jugar en la web",
  },
  /** Lo que se ve en el teléfono y alrededor. Todo es de ejemplo, sin equipos reales. */
  escena: {
    descripcion:
      "La pantalla de inicio de la app: tus jornadas abiertas de LaLiga y la NFL, con avisos de que una amiga te rebasó, de que le ganaste a Pronos y de un marcador exacto.",
    hola: "Hola, Braulio",
    local: "Locales",
    visita: "Visitantes",
    liga1: "LaLiga · J16",
    cierra: "Cierra en 2 h",
    liga2: "NFL · Semana 14",
    faltan: "Faltan 6",
    avisos: [
      { clase: "uno", figura: "blob", titulo: "Te rebasó Mariana", baja: "Jornada 16 · 14 pts" },
      { clase: "dos", figura: "robot", titulo: "Le ganaste a Pronos", baja: "11 a 9 esta jornada" },
      { clase: "tres", figura: "puntos", titulo: "¡Marcador exacto!", baja: "Locales 2 – 1 Visitantes" },
    ],
    puntos: "3 pts",
  },
  tira: [
    { cifra: "6 ligas", baja: "NFL, Liga MX, LaLiga, Premier, Serie A y Champions" },
    { cifra: "3 juegos", baja: "Quiniela, Último en pie y Fantasy" },
    { cifra: "Grupos", baja: "Privados con código o públicos, hasta 100" },
    { cifra: "$0", baja: "Sin costo, sin apuestas, sin premios" },
  ],
  trae: {
    titulo: "Todo lo que trae",
    baja: "Lo mismo en el teléfono y en la web.",
    piezas: [
      { icono: "vivo", titulo: "En vivo", texto: "Tus puntos se mueven con cada gol, y la tabla de tus amigos también." },
      { icono: "blob", titulo: "Tu Blobatar", texto: "Un personaje único por cuenta. Vístelo con las Chispas que ganas jugando." },
      { icono: "pozo", titulo: "Pozo Social", texto: "En tu grupo, cada quien pone Chispas y se las llevan los mejores de la jornada." },
      { icono: "avisos", titulo: "Avisos", texto: "Antes del cierre, al terminar tu jornada y cuando alguien te invita." },
    ],
    /** El pozo no es dinero: va escrito donde se nombra. */
    notaPozo: "Las Chispas se ganan jugando. No se compran, no se cambian por dinero y no son un premio.",
  },
  /** Las seis páginas de quiniela por liga, desde la portada (pedido de Braulio, 14 dic 2026). */
  ligas: {
    titulo: "Elige tu liga",
    baja: "Llena la jornada que sigue, aquí mismo y sin cuenta.",
    accion: "Jugar",
  },
  /** La banda que lleva a los simuladores (pedido de Braulio, 14 dic 2026). */
  simuladores: {
    sello: "Nuevo · sin cuenta",
    titulo: "Simula la postemporada",
    texto: "Elige quién gana lo que falta y mira cómo queda la llave, con los desempates oficiales.",
    accion: "Abrir los simuladores",
  },
  cierre: {
    titulo: "Tu jornada te espera",
    baja: "Descarga la app, elige tus ligas y reta a tus amigos.",
  },
  pie: {
    ayuda: "Ayuda",
    reglas: "Reglas",
    terminos: "Términos",
    privacidad: "Privacidad",
    borrar: "Borrar mi cuenta",
    correo: "ayuda@jaffett23.com",
    edad: "Solo mayores de 18",
    marcas:
      "Apple y el logotipo de Apple son marcas de Apple Inc. Google Play y el logotipo de Google Play son marcas de Google LLC. Jaffett23 no está afiliado a ninguna liga ni equipo.",
  },
} as const;
