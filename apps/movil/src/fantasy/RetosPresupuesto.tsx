/**
 * Los retos que suben el presupuesto, dentro de su tarjeta (artefacto 59 · B, elegido por Braulio
 * el 12 de diciembre de 2026: «El presupuesto se abre»).
 * Cerrada: los cuatro retos en miniatura (lima si ya cayó, rojo si ya no se puede) y lo ganado en
 * la jornada. Al tocarla se despliegan los cuatro con su medidor y su valor en presupuesto: lo
 * logrado en lima, lo que aún puede caer punteado, lo perdido tachado.
 * El avance en vivo sale de avanceRetos (packages/reglas), gemela de retosJornada; lo que suma de
 * verdad lo decide la base al cerrar la jornada.
 */
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { FANTASY, type AvanceRetos, type EstadoRetoFantasy } from "@jaffett23/reglas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";

type Clave = "seis" | "mas25" | "muro" | "limpio";
/** Íconos del artefacto 59. No son texto: no se traducen. */
const ICONO: Record<Clave, string> = { seis: "🧢", mas25: "🔥", muro: "🧱", limpio: "🤝" };
const ORDEN: Clave[] = ["seis", "mas25", "muro", "limpio"];

type Fila = { clave: Clave; estado: EstadoRetoFantasy; valor: number; detalle: string; medidor: number };

type Props = {
  /** null: ningún jugador de tu plantilla ha empezado. */
  avance: AvanceRetos | null;
  /** Lo que falta para el tope (200). */
  restante: number;
  tope: number;
  /** La jornada ya se cerró y la base pagó: «Sumado al presupuesto». */
  cerrada: boolean;
  /** «Más de N»: 25, o 40 en una ronda de ida y vuelta (066). */
  umbral?: number;
};

const R = t.fantasy.retos;
const k = FANTASY.presupuestoPorPunto;
const VALOR: Record<Clave, number> = { seis: k, mas25: 2 * k, muro: k, limpio: k };

const conN = (s: string, n: number) => s.replace("{n}", String(n));

function filas(a: AvanceRetos | null, umbral: number): Fila[] {
  if (!a) return ORDEN.map((clave) => ({ clave, estado: "va", valor: VALOR[clave], detalle: conN(R.pide[clave], umbral), medidor: 0 }));
  const s = a.seisTitulares, m = a.masDe25, g = a.muroOGoleada, l = a.juegoLimpio;
  const porteria = R.porteria[g.porteria];
  return [
    { clave: "seis", estado: s.estado, valor: s.valor, medidor: Math.min(1, s.titulares / FANTASY.titularesReto),
      detalle: `${s.titulares} ${R.titulares}${s.estado === "va" && s.porSaber > 0 ? ` · ${s.porSaber} ${R.porSaber}` : ""}` },
    { clave: "mas25", estado: m.estado, valor: m.valor, medidor: Math.max(0, Math.min(1, m.puntos / (umbral + 1))),
      detalle: m.estado === "logrado" ? `${m.puntos} ${R.puntos}` : `${m.puntos} ${conN(R.de25, umbral)}` },
    { clave: "muro", estado: g.estado, valor: g.valor, medidor: g.porteria === "cero" ? 1 : Math.min(1, g.goles / FANTASY.golesGoleada),
      detalle: `${g.goles} ${g.goles >= FANTASY.golesGoleada ? R.goles : R.deTres}${porteria ? ` · ${porteria}` : ""}` },
    { clave: "limpio", estado: l.estado, valor: l.valor, medidor: l.estado === "va" ? 0 : 1,
      detalle: l.tarjetas === 0 ? R.sinTarjetas : `${l.tarjetas} ${l.tarjetas === 1 ? R.tarjeta : R.tarjetas}` },
  ];
}

