/**
 * Los textos de las páginas de Último en pie y Fantasy por liga (artefacto 66: Último en pie A
 * «Elige uno», Fantasy C «El once de la jornada», Cómo se juega A, pestañas A; 14 dic 2026).
 * Ningún texto visible va en el JSX. Lo que se hace en estas páginas es de PRÁCTICA: no llega a
 * ninguna cuenta, y la barra lo dice.
 */
const MARCA = " · Jaffett23";
const SIN = "Sin costo, sin apuestas y sin premios.";

export const JUEGOS_TEXTOS = {
  meta: {
    gratis: (que: string) => `${que} gratis${MARCA}`,
    solo: (que: string) => `${que}${MARCA}`,
    uep: (liga: string) => `Último en pie ${liga}`,
    fantasy: (liga: string) => `Fantasy de ${liga}`,
    uepDescripcion: (liga: string) => `El survivor de ${liga}: cada jornada eliges un equipo que tiene que ganar, sin repetir, y tienes cinco vidas. ${SIN}`,
    uepCorta: (liga: string) => `El survivor de ${liga}: un equipo que gane por jornada y cinco vidas. ${SIN}`,
    fantasyDescripcion: (liga: string) => `Fantasy de ${liga}: arma tu once con 150 de presupuesto y suma los puntos de jugadores reales. ${SIN}`,
    fantasyCorta: (liga: string) => `Fantasy de ${liga}: tu once con 150 de presupuesto. ${SIN}`,
  },
  pestanas: { aria: "Juegos de esta liga", quiniela: "Quiniela", "ultimo-en-pie": "Último en pie", fantasy: "Fantasy" },
  otras: "Las otras ligas",
  reglas: "Reglas completas",
  pie: (liga: string) => `Apple y el logotipo de Apple son marcas de Apple Inc. Google Play y el logotipo de Google Play son marcas de Google LLC. Jaffett23 no está afiliado a ${liga} ni a sus equipos.`,
  horas: "Horas en tu zona.",

  uep: {
    h1Oculto: (liga: string) => `Último en pie ${liga}`,
    sello: (liga: string, jornada: string | null) => (jornada ? `${liga} · ${jornada}` : liga),
    titulo: { antes: "Uno que gane. ", rosa: "Y sigues." },
    vidas: (n: number) => `${n} vidas`,
    edicion: (numero: number, de: number, primera: string | null, ultima: string | null) =>
      de > 1 && primera && ultima ? `${numero}.ª edición · ${primera.replace("Jornada ", "J")}–${ultima.replace("Jornada ", "J")}` : null,
    gana: "gana",
    empate: (n: number) => `empate ${n}%`,
    fuente: { proveedor: "% de ganar según el proveedor, antes del partido.", fuerza23: "% de ganar según Fuerza 23, nuestro modelo." },
    estado: { final: "Final", vivo: "En vivo", empezo: "Ya empezó", pospuesto: "Pospuesto" },
    pronos: (equipo: string) => `Pronos eligió a ${equipo}`,
    elegir: (equipo: string) => `Elegir a ${equipo}`,
    barra: {
      elige: "Elige uno",
      eligeBaja: "Si empata o pierde, cuesta una vida",
      elegiste: (equipo: string) => `Elegiste a ${equipo}`,
      elegisteBaja: "Aquí es de práctica. Para que cuente, en la app.",
      nada: "Esta jornada ya no tiene partidos abiertos",
      nadaBaja: "La siguiente se elige en la app en cuanto abre.",
    },
    vacia: "Todavía no hay partidos para esta jornada. Vuelve pronto.",
    como: {
      titulo: "Así se sobrevive",
      fichas: [
        { clase: "m", marca: "1", titulo: "Uno por jornada", texto: "Tiene que ganar." },
        { clase: "a", marca: "corazon", titulo: "Cinco vidas", texto: "Empate, derrota o no elegir: una menos." },
        { clase: "l", marca: "×", titulo: "Sin repetir", texto: "Un equipo usado no vuelve en la edición." },
        { clase: "t", marca: "ed", titulo: "Ediciones", texto: "" },
      ],
      ediciones: {
        dos: "Dos por temporada: J1–J19 y J20–J38. Quien queda en pie se lleva el podio.",
        una: "Una por temporada. Quien queda en pie se lleva el podio.",
        torneo: "Una por torneo. Quien queda en pie se lleva el podio.",
      },
    },
  },

  fantasy: {
    h1Oculto: (liga: string) => `Fantasy de ${liga}`,
    sello: (liga: string, jornada: string) => `${liga} · Fantasy · ${jornada}`,
    titulo: {
      noCabia: { antes: "El once que más sumó ", rosa: "no cabía en 150." },
      siCabia: { antes: "El once que más sumó ", rosa: "cabía en 150." },
    },
    suma: (capitan: string) => `Suma, con ${capitan} de capitán`,
    cuesta: "Cuesta",
    pts: (n: number) => `${n} pts`,
    referenciaOtra: (jornada: string, temporada: string) => `Puntos de la ${jornada} del ${temporada}: este torneo aún no juega.`,
    referencia: (jornada: string) => `Puntos de la ${jornada} · precio fijo toda la edición.`,
    cierra: (cuando: string) => `Cierra ${cuando}`,
    arranca: (cuando: string) => `Arranca ${cuando}`,
    barra: {
      tePasas: (n: string) => `Te pasas por ${n}`,
      tePasasBaja: "Toca a uno para cambiarlo",
      cabe: (n: number) => `¡Cabe! ${n} pts`,
      tuMejor: (n: number) => ` · tu mejor ${n}`,
      cabeBaja: (jornada: string) => `Ahora arma el de la ${jornada} en la app`,
      cabeBajaSin: "Ahora arma el tuyo en la app",
    },
    volver: "Volver al once original",
    hoja: {
      cerrar: "Cerrar",
      titulo: { POR: "Porteros", DEF: "Defensas", MED: "Medios", DEL: "Delanteros" } as Record<string, string>,
      capitan: "Hacer capitán",
      esCapitan: "Capitán",
      sinPuntos: "—",
    },
    vacia: "Todavía no hay precios para esta edición. Vuelve pronto.",
    como: {
      titulo: "Así se juega",
      fichas: [
        { clase: "m", marca: "11", titulo: "Tu once", texto: "1 portero, de 3 a 5 defensas, de 2 a 5 medios y de 1 a 3 delanteros. Y 3 en la banca." },
        { clase: "a", marca: "150", titulo: "Presupuesto", texto: "Precios de 5 a 23, fijos toda la edición. Como mucho 3 del mismo equipo." },
        { clase: "l", marca: "C", titulo: "Capitán", texto: "Suma el doble. Si no juega, dobla el vicecapitán." },
        { clase: "t", marca: "+", titulo: "Retos", texto: "Suben tu presupuesto cada jornada, hasta 200." },
      ],
    },
  },
} as const;
