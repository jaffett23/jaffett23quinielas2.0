/**
 * El Blobatar de cuerpo entero, con sus accesorios puestos. Es el dibujo
 * validado en la etapa 3: gelatina con brillo, contorno oscuro, manos y pies de
 * línea. El ADN decide la cara; los accesorios se ponen y se quitan.
 * En la cabeza va una sola cosa: con corona no se pinta la gorra.
 */
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { semillaDe } from "./Blobatar";
import { adn, mezclar, silueta, TINTA_BLOB as T, type Adn } from "@jaffett23/reglas";

export type Accesorio = "gorra" | "lentes" | "marco" | "efecto" | "corona";
type Props = { usuario: string; semilla?: number | null; puestos?: readonly string[]; tamano?: number };

let serie = 0;

function Ojos({ d, y }: { d: Adn; y: number }) {
  switch (d.ojos) {
    case 0: return <><Circle cx={49} cy={y} r={4.2} fill={T} /><Circle cx={71} cy={y} r={4.2} fill={T} /></>;
    case 1: return <><Ellipse cx={49} cy={y} rx={4} ry={6} fill={T} /><Ellipse cx={71} cy={y} rx={4} ry={6} fill={T} /><Circle cx={50.3} cy={y - 2.2} r={1.5} fill="#fff" /><Circle cx={72.3} cy={y - 2.2} r={1.5} fill="#fff" /></>;
    case 2: return <Path d={`M44 ${y + 1}q5-7 10 0M66 ${y + 1}q5-7 10 0`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />;
    default: return <><Circle cx={49} cy={y} r={6} fill={T} /><Circle cx={71} cy={y} r={6} fill={T} /><Circle cx={51} cy={y - 2} r={2.2} fill="#fff" /><Circle cx={73} cy={y - 2} r={2.2} fill="#fff" /></>;
  }
}

function Boca({ d, y }: { d: Adn; y: number }) {
  switch (d.boca) {
    case 0: return <Path d={`M53 ${y}q7 7 14 0`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />;
    case 1: return <><Path d={`M53 ${y}h14a7 7 0 0 1-14 0z`} fill={T} /><Path d={`M57 ${y + 4.5}a3.500 3 0 0 1 6 0z`} fill="#FF7AB6" /></>;
    case 2: return <Path d={`M55 ${y + 2}h10`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />;
    default: return <Ellipse cx={60} cy={y + 2.5} rx={4} ry={5} fill={T} />;
  }
}

const DESTELLOS: [number, number, number][] = [[14, 26, 5], [104, 34, 4], [100, 92, 5], [18, 88, 4], [60, 8, 4.5]];
const destello = (x: number, y: number, r: number) =>
  `M${x} ${y - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z`;

export function BlobatarGrande({ usuario, semilla, puestos = [], tamano = 96 }: Props) {
  const d = adn(Math.abs(Number(semilla ?? semillaDe(usuario))));
  const f = silueta(d);
  const id = `blob${serie++}`;
  const con = (a: Accesorio) => puestos.includes(a);
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 120 120" accessible={false}>
      <Defs>
        <LinearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#5CB0FF" /><Stop offset="1" stopColor="#EF3093" /></LinearGradient>
        <RadialGradient id={`${id}g`} cx="35%" cy="28%" r="90%">
          <Stop offset="0" stopColor={mezclar(d.color, "#ffffff", 45)} /><Stop offset="0.55" stopColor={d.color} /><Stop offset="1" stopColor={mezclar(d.color, T, 80)} />
        </RadialGradient>
      </Defs>
      {con("marco") ? <Circle cx={60} cy={62} r={55} fill="none" stroke={`url(#${id}a)`} strokeWidth={5} /> : null}
      {con("efecto") ? DESTELLOS.map(([x, y, r]) => <Path key={`${x}-${y}`} d={destello(x, y, r)} fill="#EF3093" />) : null}
      <Ellipse cx={60} cy={106} rx={27} ry={4} fill={T} opacity={0.1} />
      <G>
        <Path d={`M50 ${f.fondo - 2}v5c0 5-4 6-9 6`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />
        <Path d={`M70 ${f.fondo - 2}v5c0 5 4 6 9 6`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />
        <Path d={`M${f.izq + 3} 70c-9 0-12 4-12 9`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />
        <Path d={`M${f.der - 3} 70c9 0 12 4 12 9`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />
        <Path d={f.ruta} fill={`url(#${id}g)`} stroke={T} strokeWidth={3} strokeLinejoin="round" />
        <Path d={`M${f.izq + 11} ${f.tope + 20}q3-11 15-13`} fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" opacity={0.7} />
        {d.mejillas ? <><Ellipse cx={40} cy={71} rx={5} ry={3} fill="#FF5D8F" opacity={0.35} /><Ellipse cx={80} cy={71} rx={5} ry={3} fill="#FF5D8F" opacity={0.35} /></> : null}
        <Ojos d={d} y={61} />
        <Boca d={d} y={72} />
        {con("corona") ? (
          <><Path d={`M44 ${f.tope + 4}l-3-15 9 7 10-12 10 12 9-7-3 15z`} fill="#FFC53D" stroke="#B8860B" strokeWidth={1.5} strokeLinejoin="round" /><Circle cx={60} cy={f.tope - 1} r={2.2} fill="#EF3093" /></>
        ) : con("gorra") ? (
          <><Path d={`M40 ${f.tope + 8}c0-14 9-20 20-20s20 6 20 20z`} fill="#EF3093" /><Path d={`M58 ${f.tope + 8}h34c0-5-6-8-14-8z`} fill="#C81F78" /><Circle cx={60} cy={f.tope - 12} r={2.4} fill="#C81F78" /></>
        ) : null}
        {con("lentes") ? (
          <G transform="translate(0 -2)">
            <Rect x={38} y={56} width={20} height={13} rx={5} fill={T} /><Rect x={62} y={56} width={20} height={13} rx={5} fill={T} />
            <Path d="M58 61h4" stroke={T} strokeWidth={2.5} />
            <Path d="M42 59l5 0M66 59l5 0" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
          </G>
        ) : null}
      </G>
    </Svg>
  );
}
