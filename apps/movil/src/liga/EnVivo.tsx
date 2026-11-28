/** El minuto de un partido en juego, con el punto que late. */
import { traducirReloj } from "@jaffett23/reglas";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { color, fuente } from "@/tema";
import { idioma, t } from "@/textos";

export function EnVivo({ minuto }: { minuto: string | null }) {
  const quieto = useReducedMotion();
  const luz = useSharedValue(1);
  useEffect(() => { if (!quieto) luz.value = withRepeat(withTiming(0.25, { duration: 800 }), -1, true); }, [quieto, luz]);
  const punto = useAnimatedStyle(() => ({ opacity: luz.value }));
  return (
    <View style={e.fila}>
      <Animated.View style={[e.punto, punto]} />
      <Text style={e.texto}>{(idioma === "es" ? traducirReloj(minuto) : minuto) ?? t.liga.enJuego}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", gap: 4 },
  punto: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.magenta },
  texto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.magentaTinta, fontVariant: ["tabular-nums"] },
});
