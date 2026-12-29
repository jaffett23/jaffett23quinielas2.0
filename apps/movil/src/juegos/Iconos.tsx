import Svg, { Circle, Path } from "react-native-svg";
import { color } from "@/tema";

type Nombre = "cerrar" | "menos" | "mas";
export function Icono({ cual, tamano = 20, tinta = color.tinta }: { cual: Nombre; tamano?: number; tinta?: string }) {
  const d = { cerrar: "M5 5l14 14M19 5L5 19", menos: "M5 12h14", mas: "M5 12h14M12 5v14" }[cual];
  return <Svg width={tamano} height={tamano} viewBox="0 0 24 24"><Path d={d} stroke={tinta} strokeWidth={2.4} strokeLinecap="round" fill="none" /></Svg>;
}

/** El robot de frente, para el botón que lo mete o lo saca. Apagado, en gris. */
export function RobotChico({ activo, tamano = 32 }: { activo: boolean; tamano?: number }) {
  const c = activo ? [color.pronosCasco, color.magenta, color.pronosPantalla, color.pronosOjos] : [color.tinta3, color.punteado, color.tinta2, color.punteado];
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 32 32" opacity={activo ? 1 : 0.55}>
      <Path d="M16 7V3" stroke={color.tinta3} strokeWidth={1.6} /><Circle cx={16} cy={3} r={2} fill={c[1]} />
      <Path d="M5 13h22a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3z" fill={c[1]} />
      <Path d="M11 7h10a7 7 0 0 1 7 7v6a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7v-6a7 7 0 0 1 7-7z" fill={c[0]} />
      <Path d="M11.500 9.500h9a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5v-5a5 5 0 0 1 5-5z" fill={c[2]} />
      <Path d="M12 14v4M20 14v4M13 21h6" stroke={c[3]} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
