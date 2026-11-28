/** Selector de dos opciones, con la píldora que se desliza. */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { asentar, color, fuente, radio } from "@/tema";

type Props<T extends string> = { opciones: readonly [T, string][]; valor: T; alCambiar: (v: T) => void };

export function Segmento<T extends string>({ opciones, valor, alCambiar }: Props<T>) {
  const [ancho, setAncho] = useState(0);
  const indice = Math.max(0, opciones.findIndex(([v]) => v === valor));
  const x = useSharedValue(0);
  const tramo = ancho > 0 ? (ancho - 8) / opciones.length : 0;
  useEffect(() => { x.value = withSpring(indice * tramo, asentar); }, [indice, tramo, x]);
  const cursor = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={e.caja} onLayout={(ev) => setAncho(ev.nativeEvent.layout.width)} accessibilityRole="tablist">
      {tramo > 0 && <Animated.View style={[e.cursor, { width: tramo }, cursor]} />}
      {opciones.map(([v, rotulo]) => (
        <Pressable key={v} style={e.opcion} onPress={() => alCambiar(v)} accessibilityRole="tab" accessibilityState={{ selected: v === valor }} testID={`segmento-${v}`}>
          <Text style={[e.texto, v === valor && e.activo]}>{rotulo}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { flexDirection: "row", padding: 4, borderRadius: radio.pildora, backgroundColor: color.velo },
  cursor: { position: "absolute", top: 4, left: 4, height: 36, borderRadius: radio.pildora, backgroundColor: "#fff", shadowColor: "#1E0A32", shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  opcion: { flex: 1, height: 36, alignItems: "center", justifyContent: "center" },
  texto: { fontFamily: fuente.textoFuerte, fontSize: 13.5, color: color.tinta2 },
  activo: { color: color.tinta },
});
