/** El anillo de avance: de hielo a magenta, sobre un riel gris. */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { color, fuente } from "@/tema";

type Props = { hechos: number; total: number; tamano?: number };

export function Aro({ hechos, total, tamano = 46 }: Props) {
  const grosor = Math.max(4, tamano * 0.1);
  const r = (tamano - grosor) / 2;
  const vuelta = 2 * Math.PI * r;
  const parte = total > 0 ? Math.min(1, hechos / total) : 0;
  return (
    <View style={{ width: tamano, height: tamano }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: hechos }}>
      <Svg width={tamano} height={tamano}>
        <Defs>
          <LinearGradient id="aro" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color.hielo} />
            <Stop offset="1" stopColor={color.magenta} />
          </LinearGradient>
        </Defs>
        <Circle cx={tamano / 2} cy={tamano / 2} r={r} stroke="rgba(20,10,40,0.08)" strokeWidth={grosor} fill="none" />
        {parte > 0 && (
          <Circle cx={tamano / 2} cy={tamano / 2} r={r} stroke="url(#aro)" strokeWidth={grosor} fill="none" strokeLinecap="round"
            strokeDasharray={`${vuelta * parte} ${vuelta}`} transform={`rotate(-90 ${tamano / 2} ${tamano / 2})`} />
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, e.centro]}>
        <Text style={[e.cifra, { fontSize: tamano * (hechos >= 10 && total >= 10 ? 0.23 : 0.27) }]}>{total > 0 ? `${hechos}/${total}` : "—"}</Text>
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  centro: { alignItems: "center", justifyContent: "center" },
  cifra: { fontFamily: fuente.titulo, color: color.tinta, letterSpacing: -0.4, fontVariant: ["tabular-nums"] },
});
