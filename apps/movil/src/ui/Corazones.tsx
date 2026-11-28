/**
 * Las vidas de Último en pie. Las cinco de la temporada son rojas y las compradas,
 * azules, después de ellas. Se llenan de izquierda a derecha, así que la primera
 * vida que se pierde es la última comprada.
 */
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { color } from "@/tema";

const CORAZON = "M12 20.5S3.5 15.5 3.5 9.3A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 8.5 2.8c0 6.2-8.5 11.2-8.5 11.2z";
const VACIO = "#C9C5D0";
export const VIDAS_DE_TEMPORADA = 5;

type Props = { vidas: number; compradas?: number; tamano?: number };

export function Corazones({ vidas, compradas = 0, tamano = 17 }: Props) {
  const total = VIDAS_DE_TEMPORADA + compradas;
  return (
    <View style={{ flexDirection: "row", gap: 2 }} accessibilityRole="image" accessibilityLabel={`${vidas}/${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const tinta = i < VIDAS_DE_TEMPORADA ? color.rojo : color.azul;
        const llena = i < vidas;
        return (
          <Svg key={i} width={tamano} height={tamano} viewBox="0 0 24 24" testID={llena ? (i < VIDAS_DE_TEMPORADA ? "vida-roja" : "vida-azul") : "vida-vacia"}>
            <Path d={CORAZON} fill={llena ? tinta : "none"} stroke={llena ? tinta : VACIO} strokeWidth={1.8} />
          </Svg>
        );
      })}
    </View>
  );
}
