/** La luz de color detrás del vidrio: magenta arriba a la izquierda, hielo abajo a la derecha. */
import { StyleSheet } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { color } from "@/tema";

export function Luces() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <RadialGradient id="luz-magenta" cx="12%" cy="10%" rx="70%" ry="45%">
          <Stop offset="0" stopColor={color.magenta} stopOpacity={0.3} />
          <Stop offset="1" stopColor={color.magenta} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="luz-hielo" cx="95%" cy="80%" rx="75%" ry="50%">
          <Stop offset="0" stopColor={color.hielo} stopOpacity={0.34} />
          <Stop offset="1" stopColor={color.hielo} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#luz-magenta)" />
      <Rect width="100%" height="100%" fill="url(#luz-hielo)" />
    </Svg>
  );
}
