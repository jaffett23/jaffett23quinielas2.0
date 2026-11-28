/** Los puntos de un partido: gris con 0, azul con 1 o 2, magenta con los 3. */
import { StyleSheet, Text, View } from "react-native";
import { color, fuente, radio } from "@/tema";

export function Puntos({ puntos, provisional }: { puntos: number; provisional?: boolean }) {
  const lleno = puntos >= 3, algo = puntos > 0 && !lleno;
  return (
    <View style={[e.chip, algo && e.algo, lleno && e.lleno, provisional && e.provisional]} accessibilityLabel={`${puntos}`}>
      <Text style={[e.texto, algo && e.textoAlgo, lleno && e.textoLleno]}>+{puntos}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  chip: { minWidth: 28, height: 19, paddingHorizontal: 6, borderRadius: radio.pildora, alignItems: "center", justifyContent: "center", backgroundColor: color.velo },
  algo: { backgroundColor: "#E1EEFC" },
  lleno: { backgroundColor: color.magenta },
  provisional: { opacity: 0.6 },
  texto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta2, fontVariant: ["tabular-nums"] },
  textoAlgo: { color: "#0F5FAE" },
  textoLleno: { color: "#fff" },
});
