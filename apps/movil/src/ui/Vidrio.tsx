/** La superficie de vidrio: desenfoque real debajo y un velo blanco encima. */
import { BlurView } from "expo-blur";
import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";

type Props = { children: ReactNode; style?: ViewStyle | ViewStyle[] };

export function Vidrio({ children, style }: Props) {
  return (
    <View style={[e.caja, style]}>
      <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, e.velo]} />
      {children}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.95)" },
  velo: { backgroundColor: "rgba(255,255,255,0.62)" },
});
