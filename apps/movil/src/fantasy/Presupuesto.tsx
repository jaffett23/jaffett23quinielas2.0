/**
 * El presupuesto (artefacto 50 · Armar A): lo que te queda en grande, de cuánto, y la barra
 * contra el tope de 200 (lo gastado en degradado, lo libre en claro, lo que aún no ganas
 * rayado). Debajo, diez tramos lima: el camino de 150 a 200 que abren los retos. A la derecha,
 * los cambios de la jornada: dos gratis (negros) y dos con Coin (dorados). Antes de una ronda de
 * eliminatoria, en su lugar, la píldora lima «Libres · <cierre>» (artefacto 64 · A, 14 dic 2026).
 */
import { useId, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Pattern, Rect, Stop } from "react-native-svg";
import { FANTASY } from "@jaffett23/reglas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Vidrio } from "@/ui/Vidrio";

type Props = {
  gastado: number; presupuesto: number; tope: number; cambios: { hechos: number; pagados: number } | null;
  /** Lo logrado en los retos que la base suma al cerrar la jornada: tramos punteados (artefacto 59 · B). */
  porSumar?: number;
  /** Cambios libres hasta esta hora (ya en texto), o null. */
  libres?: string | null;
  /** Los retos, dentro de la misma tarjeta. */
  children?: ReactNode;
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function Presupuesto({ gastado, presupuesto, tope, cambios, porSumar = 0, libres = null, children }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const queda = presupuesto - gastado;
  const ancho = 300;
  const x = (v: number) => (Math.max(0, Math.min(v, tope)) / tope) * ancho;
  const tramos = 10;
  const aTramos = (v: number) => Math.round(((Math.min(v, tope) - FANTASY.presupuestoInicial) / (tope - FANTASY.presupuestoInicial)) * tramos);
  const ganado = aTramos(presupuesto);
  const viene = aTramos(presupuesto + porSumar);
  return (
    <Vidrio style={e.caja}>
      <View style={e.arriba}>
        <Text style={e.cifra} accessibilityLabel={`${fmt(queda)} ${t.fantasy.de} ${presupuesto}`}>
          <Text style={[e.queda, queda < 0 && e.pasado]}>{fmt(queda)}</Text>
          <Text style={e.de}> {t.fantasy.de} {presupuesto}</Text>
        </Text>
        {libres ? <Libres hasta={libres} /> : cambios ? <Cambios hechos={cambios.hechos} pagados={cambios.pagados} /> : null}
      </View>
      <Svg width="100%" height={12} viewBox={`0 0 ${ancho} 12`} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={color.hielo} />
            <Stop offset="0.6" stopColor="#A86BE0" />
            <Stop offset="1" stopColor={color.magenta} />
          </LinearGradient>
          <Pattern id={`r${id}`} width={6} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <Line x1={0} y1={0} x2={0} y2={12} stroke={color.tinta3} strokeWidth={2} strokeOpacity={0.35} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width={ancho} height={12} rx={6} fill={color.velo} />
        <G>
          {presupuesto < tope ? <Rect x={x(presupuesto)} y={0} width={ancho - x(presupuesto)} height={12} fill={`url(#r${id})`} /> : null}
          <Rect x={0} y={0} width={x(Math.min(gastado, presupuesto))} height={12} rx={6} fill={`url(#g${id})`} />
          {presupuesto < tope ? <Rect x={x(presupuesto) - 1} y={0} width={2} height={12} fill="#fff" /> : null}
        </G>
      </Svg>
      <View style={e.tramos} accessibilityLabel={`${presupuesto} ${t.fantasy.de} ${tope}`}>
        {Array.from({ length: tramos }, (_, i) => <View key={i} style={[e.tramo, i < ganado ? e.tramoGanado : i < viene && e.tramoViene]} />)}
      </View>
      {children}
    </Vidrio>
  );
}

/** Cambios sin límite hasta el primer partido de la ronda. */
function Libres({ hasta }: { hasta: string }) {
  return (
    <View style={e.libres} accessibilityLabel={`${t.fantasy.cambiosLibres} ${hasta}`} testID="fantasy-libres">
      <Svg width={12} height={12} viewBox="0 0 12 12">
        <Circle cx={6} cy={6} r={4.8} stroke={color.limaTinta} strokeWidth={1.5} fill="none" />
        <Path d="M6 3.4V6l1.8 1.2" stroke={color.limaTinta} strokeWidth={1.5} strokeLinecap="round" fill="none" />
      </Svg>
      <Text style={e.libresTexto}>{t.fantasy.libres} · {hasta}</Text>
    </View>
  );
}

/** Los cuatro puntos de cambio: llenos los usados; los dorados se pagan con Coin. */
export function Cambios({ hechos, pagados }: { hechos: number; pagados: number }) {
  const gratis = FANTASY.cambiosGratis, coin = FANTASY.cambiosCoin;
  return (
    <View style={e.cambios} accessibilityLabel={`${t.fantasy.cambios}: ${Math.min(hechos, gratis)} ${t.fantasy.de} ${gratis} ${t.fantasy.gratis}, ${Math.max(0, hechos - gratis)} ${t.fantasy.conCoin}`}>
      {Array.from({ length: gratis }, (_, i) => <View key={`g${i}`} style={[e.punto, i < hechos && e.puntoUsado]} />)}
      {Array.from({ length: coin }, (_, i) => (
        <View key={`c${i}`} style={[e.punto, e.puntoCoin, gratis + i < hechos && e.puntoCoinUsado, gratis + i < hechos && i >= pagados && e.puntoPorPagar]} />
      ))}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { borderRadius: radio.tarjeta, padding: 14, gap: 10 },
  arriba: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cifra: { fontVariant: ["tabular-nums"] },
  queda: { fontFamily: fuente.titulo, fontSize: 30, color: color.tinta, letterSpacing: -0.6 },
  pasado: { color: color.rojoTinta },
  de: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  tramos: { flexDirection: "row", gap: 4 },
  tramo: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.velo },
  tramoViene: { backgroundColor: color.limaVelo, borderWidth: 1, borderColor: color.lima },
  tramoGanado: { backgroundColor: color.lima, borderWidth: 0.5, borderColor: "rgba(36, 51, 10, 0.25)" },
  cambios: { flexDirection: "row", gap: 5 },
  libres: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4, paddingLeft: 8, paddingRight: 10, borderRadius: radio.pildora, backgroundColor: color.lima },
  libresTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  punto: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: color.tinta },
  puntoUsado: { backgroundColor: color.tinta },
  puntoCoin: { borderColor: color.oro, borderStyle: "dashed" },
  puntoCoinUsado: { backgroundColor: color.oro, borderStyle: "solid", borderColor: color.oroCanto },
  puntoPorPagar: { backgroundColor: color.oroClaro },
});
