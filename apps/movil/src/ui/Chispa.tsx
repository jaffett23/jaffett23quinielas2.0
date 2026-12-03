/** La Chispa: el rayo de la moneda que se gana jugando. */
import Svg, { Path } from "react-native-svg";

export function Chispa({ tono, tamano = 13 }: { tono: string; tamano?: number }) {
  return <Svg width={tamano} height={tamano} viewBox="0 0 16 16"><Path d="M9 1L3 9h4l-1 6 6-8H8l1-6z" fill={tono} /></Svg>;
}
