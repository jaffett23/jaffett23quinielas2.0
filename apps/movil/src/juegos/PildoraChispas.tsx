/** La píldora lima con la Chispa: lo que queda por ganar hoy, y lo que acabas de ganar. */
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Chispa } from "@/ui/Chispa";
import type { EstadoPremio } from "./premio";

export function ChispasHoy({ cuantas, apagada }: { cuantas: number; apagada?: boolean }) {
  return (
    <View style={[e.pildora, apagada && e.apagada]} accessible accessibilityLabel={t.hilo.chispasHoy(cuantas)} testID="hilo-hoy">
      <Chispa tono={apagada ? color.tinta3 : color.limaTinta} />
      <Text style={[e.texto, apagada && e.textoApagado]}>{t.hilo.hoy(cuantas)}</Text>
    </View>
  );
}

export function ChispasGanadas({ estado, alReintentar }: { estado: EstadoPremio; alReintentar: () => void }) {
  if (estado.cual === "nada") return null;
  const falla = estado.cual === "falla";
  return (
    <Animated.View entering={ZoomIn.springify().damping(14)} style={e.ganadas} accessibilityLiveRegion="polite">
      <Pressable disabled={!falla} onPress={alReintentar} style={[e.pildora, e.grande]} accessibilityRole={falla ? "button" : "text"} accessibilityLabel={falla ? t.hilo.reintentar : t.hilo.chispasGanadas(estado.chispas)} testID="hilo-ganadas">
        <Chispa tono={color.limaTinta} tamano={16} />
        <Text style={[e.texto, e.textoGrande]}>{falla ? t.hilo.reintentar : `+${estado.chispas}`}</Text>
      </Pressable>
    </Animated.View>
  );
}

const e = StyleSheet.create({
  pildora: { flexDirection: "row", alignItems: "center", gap: 5, height: 28, paddingHorizontal: 10, borderRadius: radio.pildora, backgroundColor: color.lima },
  apagada: { backgroundColor: color.velo },
  texto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  textoApagado: { color: color.tinta2 },
  ganadas: { marginTop: 10 },
  grande: { height: 36, paddingHorizontal: 14 },
  textoGrande: { fontSize: 18 },
});
