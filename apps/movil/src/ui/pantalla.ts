/**
 * ¿Pantalla grande? Solo en la web y desde 900 de ancho: ahí la navegación deja la barra de
 * abajo y pasa a un riel a la izquierda (docs/etapa-5/decisiones.md, «La app web…»). En el
 * teléfono y en una ventana estrecha del navegador, la app es la de siempre.
 */
import { Platform, useWindowDimensions } from "react-native";

export const ANCHO_ESCRITORIO = 900;

export function useEscritorio(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= ANCHO_ESCRITORIO;
}
