/** La Chispa: la estrella de cuatro puntas de la moneda que se gana jugando. Una sola para toda la app. */
import Svg, { Path } from "react-native-svg";

export function Chispa({ tono, tamano = 13 }: { tono: string; tamano?: number }) {
  return <Svg width={tamano} height={tamano} viewBox="0 0 20 20"><Path d="M10 0c.9 5.4 4.6 9.1 10 10-5.4.9-9.1 4.6-10 10-.9-5.4-4.6-9.1-10-10C5.4 9.1 9.1 5.4 10 0z" fill={tono} /></Svg>;
}
