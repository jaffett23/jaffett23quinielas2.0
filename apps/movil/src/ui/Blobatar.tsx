/**
 * El Blobatar. Un solo dibujo para toda la app: el de cuerpo entero (manos, pies
 * y sombra) y el de lista, que es el mismo recortado al cuerpo. Silueta, color,
 * ojos y boca salen del ADN de cada quien y no cambian; los accesorios se ponen.
 * La cuenta de la IA lleva al robot.
 *
 * Se mueve en todos lados: tiembla como gelatina a su propio ritmo, y el grande
 * además parpadea. El temblor es una transformación del contenedor (no vuelve a
 * dibujar el SVG) y corre fuera del hilo de JavaScript. Con «reducir movimiento»
 * se queda quieto.
 *
 * Los accesorios de los demás los trae `usePuestos`; los míos puede pasarlos la
 * pantalla con `puestos`. Su dibujo es el catálogo de packages/reglas/src/accesorios.ts,
 * más las piezas que nacen en el panel (ui/piezas.ts, 078).
 */
import { adn, CAJA_CHICA, CAJA_ENTERA, capasDeAccesorios, mezclar, silueta, TINTA_BLOB as T, type Adn } from "@jaffett23/reglas";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useMemo } from "react";
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop, SvgXml } from "react-native-svg";
import { color } from "@/tema";
import { useExtras } from "./piezas";
import { usePuestos } from "./puestos";

/** Un número estable a partir del usuario, para quien aún no tiene semilla guardada. */
export function semillaDe(usuario: string): number {
  let h = 2166136261;
  for (let i = 0; i < usuario.length; i++) h = Math.imul(h ^ usuario.charCodeAt(i), 16777619);
  return h >>> 0;
}

type Props = { usuario: string; semilla?: number | null; esIa?: boolean; tamano?: number; puestos?: readonly string[]; quieto?: boolean };

// ── El movimiento ──────────────────────────────────────────────────────────
const GELATINA = { "0%": { transform: [{ scaleX: 1 }, { scaleY: 1 }] }, "35%": { transform: [{ scaleX: 1.035 }, { scaleY: 0.965 }] }, "70%": { transform: [{ scaleX: 0.975 }, { scaleY: 1.025 }] }, "100%": { transform: [{ scaleX: 1 }, { scaleY: 1 }] } };
const PARPADEO = { "0%": { transform: [{ scaleY: 1 }] }, "93%": { transform: [{ scaleY: 1 }] }, "96.5%": { transform: [{ scaleY: 0.08 }] }, "100%": { transform: [{ scaleY: 1 }] } };

/** Reanimated pide el tiempo como `${number}s`; `toFixed` devuelve texto, así que se regresa a número antes de armarlo. */
const segundos = (s: number) => `${Number(s.toFixed(2))}s` as const;

/** Cada quien empieza en un punto distinto del ciclo: una lista no tiembla al unísono. */
const desfase = (n: number, s: number) => segundos(-((n % 997) / 997) * s);

function Gelatina({ n, ritmo, quieto, tamano, children }: { n: number; ritmo: number; quieto: boolean; tamano: number; children: ReactNode }) {
  if (quieto) return <View style={{ width: tamano, height: tamano }}>{children}</View>;
  return (
    <Animated.View style={{ width: tamano, height: tamano, transformOrigin: "50% 92%", animationName: GELATINA, animationDuration: segundos(ritmo), animationDelay: desfase(n, ritmo), animationIterationCount: "infinite", animationTimingFunction: "ease-in-out" }}>
      {children}
    </Animated.View>
  );
}

// ── El dibujo ──────────────────────────────────────────────────────────────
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
let serie = 0;
/** El de lista se recorta al cuerpo: cabe lo de la cabeza arriba y no se pierde la cara en 24 px. */
const ENTERO = CAJA_ENTERA, RECORTE = CAJA_CHICA;

function Robot({ tamano }: { tamano: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24">
      <Rect x={3.5} y={7.5} width={17} height={12.5} rx={5} fill={color.lima} stroke={color.tinta} strokeWidth={1.3} />
      <Circle cx={9} cy={13.5} r={1.5} fill={color.tinta} /><Circle cx={15} cy={13.5} r={1.5} fill={color.tinta} />
      <Path d="M12 7.5V5" stroke={color.tinta} strokeWidth={1.3} strokeLinecap="round" /><Circle cx={12} cy={3.8} r={1.7} fill={color.magenta} />
    </Svg>
  );
}

