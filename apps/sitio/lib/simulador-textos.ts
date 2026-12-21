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

/** El simulador de la Champions (paso 5, 18 dic 2026; artefacto 68: fila A, llave A «Parejas con ⇄»; la llave en árbol vertical del 76). */
export const SIMULADOR_UCL = {
  meta: {
    titulo: "Simulador de la Champions League · Jaffett23",
    descripcion: "Elige los resultados que faltan de la fase de liga, mueve el sorteo del playoff y arma tu camino a la final, con los desempates oficiales. Sin cuenta y sin costo.",
    tituloEscenario: "Mi Champions · Jaffett23",
  },
  sello: (temporada: string) => `Champions ${temporada}`,
  titulo: { antes: "Tu camino a la ", rosa: "final" },
  sub: "Toca quién gana cada partido o la E del empate. En el playoff, ⇄ cambia el sorteo; en la llave, toca un equipo para hacerlo avanzar.",
  jornada: (n: number) => `Jornada ${n}`,
  tuyos: (n: number) => (n === 1 ? "1 tuyo" : `${n} tuyos`),
  empate: "E",
  empateLargo: "Empate",
  fuente: { proveedor: "Proveedor", fuerza: "Fuerza 23" },
  tu: "Tú", quiniela: "Tu quiniela", supuesto: "supuesto",
  gana: (n: string) => `Gana ${n}`,
  empatan: (a: string, b: string) => `Empatan ${a} y ${b}`,
  tabla: { titulo: "Fase de liga", lugar: "#", equipo: "Equipo", pts: "Pts", dif: "Dif", directo: "Octavos directo", playoff: "Playoff", fuera: "Fuera", porConfirmar: "por confirmar" },
  playoff: { titulo: "Playoff", sorteo: "Sorteo", fijo: "Sorteo de la UEFA", bloque: (a: string, b: string, oct: string) => `${a} vs ${b} → ${oct}`, vs: "vs" },
  rondas: { octavos: "Octavos", cuartos: "Cuartos", semis: "Semifinal", final: "Final" },
  campeon: "Campeón",
  limpiar: "Limpiar", compartir: "Compartir", laLlave: "Copiar enlace", copiado: "Copiado",
  vacio: "El simulador de la Champions vuelve con la próxima edición.",
  clasifica: (vueltas: string) => `Probabilidades: ${vueltas} vueltas simuladas con el proveedor y Fuerza 23, el índice propio de Jaffett23. No cambian con lo que elijas.`,
  app: { titulo: "Con tu quiniela, en la app", texto: "En la app, el simulador se llena solo con tus marcadores de la quiniela." },
  nota: "Jaffett23 no está afiliado a la UEFA ni a sus clubes. Los equipos se identifican por los colores de su jersey.",
  historia: {
    titulo: "Mi Champions", liga: (temporada: string) => temporada, arma: (temporada: string) => `Arma la tuya · Champions ${temporada}`,
    archivo: "mi-champions.png", meta: "Mi Champions · Jaffett23",
  },
  imagen: { titulo: "Mi Champions", campeon: "campeón", url: "jaffett23.com/simulador", final: (a: string, b: string) => `Final: ${a} vs ${b}`, alt: "Mi camino a la final de la Champions" },
};

/** El simulador de la Liga MX (paso 5, 21 dic 2026; artefacto 68: fila A y Liguilla A «Se reordena»). */
export const SIMULADOR_MX = {
  meta: {
    titulo: "Simulador de la Liguilla de la Liga MX · Jaffett23",
    descripcion: "Elige los resultados que faltan, mira la tabla con los desempates oficiales y arma tu Liguilla con la re-siembra de semifinales. Sin cuenta y sin costo.",
    tituloEscenario: "Mi Liguilla · Jaffett23",
  },
  sello: (temporada: string) => `Liga MX · ${temporada}`,
  titulo: { antes: "Tu camino a la ", rosa: "Liguilla" },
  sub: "Toca quién gana cada partido o la E del empate. En la Liguilla, toca un equipo para hacerlo avanzar.",
  jornada: (n: number) => `J${n}`,
  tabla: { titulo: "Tabla general", liguilla: "Liguilla", fuera: "Fuera" },
  liguilla: {
    titulo: "Liguilla", cuartos: "Cuartos", semis: "Semifinal", final: "Final",
    reorden: (a: [number, number], b: [number, number]) => `Se reordena: ${a[0]}.º contra ${a[1]}.º · ${b[0]}.º contra ${b[1]}.º`,
    global: "Global empatado: pasa el mejor de la tabla", penales: "Prórroga y penales",
  },
  vacio: "El simulador de la Liga MX vuelve con el próximo torneo.",
  clasifica: (vueltas: string) => `Probabilidades: ${vueltas} torneos simulados con el proveedor y Fuerza 23, el índice propio de Jaffett23. No cambian con lo que elijas.`,
  nota: "Jaffett23 no está afiliado a la Liga MX ni a sus clubes. Los equipos se identifican por los colores de su jersey.",
  historia: {
    titulo: "Mi Liguilla", arma: (temporada: string) => `Arma la tuya · Liga MX ${temporada}`,
    archivo: "mi-liguilla.png", meta: "Mi Liguilla · Jaffett23",
  },
  imagen: { titulo: "Mi Liguilla", final: (a: string, b: string) => `Final: ${a} vs ${b}`, alt: "Mi Liguilla de la Liga MX" },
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
  favoritos: "Favoritos · probabilidad de ser campeón",
  jornada: (n: number) => `Jornada ${n}`,
  ligas: [
    { clave: "nfl", nombre: "NFL", que: "Postemporada y Super Bowl", ruta: "/simulador/nfl" },
    { clave: "liga-mx", nombre: "Liga MX", que: "Tabla general y Liguilla", ruta: "/simulador/liga-mx" },
    { clave: "champions", nombre: "Champions League", que: "Fase de liga y eliminatorias", ruta: "/simulador/champions" },
  ] as { clave: string; nombre: string; que: string; ruta?: string }[],
  nota: "Jaffett23 no está afiliado a ninguna liga ni a sus equipos. Los equipos se identifican por sus colores.",
};
