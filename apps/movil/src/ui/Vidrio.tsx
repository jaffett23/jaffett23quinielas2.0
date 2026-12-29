/** La superficie de vidrio: desenfoque real debajo y un velo blanco encima.
 *
 *  En Android, expo-blur solo desenfoca si se le dice QUÉ vista tiene detrás (`detras`, la referencia de un
 *  `BlurTargetView`); sin ella pinta un velo translúcido y lo de atrás se lee nítido. Una tarjeta sobre el fondo
 *  no lo necesita: no le pasa nada por detrás. La barra de abajo sí (artefacto 98 · C, 29 dic 2026). */
import { BlurView } from "expo-blur";
import type { ComponentRef, ReactNode, RefObject } from "react";
import { Platform, StyleSheet, View, type ViewStyle } from "react-native";
import { color } from "@/tema";

type Props = { children: ReactNode; style?: ViewStyle | ViewStyle[] };
export type Detras = RefObject<ComponentRef<typeof View> | null>;

export function Vidrio({ children, style }: Props & { detras?: Detras }) {
  return (
    <View style={[e.caja, style]}>
      <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, e.velo]} />
      {children}
    </View>
  );
}

/** Desenfocar en vivo pide Android 12 (RenderEffect). Antes de eso, la barra va en blanco sólido. */
export const DESENFOCA = Platform.OS !== "android" || Number(Platform.Version) >= 31;

/** La barra de abajo en Android: más desenfoque y más velo. En iPhone y en la web se queda `Vidrio`, que ahí ya
 *  desenfoca (Braulio, 29 dic 2026). */
export function VidrioEsmerilado({ children, style, detras }: Props & { detras?: Detras }) {
  return (
    <View style={[e.caja, e.flota, !DESENFOCA && e.solido, style]}>
      {DESENFOCA ? (
        <>
          <BlurView intensity={90} tint="light" blurMethod="dimezisBlurViewSdk31Plus" blurTarget={detras} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, e.veloFino]} />
        </>
      ) : null}
      {children}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.95)" },
  velo: { backgroundColor: "rgba(255,255,255,0.62)" },
  // El tinte claro de expo-blur a 90 ya pone 70 % de blanco; con este velo quedan 75 %.
  veloFino: { backgroundColor: "rgba(255,255,255,0.16)" },
  flota: { boxShadow: "0px 12px 28px -12px rgba(30,10,40,0.26)" },
  solido: { backgroundColor: "#fff", borderColor: color.linea },
});