function Figura({ usuario, semilla, puestos, tamano, entero, quieto }: { usuario: string; semilla?: number | null; puestos: readonly string[]; tamano: number; entero: boolean; quieto: boolean }) {
  const n = Math.abs(Number(semilla ?? semillaDe(usuario)));
  const d = adn(n), f = silueta(d);
  const id = `blob${serie++}`;
  // Los accesorios son texto SVG del catálogo (packages/reglas/src/accesorios.ts): una capa detrás del cuerpo y otra delante.
  const llave = puestos.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // Las piezas del panel (078) llegan aparte: cuando llegan, se vuelve a dibujar.
  const extras = useExtras();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const capas = useMemo(() => capasDeAccesorios(f, puestos, !entero, extras), [n, llave, entero, extras]);
  const caja = entero ? ENTERO : RECORTE, trazo = entero ? 3 : 4;
  // El grande parpadea: los ojos van en su propia capa, debajo de lo que se lleva en la cara.
  const parpadea = entero && !quieto;
  const capa = (xml: string) => (xml ? <View pointerEvents="none" style={StyleSheet.absoluteFill}><SvgXml xml={xml} width={tamano} height={tamano} /></View> : null);
  return (
    <Gelatina n={n} ritmo={d.ritmo} quieto={quieto} tamano={tamano}>
      {capa(capas.detras)}
      <View style={StyleSheet.absoluteFill}>
        <Svg width={tamano} height={tamano} viewBox={caja}>
          <Defs>
            <RadialGradient id={`${id}g`} cx="35%" cy="28%" r="90%">
              <Stop offset="0" stopColor={mezclar(d.color, "#ffffff", 45)} /><Stop offset="0.55" stopColor={d.color} /><Stop offset="1" stopColor={mezclar(d.color, T, 80)} />
            </RadialGradient>
          </Defs>
          {entero ? (
            <>
              <Ellipse cx={60} cy={106} rx={27} ry={4} fill={T} opacity={0.1} />
              <Path d={`M50 ${f.fondo - 2}v5c0 5-4 6-9 6`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />
              <Path d={`M70 ${f.fondo - 2}v5c0 5 4 6 9 6`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />
              <Path d={`M${f.izq + 3} 70c-9 0-12 4-12 9`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />
              <Path d={`M${f.der - 3} 70c9 0 12 4 12 9`} fill="none" stroke={T} strokeWidth={3} strokeLinecap="round" />
            </>
          ) : null}
          <Path d={f.ruta} fill={`url(#${id}g)`} stroke={T} strokeWidth={trazo} strokeLinejoin="round" />
          <Path d={`M${f.izq + 11} ${f.tope + 20}q3-11 15-13`} fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" opacity={0.7} />
          {d.mejillas ? <><Ellipse cx={40} cy={71} rx={5} ry={3} fill="#FF5D8F" opacity={0.35} /><Ellipse cx={80} cy={71} rx={5} ry={3} fill="#FF5D8F" opacity={0.35} /></> : null}
          <Boca d={d} y={72} />
          {parpadea ? null : <Ojos d={d} y={61} />}
        </Svg>
      </View>
      {parpadea ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: `50% ${((61 / 120) * 100).toFixed(1)}%`, animationName: PARPADEO, animationDuration: segundos(d.parpadeo), animationDelay: desfase(n, d.parpadeo), animationIterationCount: "infinite", animationTimingFunction: "linear" }]}>
          <Svg width={tamano} height={tamano} viewBox={ENTERO}><Ojos d={d} y={61} /></Svg>
        </Animated.View>
      ) : null}
      {capa(capas.delante)}
    </Gelatina>
  );
}

/** El de las listas: recortado al cuerpo. Si no le pasan `puestos`, pregunta qué lleva esa persona. */
export function Blobatar({ usuario, semilla, esIa, tamano = 24, puestos, quieto }: Props) {
  const reducido = useReducedMotion();
  const suyos = usePuestos(usuario, !esIa && puestos == null);
  if (esIa) return <Gelatina n={7} ritmo={3} quieto={!!quieto || reducido} tamano={tamano}><Robot tamano={tamano} /></Gelatina>;
  return <Figura usuario={usuario} semilla={semilla} puestos={puestos ?? suyos} tamano={tamano} entero={false} quieto={!!quieto || reducido} />;
}

/** El de cuerpo entero, con manos, pies y sombra. */
export function BlobatarGrande({ usuario, semilla, tamano = 96, puestos, quieto }: Omit<Props, "esIa">) {
  const reducido = useReducedMotion();
  const suyos = usePuestos(usuario, puestos == null);
  return <Figura usuario={usuario} semilla={semilla} puestos={puestos ?? suyos} tamano={tamano} entero quieto={!!quieto || reducido} />;
}
