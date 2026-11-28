/** La casilla y el interruptor. */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, withSpring } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { color, fuente, gelatina } from "@/tema";

type Props = { marcada: boolean; alCambiar: (v: boolean) => void; children: ReactNode; testID?: string };

export function Casilla({ marcada, alCambiar, children, testID }: Props) {
  return (
    <Pressable style={e.fila} onPress={() => alCambiar(!marcada)} accessibilityRole="checkbox" accessibilityState={{ checked: marcada }} hitSlop={6} testID={testID}>
      <View style={[e.casilla, marcada && e.casillaPuesta]}>
        {marcada && (
          <Svg width={12} height={12} viewBox="0 0 16 16" fill="none">
            <Path d="M3 8.5l3.2 3L13 4.5" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        )}
      </View>
      <Text style={e.texto}>{children}</Text>
    </Pressable>
  );
}

export function Interruptor({ marcada, alCambiar, children, testID }: Props) {
  const x = useDerivedValue(() => withSpring(marcada ? 16 : 0, gelatina));
  const perilla = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Pressable style={e.fila} onPress={() => alCambiar(!marcada)} accessibilityRole="switch" accessibilityState={{ checked: marcada }} hitSlop={6} testID={testID}>
      <View style={[e.riel, marcada && e.rielPuesto]}>
        <Animated.View style={[e.perilla, perilla]} />
      </View>
      <Text style={e.texto}>{children}</Text>
    </Pressable>
  );
}

const e = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", gap: 10 },
  casilla: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: "rgba(20,10,40,0.3)", backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  casillaPuesta: { backgroundColor: color.magenta, borderColor: color.magenta },
  riel: { width: 42, height: 26, borderRadius: 13, backgroundColor: "rgba(20,10,40,0.16)", padding: 3 },
  rielPuesto: { backgroundColor: color.magenta },
  perilla: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  texto: { flex: 1, fontFamily: fuente.texto, fontSize: 14, color: color.tinta },
});
