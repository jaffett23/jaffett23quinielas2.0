/**
 * Coin, la moneda de pago: un disco dorado con canto y la Chispa calada en el centro (artefacto
 * 44, moneda B, elegida el 7 de diciembre de 2026). Forma distinta de la Chispa a propósito: son
 * dos monedas distintas y se tienen que distinguir sin depender del color.
 */
import { useId } from "react";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { color } from "@/tema";

const ESTRELLA = "M10 0c.9 5.4 4.6 9.1 10 10-5.4.9-9.1 4.6-10 10-.9-5.4-4.6-9.1-10-10C5.4 9.1 9.1 5.4 10 0z";

export function Coin({ tamano = 14 }: { tamano?: number }) {
  const id = `coin${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={color.oroClaro} />
          <Stop offset="0.55" stopColor={color.oro} />
          <Stop offset="1" stopColor="#D98A00" />
        </LinearGradient>
      </Defs>
      <Circle cx={12} cy={12} r={11} fill={`url(#${id})`} stroke={color.oroCanto} strokeWidth={1} />
      <Circle cx={12} cy={12} r={8.4} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} />
      <Path transform="translate(6.5 6.5) scale(.55)" d={ESTRELLA} fill={color.oroTinta} />
    </Svg>
  );
}

/** El corazón de Último en pie, para las piezas de Coin (el de las vidas vive en Corazones). */
export const CORAZON = "M12 20.5S3.5 15.5 3.5 9.3A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 8.5 2.8c0 6.2-8.5 11.2-8.5 11.2z";

export function Corazon({ tamano = 18, tinta = color.azul, mas = false }: { tamano?: number; tinta?: string; mas?: boolean }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {mas ? (
        <>
          <Path d={CORAZON} fill={color.azulVelo} stroke={tinta} strokeWidth={1.8} strokeDasharray="2.6 2.2" />
          <Path d="M12 9.6v6M9 12.6h6" stroke={tinta} strokeWidth={1.8} strokeLinecap="round" />
        </>
      ) : <Path d={CORAZON} fill={tinta} stroke={tinta} strokeWidth={1.8} />}
    </Svg>
  );
}
