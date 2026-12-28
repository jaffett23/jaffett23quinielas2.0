/**
 * La arena de Último hilo (artefactos 92 y 93, estilo Noche): el círculo negro, los hilos y las
 * pelotas. El motor corre en el hilo de JavaScript y deja cada cuadro en un valor compartido; los
 * trazos y las pelotas lo leen desde el hilo de la interfaz, sin volver a dibujar React.
 */
import { HILO } from "@jaffett23/reglas";
import { useId, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import type { Elenco, Pelota } from "./elenco";
import type { Cuadro } from "./partida";

const Trazo = Animated.createAnimatedComponent(Path);
const Vuelta = Animated.createAnimatedComponent(Circle);
/** La pelota mide 50 dentro de una caja de 240: lo demás es su resplandor. El aro de la tuya va pegado a ella: más abierto, parecía que los hilos la atravesaban. */
const CAJA = 240, BOLA = 50, ARO = 61, LARGO_ARO = 2 * Math.PI * ARO;

type Props = { lado: number; elenco: Elenco; cuadro: SharedValue<Cuadro>; aro?: boolean; rotulos?: { tu: string; pronos: string }; children?: ReactNode };

export function Arena({ lado, elenco, cuadro, aro, rotulos, children }: Props) {
  return (
    <View style={[e.arena, { width: lado, height: lado, borderRadius: lado / 2 }]} pointerEvents="box-none">
      <Svg width={lado} height={lado} viewBox="-1000 -1000 2000 2000" style={e.capa} pointerEvents="none">
        {elenco.tintes.map((c, i) => <Hilos key={i} i={i} tinte={c} cuadro={cuadro} />)}
        <Guia cuadro={cuadro} />
      </Svg>
      <Onda lado={lado} tintes={elenco.tintes} cuadro={cuadro} />
      <Toque lado={lado} cuadro={cuadro} />
      {elenco.pelotas.map((p, i) => (
        <Bola key={i} i={i} lado={lado} pelota={p} tinte={elenco.tintes[i]!} cuadro={cuadro} aro={!!aro && i === 0}
          rotulo={!rotulos ? null : i === 0 ? rotulos.tu : i === elenco.dePronos ? rotulos.pronos : null} />
      ))}
      <View style={[e.borde, { borderRadius: lado / 2 }]} pointerEvents="none" />
      {children}
    </View>
  );
}

function Hilos({ i, tinte, cuadro }: { i: number; tinte: string; cuadro: SharedValue<Cuadro> }) {
  const hilos = useAnimatedProps(() => {
    const b = cuadro.value.bolas[i];
    return { d: b?.hilos ?? "M3000 3000z", strokeWidth: b?.pocos ? 11 : 5, strokeOpacity: b?.pocos ? 0.95 : 0.62 };
  });
  const polvo = useAnimatedProps(() => ({ d: cuadro.value.bolas[i]?.polvo ?? "M3000 3000z" }));
  return (
    <>
      <Trazo animatedProps={hilos} stroke={tinte} fill="none" strokeLinecap="round" />
      <Trazo animatedProps={polvo} fill={tinte} />
    </>
  );
}

function Guia({ cuadro }: { cuadro: SharedValue<Cuadro> }) {
  const props = useAnimatedProps(() => ({ d: cuadro.value.guia }));
  return <Trazo animatedProps={props} stroke={color.lima} strokeWidth={20} strokeLinecap="round" strokeDasharray={[2, 46]} fill="none" />;
}

function Onda({ lado, tintes, cuadro }: { lado: number; tintes: string[]; cuadro: SharedValue<Cuadro> }) {
  const estilo = useAnimatedStyle(() => {
    const o = cuadro.value.onda, r = lado / 2;
    if (!o) return { opacity: 0 };
    return { opacity: 1 - o.t, borderColor: tintes[o.bola] ?? "#FFFFFF", transform: [{ translateX: (o.x / 1000) * r }, { translateY: (o.y / 1000) * r }, { scale: 0.05 + o.t } ] };
  });
  return <Animated.View style={[e.onda, { width: lado, height: lado, borderRadius: lado / 2 }, estilo]} pointerEvents="none" />;
}

function Toque({ lado, cuadro }: { lado: number; cuadro: SharedValue<Cuadro> }) {
  const estilo = useAnimatedStyle(() => {
    const o = cuadro.value.toque, r = lado / 2;
    if (!o) return { opacity: 0 };
    return { opacity: (1 - o.t) * (o.vale ? 1 : 0.4), borderColor: o.vale ? color.lima : "#FFFFFF", transform: [{ translateX: (o.x / 1000 + 1) * r - 30 }, { translateY: (o.y / 1000 + 1) * r - 30 }, { scale: 0.35 + o.t * 0.65 }] };
  });
  return <Animated.View style={[e.toque, estilo]} pointerEvents="none" />;
}

type BolaProps = { i: number; lado: number; pelota: Pelota | null; tinte: string; cuadro: SharedValue<Cuadro>; aro: boolean; rotulo: string | null };

function Bola({ i, lado, pelota, tinte, cuadro, aro, rotulo }: BolaProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const r = lado / 2, caja = (HILO.radio * 1.06 * r * CAJA) / BOLA;
  const lugar = useAnimatedStyle(() => {
    const b = cuadro.value.bolas[i];
    return { opacity: b?.vivo ? 1 : 0, transform: [{ translateX: ((b?.x ?? 0) / 1000 + 1) * r - caja / 2 }, { translateY: ((b?.y ?? 0) / 1000 + 1) * r - caja / 2 }] };
  });
  const recarga = useAnimatedProps(() => ({ strokeDashoffset: LARGO_ARO * (1 - cuadro.value.recarga) }));
  return (
    <Animated.View style={[e.bola, { width: caja, height: caja }, lugar]} pointerEvents="none">
      <Svg width={caja} height={caja} viewBox={`${-CAJA / 2} ${-CAJA / 2} ${CAJA} ${CAJA}`}>
        <Defs>
          <RadialGradient id={`luz${id}`} cx={0} cy={0} r={105} gradientUnits="userSpaceOnUse"><Stop offset="0.38" stopColor={tinte} stopOpacity={0.6} /><Stop offset="1" stopColor={tinte} stopOpacity={0} /></RadialGradient>
          <ClipPath id={`corte${id}`}><Circle r={BOLA} /></ClipPath>
        </Defs>
        <Circle r={105} fill={`url(#luz${id})`} />
        <G clipPath={`url(#corte${id})`}>{pelota ? <Colores p={pelota} /> : <Robot />}</G>
        <Circle r={BOLA} fill="none" stroke={tinte} strokeWidth={6} />
        {aro ? <Vuelta r={ARO} fill="none" stroke={color.lima} strokeWidth={10} strokeDasharray={[LARGO_ARO, LARGO_ARO]} animatedProps={recarga} strokeLinecap="butt" transform="rotate(-90)" /> : null}
      </Svg>
      {rotulo ? <View style={[e.rotulo, { top: caja * 0.86 }]}><Text style={[e.rotuloTexto, i ? e.rotuloPronos : e.rotuloTu]} numberOfLines={1}>{rotulo}</Text></View> : null}
    </Animated.View>
  );
}

function Colores({ p }: { p: Pelota }) {
  const d = p.c2;
  return (
    <>
      <Rect x={-50} y={-50} width={100} height={100} fill={p.c1} />
      {p.patron === "rayas" ? <Path d="M-31 -50V50M0 -50V50M31 -50V50" stroke={d} strokeWidth={15} />
        : p.patron === "aros" ? <Path d="M-50 -28H50M-50 3H50M-50 34H50" stroke={d} strokeWidth={15} />
        : p.patron === "mitades" ? <Rect y={-50} width={50} height={100} fill={d} />
        : p.patron === "banda" ? <Path d="M-50 40L50 -40" stroke={d} strokeWidth={23} />
        : p.patron === "chevron" ? <Path d="M-50 -22L0 16L50 -22" stroke={d} strokeWidth={18} fill="none" />
        : <Rect x={-50} y={15} width={100} height={18} fill={d} />}
    </>
  );
}

/** Pronos en pelota: su casco azul, la franja rosa y los ojos en la pantalla. */
function Robot() {
  return (
    <>
      <Rect x={-50} y={-50} width={100} height={100} fill={color.pronosCasco} />
      <Rect x={-50} y={-13} width={100} height={30} fill={color.magenta} />
      <Rect x={-31} y={-29} width={62} height={58} rx={10} fill={color.pronosPantalla} />
      <Path d="M-14 -13V11M14 -13V11" stroke={color.pronosOjos} strokeWidth={9} strokeLinecap="round" />
    </>
  );
}

const e = StyleSheet.create({
  arena: { backgroundColor: color.tinta, overflow: "hidden" },
  capa: { position: "absolute", top: 0, left: 0 },
  borde: { ...StyleSheet.absoluteFill, borderWidth: 2, borderColor: "#fff" },
  onda: { position: "absolute", top: 0, left: 0, borderWidth: 4, opacity: 0 },
  toque: { position: "absolute", top: 0, left: 0, width: 60, height: 60, borderRadius: 30, borderWidth: 3, opacity: 0 },
  bola: { position: "absolute", top: 0, left: 0, alignItems: "center" },
  rotulo: { position: "absolute", width: 90, alignItems: "center" },
  rotuloTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, lineHeight: 20, color: "#fff", paddingHorizontal: 8, borderRadius: radio.pildora, overflow: "hidden" },
  rotuloTu: { backgroundColor: color.magenta },
  rotuloPronos: { backgroundColor: color.pronosRotulo },
});
