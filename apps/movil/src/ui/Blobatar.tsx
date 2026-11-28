/**
 * El Blobatar en chico: silueta, color, ojos y boca salen de un número por
 * usuario y no cambian. La cuenta de la IA lleva al robot. Es la versión de
 * lista; la grande, con accesorios, llega con la pantalla «Yo».
 */
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { color } from "@/tema";

const TONOS = ["#D8FF5E", "#EF3093", "#5CB0FF", "#FFB23E", "#8E7CFF", "#3ED6A6", "#FF7A6B", "#1F86EA", "#F5D547", "#C56BFF", "#56C8E8", "#FF9BD0"];
const SILUETAS = [
  "M12 3.5c4.7 0 8 3 8 7.6 0 5.2-3.2 9.4-8 9.4s-8-4.2-8-9.4c0-4.6 3.3-7.6 8-7.6z",
  "M12 3c5 0 8.5 3.4 8.2 8.3-.3 4.9-3 9.2-8.2 9.2s-7.9-4.3-8.2-9.2C3.5 6.4 7 3 12 3z",
  "M12 4c4.4-.4 8.4 2.6 8.4 7.4 0 5-3.6 9.1-8.4 9.1s-8.4-4.1-8.4-9.1C3.6 6.6 7.6 3.6 12 4z",
];
const BOCAS = ["M9.8 14.8c1.3 1 3.1 1 4.4 0", "M10 15h4", "M9.8 14.6c1.2 1.6 3.2 1.6 4.4 0z"];

/** Un número estable a partir del usuario, para quien aún no tiene semilla guardada. */
export function semillaDe(usuario: string): number {
  let h = 2166136261;
  for (let i = 0; i < usuario.length; i++) h = Math.imul(h ^ usuario.charCodeAt(i), 16777619);
  return h >>> 0;
}

type Props = { usuario: string; semilla?: number | null; esIa?: boolean; tamano?: number };

export function Blobatar({ usuario, semilla, esIa, tamano = 24 }: Props) {
  if (esIa) {
    return (
      <Svg width={tamano} height={tamano} viewBox="0 0 24 24">
        <Rect x={3.5} y={7.5} width={17} height={12.5} rx={5} fill={color.lima} stroke={color.tinta} strokeWidth={1.3} />
        <Circle cx={9} cy={13.5} r={1.5} fill={color.tinta} /><Circle cx={15} cy={13.5} r={1.5} fill={color.tinta} />
        <Path d="M12 7.5V5" stroke={color.tinta} strokeWidth={1.3} strokeLinecap="round" /><Circle cx={12} cy={3.8} r={1.7} fill={color.magenta} />
      </Svg>
    );
  }
  const n = Math.abs(Number(semilla ?? semillaDe(usuario)));
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24">
      <Path d={SILUETAS[n % SILUETAS.length]} fill={TONOS[Math.floor(n / 3) % TONOS.length]} stroke={color.tinta} strokeWidth={1.3} />
      <Circle cx={9.3} cy={11} r={1.35} fill={color.tinta} /><Circle cx={14.7} cy={11} r={1.35} fill={color.tinta} />
      <Path d={BOCAS[Math.floor(n / 36) % BOCAS.length]} fill="none" stroke={color.tinta} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
