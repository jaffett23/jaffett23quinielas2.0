/**
 * Las ocho portadas de la casa (031): dibujos nuestros, sin escudos ni logotipos, que
 * quien administra pone al instante y sin revisión. Están dibujadas a 16:9 (160 × 90)
 * y se recortan solas al centro cuando el lugar es cuadrado.
 * Las claves son las del `check` de `grupos.portada`: una nueva se agrega en los dos lados.
 */
import { StyleSheet } from "react-native";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";
import { fuente } from "@/tema";

export const PORTADAS = ["cancha", "confeti", "rayas", "veintitres", "puntos", "ondas", "casco", "yardas"] as const;
export type Portada = (typeof PORTADAS)[number];
export const esPortada = (v: string | null | undefined): v is Portada => !!v && (PORTADAS as readonly string[]).includes(v);

/** El color de fondo de cada una: lo que se ve mientras el SVG pinta, y el tono del texto encima. */
export const FONDO_PORTADA: Record<Portada, string> = {
  cancha: "#2E8B57", confeti: "#EF3093", rayas: "#1F86EA", veintitres: "#0C0B12",
  puntos: "#D8FF5E", ondas: "#7A3FD1", casco: "#F5A524", yardas: "#0E3B2E",
};

function Dibujo({ clave }: { clave: Portada }) {
  switch (clave) {
    case "cancha":
      return (
        <G>
          <Rect width={160} height={90} fill="#2E8B57" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Rect key={i} x={i * 20} width={10} height={90} fill="#fff" opacity={0.05} />)}
          <Path d="M80 0v90M0 2h160M0 88h160" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.6} />
          <Circle cx={80} cy={45} r={14} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.6} />
          <Circle cx={80} cy={45} r={1.8} fill="#fff" fillOpacity={0.7} />
          <Path d="M0 25h18v40H0M160 25h-18v40h18" fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.6} />
        </G>
      );
    case "confeti":
      return (
        <G>
          <Rect width={160} height={90} fill="#EF3093" />
          {[[16, 14, "#fff", 0], [44, 66, "#D8FF5E", 30], [70, 22, "#5CB0FF", -20], [98, 58, "#fff", 50], [126, 18, "#D8FF5E", 10], [140, 70, "#fff", -35], [30, 40, "#5CB0FF", 60], [112, 36, "#fff", -60], [84, 78, "#D8FF5E", 15], [56, 8, "#fff", 40]]
            .map(([x, y, c, r], i) => <Rect key={i} x={x as number} y={y as number} width={9} height={3.4} rx={1.7} fill={c as string} transform={`rotate(${r} ${(x as number) + 4.5} ${(y as number) + 1.7})`} />)}
          {[[24, 72], [60, 50], [92, 12], [134, 46], [150, 8], [8, 58]].map(([x, y], i) => <Circle key={`c${i}`} cx={x} cy={y} r={2.4} fill="#fff" fillOpacity={0.9} />)}
        </G>
      );
    case "rayas":
      return (
        <G>
          <Rect width={160} height={90} fill="#1F86EA" />
          {[-60, -20, 20, 60, 100, 140].map((x) => <Path key={x} d={`M${x} 90 L${x + 90} 0`} stroke="#5CB0FF" strokeWidth={14} />)}
        </G>
      );
    case "veintitres":
      return (
        <G>
          <Rect width={160} height={90} fill="#0C0B12" />
          <Circle cx={80} cy={45} r={34} fill="#EF3093" opacity={0.16} />
          <SvgText x={80} y={60} textAnchor="middle" fontFamily={fuente.titulo} fontSize={44} fill="#EF3093" letterSpacing={-2}>23</SvgText>
        </G>
      );
    case "puntos":
      return (
        <G>
          <Rect width={160} height={90} fill="#D8FF5E" />
          {Array.from({ length: 6 }, (_, f) => Array.from({ length: 10 }, (__, c) => (
            <Circle key={`${f}-${c}`} cx={c * 17 + (f % 2 ? 8.5 : 0) + 4} cy={f * 16 + 6} r={3.4} fill="#24330A" fillOpacity={0.16} />
          )))}
        </G>
      );
    case "ondas":
      return (
        <G>
          <Rect width={160} height={90} fill="#7A3FD1" />
          <Path d="M0 54 Q20 42 40 54 T80 54 T120 54 T160 54 V90 H0Z" fill="#9C6BE8" />
          <Path d="M0 66 Q20 55 40 66 T80 66 T120 66 T160 66 V90 H0Z" fill="#B794F0" />
          <Path d="M0 78 Q20 69 40 78 T80 78 T120 78 T160 78 V90 H0Z" fill="#D4BEF7" />
        </G>
      );
    case "casco":
      return (
        <G>
          <Rect width={160} height={90} fill="#F5A524" />
          <Path d="M52 66 Q50 26 84 22 Q112 22 114 50 L114 62 L96 62 L92 52 L72 52 L70 66 Z" fill="#fff" fillOpacity={0.92} />
          <Path d="M92 40h28M104 40v22" stroke="#0C0B12" strokeWidth={3.2} strokeLinecap="round" />
          <Path d="M70 24 Q84 18 98 26" stroke="#F5A524" strokeWidth={5} fill="none" />
        </G>
      );
    case "yardas":
      return (
        <G>
          <Rect width={160} height={90} fill="#0E3B2E" />
          {[20, 40, 60, 80, 100, 120, 140].map((x) => <Path key={x} d={`M${x} 0v90`} stroke="#fff" strokeOpacity={x === 80 ? 0.5 : 0.22} strokeWidth={1.4} />)}
          {[30, 50, 70, 90, 110, 130].map((x) => <Path key={`m${x}`} d={`M${x} 6v5M${x} 79v5`} stroke="#fff" strokeOpacity={0.35} strokeWidth={1.2} />)}
          <SvgText x={60} y={50} textAnchor="middle" fontFamily={fuente.titulo} fontSize={11} fill="#fff" fillOpacity={0.45}>30</SvgText>
          <SvgText x={100} y={50} textAnchor="middle" fontFamily={fuente.titulo} fontSize={11} fill="#fff" fillOpacity={0.45}>30</SvgText>
        </G>
      );
  }
}

/** La portada de la casa, llenando su caja: ancha o cuadrada, siempre recortada al centro. */
export function PortadaCasa({ clave }: { clave: Portada }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
      <Dibujo clave={clave} />
    </Svg>
  );
}