export function RetosPresupuesto({ avance, restante, tope, cerrada, umbral = FANTASY.umbralReto }: Props) {
  const [abierta, setAbierta] = useState(false);
  const lista = filas(avance, umbral);
  const maximo = ORDEN.reduce((s, k) => s + VALOR[k], 0);
  const ganado = Math.min(Math.max(0, restante), avance?.logrado ?? 0);
  const lleno = restante <= 0 && !cerrada;
  const resumen = lleno ? `${R.yaTienes} ${tope}`
    : avance ? `+${ganado} ${R.estaJornada}` : `${R.hasta} +${maximo} ${R.estaJornada}`;

  const alternar = () => {
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    setAbierta((x) => !x);
  };

  return (
    <View>
      <Pressable onPress={alternar} style={({ pressed }) => [e.fila, pressed && e.apretado]} hitSlop={6}
        accessibilityRole="button" accessibilityState={{ expanded: abierta }}
        accessibilityLabel={`${R.abrir}: ${resumen}`} testID="fantasy-retos">
        <View style={e.minis}>
          {lista.map((f) => (
            <View key={f.clave} style={[e.mini, f.estado === "logrado" && e.miniSi, f.estado === "perdido" && e.miniNo]}
              accessibilityElementsHidden importantForAccessibility="no">
              <Text style={e.miniIco}>{ICONO[f.clave]}</Text>
            </View>
          ))}
        </View>
        <View style={e.derecha}>
          <Text style={e.resumen} numberOfLines={1}>{resumen}</Text>
          <Svg width={10} height={10} viewBox="0 0 10 10" style={abierta ? e.girado : undefined}>
            <Path d="M2 3.5l3 3 3-3" stroke={color.magenta} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </View>
      </Pressable>

      {abierta ? (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={e.lista} testID="fantasy-retos-lista">
          {lista.map((f, i) => (
            <View key={f.clave} style={[e.reto, i > 0 && e.retoLinea]}
              accessible accessibilityLabel={`${conN(R.nombre[f.clave], umbral)}, ${f.detalle}, +${f.valor}, ${R.estado[f.estado]}`}>
              <View style={[e.ico, f.estado === "logrado" && e.miniSi, f.estado === "perdido" && e.miniNo]}>
                <Text style={e.icoTexto}>{ICONO[f.clave]}</Text>
              </View>
              <View style={e.medio}>
                <Text style={e.nombre}>{conN(R.nombre[f.clave], umbral)}</Text>
                <Text style={e.detalle} numberOfLines={1}>{f.detalle}</Text>
                <View style={e.medidor}>
                  <View style={[e.lleno, { width: `${Math.round(f.medidor * 100)}%` },
                    f.estado === "logrado" && e.llenoSi, f.estado === "perdido" && e.llenoNo]} />
                </View>
              </View>
              <Text style={[e.valor, f.estado === "logrado" && e.valorSi, f.estado === "perdido" && e.valorNo]}>+{f.valor}</Text>
            </View>
          ))}
          {avance && !lleno ? (
            <Text style={e.pie}>{cerrada ? `${R.sumado}: +${ganado}` : R.alCerrar}</Text>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

const e = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingTop: 2, minHeight: 32 },
  apretado: { opacity: 0.6 },
  minis: { flexDirection: "row", gap: 4 },
  mini: { width: 24, height: 24, borderRadius: 8, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  miniSi: { backgroundColor: color.lima },
  miniNo: { backgroundColor: color.rojoVelo },
  miniIco: { fontSize: 12 },
  derecha: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  resumen: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta, fontVariant: ["tabular-nums"] },
  girado: { transform: [{ rotate: "180deg" }] },
  lista: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.linea, marginTop: 8 },
  reto: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  retoLinea: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.linea },
  ico: { width: 32, height: 32, borderRadius: radio.casilla, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  icoTexto: { fontSize: 15 },
  medio: { flex: 1, gap: 1 },
  nombre: { fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta },
  detalle: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  medidor: { height: 5, borderRadius: 3, backgroundColor: color.velo, marginTop: 5, overflow: "hidden" },
  lleno: { height: "100%", borderRadius: 3, backgroundColor: color.tinta },
  llenoSi: { backgroundColor: color.verde },
  llenoNo: { backgroundColor: color.rojoTinta },
  valor: {
    fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta3, fontVariant: ["tabular-nums"],
    paddingHorizontal: 9, paddingVertical: 2, borderRadius: radio.pildora, borderWidth: 1.5, borderStyle: "dashed", borderColor: color.tinta3,
    overflow: "hidden",
  },
  valorSi: { borderWidth: 0, borderStyle: "solid", backgroundColor: color.lima, color: color.limaTinta },
  valorNo: { borderWidth: 0, borderStyle: "solid", textDecorationLine: "line-through" },
  pie: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta3, paddingBottom: 2 },
});
