/**
 * Los textos de las páginas por liga (variante B, «Juega aquí», elegida el 4 de diciembre de
 * 2026). Ningún texto visible va en el JSX. Lo que se llena en la página es de PRÁCTICA: no se
 * guarda en ninguna cuenta, y la página lo dice; prometer otra cosa sería mentir.
 */
const MARCA = " · Jaffett23";

export const LIGA = {
  meta: {
    gratis: (que: string) => `Quiniela ${que} gratis${MARCA}`,
    solo: (que: string) => `Quiniela ${que}${MARCA}`,
    descripcion: (liga: string) => `Juega la quiniela de ${liga}: predice el marcador de cada partido y compite con tus amigos. Sin costo, sin apuestas y sin premios.`,
    descripcionCon: (liga: string, n: number, jornada: string) =>
      `Quiniela de ${liga}: los ${n} partidos de ${/^(Semana|Jornada) /.test(jornada) ? "la " : ""}${jornada}. Pon tu marcador y compite con tus amigos. Sin costo, sin apuestas y sin premios.`,
  },
  sello: (liga: string, jornada: string | null) => (jornada ? `${liga} · ${jornada}` : liga),
  titulo: { antes: "¿Cómo quedan? ", rosa: "Pon tu marcador." },
  sub: (liga: string) => `Los partidos de ${liga} que siguen abiertos se llenan aquí mismo, de práctica. Para que cuenten y competir con tus amigos, descarga la app.`,
  h1Oculto: (liga: string) => `Quiniela ${liga}`,
  estado: {
    abierto: "Abierto", cerrado: "Cerrado", final: "Final", vivo: "En vivo", pospuesto: "Pospuesto",
    empezo: "Ya empezó",
  },
  pronos: (l: number, v: number) => `Pronos puso ${l}–${v}`,
  menos: (equipo: string) => `Menos para ${equipo}`,
  mas: (equipo: string) => `Más para ${equipo}`,
  marcadorDe: (equipo: string) => `Marcador de ${equipo}`,
  barra: {
    cuenta: (llenos: number, abiertos: number) => `Llevas ${llenos} de ${abiertos} abiertos`,
    nada: "Esta jornada ya no tiene partidos abiertos",
    baja: "Aquí es de práctica y no se guarda. Para que cuenten, llénalos en la app.",
    bajaNada: "La siguiente jornada se llena en la app en cuanto abre.",
  },
  vacia: "Todavía no hay partidos para esta jornada. Vuelve pronto.",
  horas: "Horas en tu zona.",
  cuenta: {
    titulo: "Así se cuenta",
    piezas: [
      { clase: "local", titulo: (americano: boolean) => (americano ? "Puntos del local" : "Goles del local"), texto: (americano: boolean) => (americano ? "Atinas cuántos anota el de casa." : "Atinas cuántos mete el de casa.") },
      { clase: "visita", titulo: (americano: boolean) => (americano ? "Puntos del visitante" : "Goles del visitante"), texto: (americano: boolean) => (americano ? "Atinas cuántos anota el de fuera." : "Atinas cuántos mete el de fuera.") },
      { clase: "resultado", titulo: () => "El resultado", texto: () => "Quién gana, o el empate. Máximo 3 por partido." },
    ],
    mas1: "+1",
    reglas: "Ver las reglas completas",
  },
  pronosNota: "Pronos es la cuenta de Jaffett23 que juega con un modelo estadístico. Su marcador se enseña cuando el partido empieza, igual que el de cualquiera.",
  otras: "Las otras ligas",
  pie: (liga: string) => `Apple y el logotipo de Apple son marcas de Apple Inc. Google Play y el logotipo de Google Play son marcas de Google LLC. Jaffett23 no está afiliado a ${liga} ni a sus equipos.`,
} as const;
