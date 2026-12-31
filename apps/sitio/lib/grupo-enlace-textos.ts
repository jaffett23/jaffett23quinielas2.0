/** Los textos de la página del enlace de un grupo (jaffett23.com/g/<código>, docs/etapa-6/77). */
export const GRUPO_ENLACE = {
  teInvitaron: "Te invitaron a",
  quiniela: "Quiniela",
  ultimoEnPie: "Último en pie",
  de100: (n: number) => `${n} de 100`,
  vidas: (n: number) => (n === 1 ? "1 vida" : `${n} vidas`),
  codigo: "Código",
  copiar: "Copiar",
  copiado: "Copiado",
  abrirApp: "Abrir en la app",
  entrar: "Entrar al grupo",
  entrarWeb: "Entrar desde la web",
  lleno: "El grupo está lleno",
  noExiste: { titulo: "Ese grupo ya no existe", texto: "Pide un enlace nuevo a quien te invitó.", ir: "Ir a Jaffett23" },
  nota: "Jaffett23 no está afiliada a ninguna liga ni club. Sin costo, sin apuestas y sin premios.",
  meta: {
    titulo: (nombre: string) => `${nombre} · Jaffett23`,
    descripcion: (liga: string, juego: string, miembros: number) => `${liga} · ${juego} · ${miembros} de 100. Entra al grupo en Jaffett23.`,
    noExiste: "Jaffett23 · Grupo",
    alt: (nombre: string) => `Invitación al grupo ${nombre} de Jaffett23`,
  },
  imagen: { url: "jaffett23.com" },
} as const;
