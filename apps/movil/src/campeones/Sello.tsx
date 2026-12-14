/**
 * El sello del campeón (D2 · A, 14 dic 2026): una píldora dorada bajo el nombre, en todas las
 * tablas del torneo siguiente. El oro de campeones solo vive aquí, en el Telón, en el salón y
 * en la vitrina (D7).
 */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";

/** Una copa sencilla, de trazo: sirve a la píldora, a la vitrina y al salón. */
export function Copa({ tamano = 12, tinta = color.campeonTinta }: { tamano?: number; tinta?: string }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" fill="none" stroke={tinta} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      <Path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 4M17 6h2.5a2.5 2.5 0 0 1-2.6 4M12 14v4M8 20h8" />
    </Svg>
  );
}

export function Sello({ chico }: { chico?: boolean }) {
  return (
    <View style={[e.sello, chico && e.chico]} accessibilityLabel={t.campeones.campeon} testID="sello-campeon">
      <Copa tamano={chico ? 9 : 10} />
      <Text style={[e.texto, chico && e.textoChico]} numberOfLines={1}>{t.campeones.campeon}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  sello: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: radio.pildora, backgroundColor: color.campeon },
  chico: { paddingHorizontal: 5, paddingVertical: 0.5, gap: 2 },
  texto: { fontFamily: fuente.textoNegro, fontSize: 10, color: color.campeonTinta, letterSpacing: 0.1 },
  textoChico: { fontSize: 9 },
});
