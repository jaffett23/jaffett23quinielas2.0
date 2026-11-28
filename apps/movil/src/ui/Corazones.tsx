/** Las vidas de Último en pie: corazones rojos, vacíos los perdidos. */
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { color } from "@/tema";

const CORAZON = "M12 20.5S3.5 15.5 3.5 9.3A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 8.5 2.8c0 6.2-8.5 11.2-8.5 11.2z";

export function Corazones({ vidas, total = 5, tamano = 17 }: { vidas: number; total?: number; tamano?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }} accessibilityRole="image" accessibilityLabel={`${vidas}/${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <Svg key={i} width={tamano} height={tamano} viewBox="0 0 24 24">
          <Path d={CORAZON} fill={i < vidas ? color.rojo : "none"} stroke={i < vidas ? color.rojo : "#C9C5D0"} strokeWidth={1.8} />
        </Svg>
      ))}
    </View>
  );
}
