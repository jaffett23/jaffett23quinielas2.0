/** Quinielas · Último en pie · Fantasy, con el número de lo que cierra pronto en cada uno. */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { asentar, color, fuente, radio } from "@/tema";
import { Vidrio } from "@/ui/Vidrio";

export type Juego = "quiniela" | "uep" | "fantasy";
type Opcion = { valor: Juego; rotulo: string; cuenta?: number; apagada?: boolean };

export function SelectorJuego({ opciones, valor, alCambiar }: { opciones: Opcion[]; valor: Juego; alCambiar: (v: Juego) => void }) {
  const [ancho, setAncho] = useState(0);
  const tramo = ancho > 0 ? (ancho - 8) / opciones.length : 0;
  const x = useSharedValue(0);
  const indice = Math.max(0, opciones.findIndex((o) => o.valor === valor));
  useEffect(() => { x.value = withSpring(indice * tramo, asentar); }, [indice, tramo, x]);
  const cursor = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Vidrio style={e.caja}>
      <View style={e.fila} onLayout={(ev) => setAncho(ev.nativeEvent.layout.width)} accessibilityRole="tablist">
        {tramo > 0 && <Animated.View style={[e.cursor, { width: tramo }, cursor]} />}
        {opciones.map((o) => (
          <Pressable key={o.valor} style={e.opcion} onPress={() => alCambiar(o.valor)} accessibilityRole="tab" accessibilityState={{ selected: o.valor === valor }} testID={`juego-${o.valor}`}>
            <Text style={[e.texto, o.valor === valor && e.activo, o.apagada && e.apagada]} numberOfLines={1}>{o.rotulo}</Text>
            {!!o.cuenta && (
              <View style={e.cuenta} accessibilityLabel={String(o.cuenta)}><Text style={e.cuentaTexto}>{o.cuenta}</Text></View>
            )}
          </Pressable>
        ))}
      </View>
    </Vidrio>
  );
}

const e = StyleSheet.create({
  caja: { borderRadius: radio.pildora },
  fila: { flexDirection: "row", padding: 4 },
  cursor: { position: "absolute", top: 4, left: 4, height: 34, borderRadius: radio.pildora, backgroundColor: "#fff", shadowColor: "#1E0A32", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  opcion: { flex: 1, height: 34, alignItems: "center", justifyContent: "center" },
  texto: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  activo: { color: color.tinta },
  apagada: { opacity: 0.5 },
  cuenta: { position: "absolute", top: -4, right: 4, minWidth: 17, height: 17, paddingHorizontal: 5, borderRadius: 9, backgroundColor: color.magenta, alignItems: "center", justifyContent: "center" },
  cuentaTexto: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: "#fff" },
});
