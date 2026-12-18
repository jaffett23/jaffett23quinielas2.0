/**
 * Los textos del simulador de postemporada en la web (variante B «Llave al centro», elegida el
 * 14 de diciembre de 2026, docs/etapa-6/decisiones.md §9). Sin cuenta: el escenario vive en la
 * dirección. Ningún texto visible va en el JSX.
 */
export const SIMULADOR = {
  meta: {
    titulo: "Simulador de postemporada NFL · Jaffett23",
    descripcion: "Elige quién gana cada partido que falta y arma tu camino al Super Bowl, con los desempates oficiales de la NFL. Sin cuenta y sin costo.",
    tituloEscenario: "Mi postemporada de la NFL · Jaffett23",
    alt: "La llave de la postemporada de la NFL",
  },
  sello: (temporada: string) => `NFL ${temporada}`,
  titulo: { antes: "Tu camino al ", rosa: "Super Bowl" },
  sub: "Toca quién gana cada partido; mantén presionado para el empate. En la llave, toca un equipo para hacerlo avanzar.",
  semana: (n: number) => `Semana ${n}`,
  tuyos: (n: number) => (n === 1 ? "1 tuyo" : `${n} tuyos`),
  local: "Local", visita: "Visita", empate: "Empate", porConfirmar: "por confirmar", descansa: "Descansa",
  tu: "Tú", fuerza: (p: number) => `Fuerza 23 · ${p} %`,
  gana: (n: string) => `Gana ${n}`,
  rondas: { comodines: "Comodines", divisional: "Divisional", conferencia: "Campeonato", super_bowl: "Super Bowl" },
  campeon: "Campeón",
  limpiar: "Limpiar", compartir: "Compartir", copiar: "Copiar enlace", copiado: "Copiado",
  laLlave: "La llave", miEquipo: "Mi equipo", elige: "Elige tu equipo", verImagen: "Imagen", cerrar: "Cerrar",
  clasifica: (vueltas: string) => `Probabilidad de clasificar: ${vueltas} temporadas simuladas con Fuerza 23, el índice propio de Jaffett23. No cambia con lo que elijas.`,
  vacio: "El simulador vuelve con la próxima temporada.",
  app: { titulo: "Con tu quiniela, en la app", texto: "En la app, el simulador se llena solo con tus marcadores y te dice qué necesita tu equipo." },
  nota: "Jaffett23 no está afiliado a la NFL ni a sus equipos. Los equipos se identifican por los colores de su casco.",
  historia: {
    titulo: "Mi llave", comodin: "Comodín", divisional: "Divisional", final: (conf: string) => `Final ${conf}`,
    liga: (temporada: string) => `NFL · ${temporada}`, arma: (temporada: string) => `Arma la tuya · NFL ${temporada}`,
    boton: "Historia para Instagram", preparando: "Preparando…", guardar: "Mantén presionada la imagen para guardarla.",
    compartir: "Compartir imagen", archivo: "mi-llave-nfl.png", meta: "Mi llave de la NFL · Jaffett23",
  },
  imagen: { titulo: "Mi postemporada NFL", campeon: "campeón", enMiEscenario: "En mi escenario", entra: (n: number) => `entra ${n}.º`, fuera: "se queda fuera", hoy: (p: string) => `hoy ${p} según Fuerza 23`, url: "jaffett23.com/simulador" },
};

/** El índice /simulador: una tarjeta por liga. Las que no están listas salen apagadas, sin enlace. */
export const SIMULADORES = {
  meta: {
    titulo: "Simuladores de postemporada · Jaffett23",
    descripcion: "Elige quién gana cada partido que falta y mira cómo queda la clasificación y la llave. Sin cuenta y sin costo.",
  },
  sello: "Sin cuenta y sin costo",
  titulo: { antes: "Simula lo que ", rosa: "falta" },
  sub: "Elige ganadores, desempata con las reglas oficiales y comparte tu escenario con un enlace.",
  abrir: "Abrir",
  enPreparacion: "En preparación",
  porJugar: (n: number) => (n === 1 ? "1 partido por jugar" : `${n} partidos por jugar`),
  semana: (n: number) => `Semana ${n}`,
  enLaPelea: "En la pelea · probabilidad de clasificar",
  ligas: [
    { clave: "nfl", nombre: "NFL", que: "Postemporada y Super Bowl", ruta: "/simulador/nfl" },
    { clave: "liga-mx", nombre: "Liga MX", que: "Liguilla" },
    { clave: "champions", nombre: "Champions League", que: "Fase de liga y eliminatorias" },
  ] as { clave: string; nombre: string; que: string; ruta?: string }[],
  nota: "Jaffett23 no está afiliado a ninguna liga ni a sus equipos. Los equipos se identifican por sus colores.",
};
