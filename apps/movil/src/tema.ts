/** Los valores del sistema de diseño. Decididos en docs/etapa-3/decisiones.md. */
export const color = {
  magenta: "#EF3093",
  magentaTinta: "#C81F78",
  tinta: "#0C0B12",
  tinta2: "#5F5C6B",
  tinta3: "#8E8B99",
  fondo: "#FFFFFF",
  azul: "#1F86EA",
  hielo: "#5CB0FF",
  lima: "#D8FF5E",
  limaTinta: "#24330A",
  rojo: "#E5484D",
  rojoTinta: "#B42318",
  verde: "#18A058",
  verdeTinta: "#0E6B3A",
  verdeVelo: "rgba(24, 160, 88, 0.10)",
  /** Lo dudoso: «en duda» en las bajas; «va empatando» en Último en pie. */
  ambar: "#F5A524",
  ambarTinta: "#B87400",
  rojoVelo: "rgba(229, 72, 77, 0.10)",
  ambarVelo: "rgba(245, 165, 36, 0.16)",
  /** El tinte de los visitantes que pagan «De visita» en Último en pie (7 dic 2026). */
  limaVelo: "rgba(216, 255, 94, 0.32)",
  /** Coin, la moneda de pago (Etapa 6, artefacto 44, moneda B · 7 dic 2026). */
  oro: "#F2B01E",
  oroTinta: "#6E4A00",
  oroCanto: "#B87400",
  oroClaro: "#FFE08A",
  oroVelo: "rgba(242, 176, 30, 0.16)",
  /** El oro de los campeones (D7, 14 dic 2026): solo para quien ganó una temporada. No se usa
   *  para nada más; el oro de Coin es otro y se queda en Coin. */
  campeon: "#E2B33C",
  campeonTinta: "#5A4200",
  campeonVelo: "#FBF1D6",
  /** Lo comprado en Último en pie: el corazón extra y su hueco. */
  azulVelo: "rgba(31, 134, 234, 0.10)",
  azulTinta: "#0F5FAE",
  linea: "rgba(20, 10, 40, 0.10)",
  velo: "rgba(20, 10, 40, 0.07)",
  /** La cancha chica de la tabla de Fantasy (artefacto 81) y el borde de una ficha que aún falta. */
  canchaChica: "#F7F5F8",
  punteado: "#C9C5D0",
  sombra: "#140A28",
  /** Pronos hecho pelota en Último hilo (artefacto 93, 26 dic 2026). */
  pronosCasco: "#262B5C",
  pronosPantalla: "#12162F",
  pronosOjos: "#FF5FA8",
  pronosRotulo: "#3A4180",
  /** Sobre la arena negra: el velo del final y los botones que flotan encima. */
  veloArena: "rgba(12, 11, 18, 0.74)",
  flotante: "rgba(255, 255, 255, 0.92)",
} as const;

export const radio = { casilla: 10, boton: 14, campo: 14, tarjeta: 24, hoja: 30, pildora: 999 } as const;

export const fuente = {
  titulo: "BricolageGrotesque_800ExtraBold",
  texto: "DMSans_400Regular",
  textoMedio: "DMSans_500Medium",
  textoFuerte: "DMSans_600SemiBold",
  textoNegro: "DMSans_700Bold",
} as const;

/** El resorte de «gelatina», más lento que el del catálogo: unos 800 ms. */
export const gelatina = { damping: 9, stiffness: 120, mass: 1 } as const;
export const asentar = { damping: 16, stiffness: 160, mass: 1 } as const;
