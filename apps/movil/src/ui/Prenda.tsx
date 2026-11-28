/**
 * Cómo se reconoce a un equipo sin su escudo: jersey en el futbol, casco en la NFL,
 * con sus dos colores y su patrón. Decidido en la Etapa 3 (concepto Prenda).
 */
import Svg, { ClipPath, Circle, Defs, G, Path, Rect } from "react-native-svg";

export type Patron = "liso" | "rayas" | "aros" | "banda" | "mitades" | "chevron";
type Props = { deporte: string; c1?: string | null; c2?: string | null; patron?: string | null; tamano?: number };

const JERSEY = "M11 4L3.5 8l2.7 6.3 3.3-1.3V28h13V13l3.3 1.3L28.5 8 21 4c-.9 2.1-2.7 3.1-5 3.1S11.9 6.1 11 4z";
const MANGAS = "M3.5 8l2.7 6.3 3.3-1.3V8.2L11 4zM28.5 8l-2.7 6.3-3.3-1.3V8.2L21 4z";
const CASCO = {
  shell: "M4.2 19.6L3.4 15.2C3.1 12.2 4.6 9 7.8 7.1 10 5.8 12.6 5.4 15.2 5.6c4 .3 6.9 2.4 8.4 5.8.3.6-.1 1.3-.8 1.4l-3.4.5c-.7.1-1.2.7-1.2 1.4L18 17.5c0 .7.5 1.3 1.2 1.5l3.2.8c.7.2 1.1.8.9 1.5l-.9 3.1c-.4 1.2-1.5 1.9-2.8 1.9h-5c-1.4 0-2.6-.7-3.3-1.9L9.8 21.9c-.4-.7-1.1-1.1-1.9-1.1l-2.5-.1c-.7 0-1.1-.5-1.2-1.1z",
  stripe: "M4.2 19.6L3.4 15.2C3.1 12.2 4.6 9 7.8 7.1 10 5.8 12.6 5.4 15.2 5.6c4 .3 6.9 2.4 8.4 5.8.3.6-.1 1.3-.8 1.4l-1.8.3c-1.2-3.2-3.4-4.8-6.1-5-3.7-.2-7.1 1.5-8.5 4.9-.6 1.5-.6 3-.3 4.7l.6 3h-1.3c-.7 0-1.1-.5-1.2-1.1z",
  facemask: "M18.8 15.3h8c.9 0 1.4.7 1.2 1.6l-1.2 6.4c-.2.7-.8 1.2-1.6 1.2h-4.6M21.4 19.9h6",
};

function patron(tipo: string | null | undefined, c2: string) {
  switch (tipo) {
    case "rayas": return <Path d="M9.5 0v32M16 0v32M22.5 0v32" stroke={c2} strokeWidth={3.4} />;
    case "aros": return <Path d="M0 12h32M0 18.5h32M0 25h32" stroke={c2} strokeWidth={3.2} />;
    case "banda": return <Path d="M3 30L29 4" stroke={c2} strokeWidth={6.5} />;
    case "mitades": return <Rect x={16} width={16} height={32} fill={c2} />;
    case "chevron": return <Path d="M3 7.5l13 12 13-12" stroke={c2} strokeWidth={5} fill="none" />;
    default: return <Path d={MANGAS} fill={c2} />;
  }
}

let serie = 0;

export function Prenda({ deporte, c1, c2, patron: tipo, tamano = 24 }: Props) {
  const uno = c1 ?? "#B9B3C2", dos = c2 ?? "#FFFFFF";
  if (deporte === "americano") {
    return (
      <Svg width={tamano} height={tamano} viewBox="0 0 32 32">
        <Path d={CASCO.shell} fill={uno} />
        <Path d={CASCO.stripe} fill={dos} />
        <Circle cx={14.2} cy={20.2} r={1.35} fill={dos} />
        <Path d={CASCO.shell} fill="none" stroke="#000" strokeOpacity={0.2} />
        <Path d={CASCO.facemask} fill="none" stroke="#6B6B76" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  const id = `j${serie++}`;
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 32 32">
      <Defs><ClipPath id={id}><Path d={JERSEY} /></ClipPath></Defs>
      <G clipPath={`url(#${id})`}><Rect width={32} height={32} fill={uno} />{patron(tipo, dos)}</G>
      <Path d={JERSEY} fill="none" stroke="rgba(10,0,20,0.22)" strokeWidth={1} />
    </Svg>
  );
}
