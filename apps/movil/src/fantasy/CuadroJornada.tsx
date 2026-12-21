/**
 * La Mini cancha de la tabla (artefacto 81 · A, elegida por Braulio el 21 dic 2026; D1–D9 validadas
 * a las 14:00 CDMX). Tocas a alguien en la tabla y su jornada en curso brota pegada a su fila, con el
 * pico apuntándole: su once en una cancha chica, cada ficha con sus puntos y punteada si le falta;
 * abajo la banca apagada y cuántos le faltan. Nunca el jugador ni su equipo: la base (082) solo
 * manda posición, puntos y estado. Se cierra con la ✕, tocando fuera o deslizando hacia abajo (D9).
 */
import { useEffect, useRef, useState } from "react";
import { Animated as AnimadoRN, Modal, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Posicion } from "@jaffett23/reglas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar } from "@/ui/Blobatar";
import { useJornadaAjena, type FichaAjena, type FilaTablaFantasy, type JornadaAjena } from "./datos";

export type Ancla = { x: number; y: number; ancho: number; alto: number };
type Props = { temporada: number | undefined; fila: FilaTablaFantasy | null; ancla: Ancla | null; alCerrar: () => void };

const LINEAS: Posicion[] = ["DEL", "MED", "DEF", "POR"];
const ORILLA = 14;

export function CuadroJornada({ temporada, fila, ancla, alCerrar }: Props) {
  const { width, height } = useWindowDimensions();
  const margen = useSafeAreaInsets();
  const q = useJornadaAjena(temporada, fila?.usuario_id ?? null);
  const [alto, setAlto] = useState(0);
  const baja = useRef(new AnimadoRN.Value(0)).current;

  // Cada vez que se abre para alguien, se mide de nuevo y vuelve a su lugar.
  useEffect(() => { setAlto(0); baja.setValue(0); }, [fila?.usuario_id, baja]);

  const arrastre = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => baja.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 60 || g.vy > 0.8) alCerrar();
      else AnimadoRN.spring(baja, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
    },
  })).current;

  if (!fila) return null;
  const ancho = Math.min(width - ORILLA * 2, 380);
  const centro = ancla ? ancla.x + ancla.ancho / 2 : width / 2;
  const izquierda = Math.max(ORILLA, Math.min(width - ancho - ORILLA, centro - ancho / 2));
  // Arriba de la fila si cabe; si no, abajo. Sin ancla (no debería), al centro.
  const arriba = ancla ? ancla.y - alto - 12 > margen.top + 8 : false;
  const top = !ancla ? (height - alto) / 2 : arriba ? ancla.y - alto - 12 : Math.min(ancla.y + ancla.alto + 12, height - alto - margen.bottom - 8);
  const pico = Math.max(24, Math.min(ancho - 24, centro - izquierda));

  return (
    <Modal visible transparent animationType="none" onRequestClose={alCerrar} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={alCerrar} accessibilityRole="button" accessibilityLabel={t.fantasy.cuadro.cerrar} testID="cuadro-fondo" />
      <AnimadoRN.View
        {...arrastre.panHandlers}
        onLayout={(ev) => setAlto(ev.nativeEvent.layout.height)}
        style={[e.cuadro, { width: ancho, left: izquierda, top, opacity: alto ? 1 : 0, transform: [{ translateY: baja }] }]}
        accessibilityViewIsModal testID="cuadro-jornada"
      >
        {alto && ancla ? <View style={[e.pico, arriba ? e.picoAbajo : e.picoArriba, { left: pico - 7 }]} /> : null}
        <Animated.View entering={FadeIn.duration(160)} style={e.dentro}>
          <Cabeza fila={fila} j={q.data ?? null} alCerrar={alCerrar} />
          {q.data ? <Cancha j={q.data} /> : <View style={e.canchaVacia} />}
          {q.data ? <Pie j={q.data} /> : null}
        </Animated.View>
      </AnimadoRN.View>
    </Modal>
  );
}

function formacion(j: JornadaAjena) {
  return (["DEF", "MED", "DEL"] as const).map((p) => j.once.filter((f) => f.pos === p).length).join("-");
}

function Cabeza({ fila, j, alCerrar }: { fila: FilaTablaFantasy; j: JornadaAjena | null; alCerrar: () => void }) {
  const c = t.fantasy.cuadro;
  const vivo = !!j?.once.some((f) => f.estado === "juega");
  const nombreJornada = j ? (j.jornada.tipo === "regular" ? c.jornada.replace("{n}", String(j.jornada.numero)) : j.jornada.nombre) : "";
  return (
    <View style={e.cabeza}>
      <Blobatar usuario={fila.usuario} semilla={fila.blobatar?.semilla} puestos={fila.blobatar?.equipados?.puestos} tamano={36} quieto />
      <View style={e.quien}>
        <Text style={e.usuario} numberOfLines={1}>{fila.usuario}</Text>
        <Text style={e.sub} numberOfLines={1}>{c.lugar.replace("{n}", String(fila.lugar))}{j ? ` · ${formacion(j)}` : ""}</Text>
      </View>
      {j ? (
        <View style={e.totalCaja} accessible accessibilityLabel={`${j.puntos} ${t.fantasy.pts} ${nombreJornada}`}>
          <View style={e.totalFila}>
            {vivo ? <Latido /> : null}
            <Text style={e.total} testID="cuadro-total">{j.puntos}</Text>
          </View>
          <Text style={e.pts}>{t.fantasy.pts} {nombreJornada}</Text>
        </View>
      ) : null}
      <Pressable onPress={alCerrar} style={e.cerrar} hitSlop={8} accessibilityRole="button" accessibilityLabel={c.cerrar} testID="cuadro-cerrar">
        <Text style={e.cerrarTexto}>✕</Text>
      </Pressable>
    </View>
  );
}

function Latido() {
  const quieto = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => { if (!quieto) o.value = withRepeat(withTiming(0.25, { duration: 700 }), -1, true); }, [quieto, o]);
  const estilo = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[e.latido, estilo]} />;
}

function Cancha({ j }: { j: JornadaAjena }) {
  const c = t.fantasy.cuadro;
  return (
    <View style={e.cancha}>
      <View style={e.mediaLinea} pointerEvents="none" />
      <View style={e.circulo} pointerEvents="none" />
      {LINEAS.map((p) => {
        const fs = j.once.filter((f) => f.pos === p);
        const suma = fs.reduce((s, f) => s + (f.puntos ?? 0), 0);
        const faltan = fs.filter((f) => f.estado === "falta").length;
        return (
          <View key={p} style={e.linea} accessible accessibilityLabel={c.vozLinea.replace("{linea}", c.lineas[p] ?? p).replace("{n}", String(suma)).replace("{f}", String(faltan))}>
            {fs.map((f, i) => <Ficha key={i} f={f} />)}
          </View>
        );
      })}
    </View>
  );
}

function Ficha({ f, chica }: { f: FichaAjena; chica?: boolean }) {
  const negativo = f.puntos != null && f.puntos < 0;
  return (
    <View style={[e.ficha, chica && e.fichaChica,
      f.estado === "falta" ? e.falta : f.estado === "sin" ? e.sin : negativo ? e.negativo : e.jugo,
      f.estado === "juega" && e.juega]}>
      {f.estado !== "falta" ? (
        <Text style={[e.fichaTexto, chica && e.fichaTextoChica, f.estado === "sin" && e.sinTexto, negativo && e.negativoTexto]}>{f.puntos}</Text>
      ) : null}
      {f.capitan ? <View style={e.gafete}><Text style={e.gafeteTexto}>{t.fantasy.letraCapitan}</Text></View> : null}
    </View>
  );
}

function Pie({ j }: { j: JornadaAjena }) {
  const c = t.fantasy.cuadro;
  const faltan = j.once.filter((f) => f.estado === "falta").length;
  const juegan = j.once.filter((f) => f.estado === "juega").length;
  return (
    <View style={e.pie}>
      <View style={e.banca}>
        <Text style={e.bancaTexto}>{t.fantasy.banca}</Text>
        {j.banca.map((f, i) => <View key={i} style={e.apagada}><Ficha f={f} chica /></View>)}
      </View>
      <Text style={e.cuenta} testID="cuadro-cuenta">
        {faltan + juegan === 0 ? <Text style={e.cuentaFuerte}>{c.completo}</Text> : (
          <>{c.faltan} <Text style={e.cuentaFuerte}>{faltan}</Text>{juegan ? <> · {c.enJuego} <Text style={e.cuentaFuerte}>{juegan}</Text></> : null}</>
        )}
      </Text>
    </View>
  );
}

const e = StyleSheet.create({
  cuadro: {
    position: "absolute", backgroundColor: color.fondo, borderRadius: radio.tarjeta,
    shadowColor: color.sombra, shadowOpacity: 0.32, shadowRadius: 24, shadowOffset: { width: 0, height: 14 }, elevation: 12,
    borderWidth: StyleSheet.hairlineWidth, borderColor: color.linea,
  },
  dentro: { padding: 13, paddingTop: 12, gap: 11 },
  pico: { position: "absolute", width: 14, height: 14, backgroundColor: color.fondo, transform: [{ rotate: "45deg" }] },
  picoAbajo: { bottom: -7 },
  picoArriba: { top: -7 },
  cabeza: { flexDirection: "row", alignItems: "center", gap: 10 },
  quien: { flex: 1, minWidth: 0 },
  usuario: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.tinta },
  sub: { fontFamily: fuente.textoFuerte, fontSize: 11.5, color: color.tinta2 },
  totalCaja: { alignItems: "flex-end" },
  totalFila: { flexDirection: "row", alignItems: "center", gap: 5 },
  total: { fontFamily: fuente.titulo, fontSize: 28, lineHeight: 30, letterSpacing: -0.9, color: color.tinta, fontVariant: ["tabular-nums"] },
  pts: { fontFamily: fuente.textoFuerte, fontSize: 10.5, color: color.tinta2 },
  latido: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.magenta },
  cerrar: { width: 28, height: 28, borderRadius: 14, backgroundColor: color.velo, alignItems: "center", justifyContent: "center", alignSelf: "flex-start" },
  cerrarTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta2 },
  cancha: { height: 212, borderRadius: 18, backgroundColor: color.canchaChica, borderWidth: 1, borderColor: color.linea, paddingVertical: 6, paddingHorizontal: 4, justifyContent: "space-between" },
  canchaVacia: { height: 212, borderRadius: 18, backgroundColor: color.canchaChica },
  mediaLinea: { position: "absolute", left: 6, right: 6, top: "50%", borderTopWidth: 1.5, borderTopColor: color.velo },
  circulo: { position: "absolute", left: "50%", top: "50%", width: 54, height: 54, marginLeft: -27, marginTop: -27, borderRadius: 27, borderWidth: 1.5, borderColor: color.velo },
  linea: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-evenly" },
  ficha: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  fichaChica: { width: 24, height: 24, borderRadius: 12 },
  jugo: { backgroundColor: color.lima, borderWidth: 1, borderColor: "rgba(36, 51, 10, 0.18)" },
  juega: { borderWidth: 2, borderColor: color.magenta },
  falta: { backgroundColor: color.fondo, borderWidth: 1.5, borderStyle: "dashed", borderColor: color.punteado },
  sin: { backgroundColor: color.velo },
  negativo: { backgroundColor: color.rojoVelo, borderWidth: 1, borderColor: "rgba(180, 35, 24, 0.18)" },
  fichaTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  fichaTextoChica: { fontSize: 10.5 },
  sinTexto: { color: color.tinta3 },
  negativoTexto: { color: color.rojoTinta },
  gafete: { position: "absolute", top: -5, right: -6, width: 15, height: 15, borderRadius: 8, backgroundColor: color.magenta, borderWidth: 1.5, borderColor: color.fondo, alignItems: "center", justifyContent: "center" },
  gafeteTexto: { fontFamily: fuente.textoNegro, fontSize: 8, color: color.fondo },
  pie: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  banca: { flexDirection: "row", alignItems: "center", gap: 6 },
  bancaTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta3 },
  apagada: { opacity: 0.55 },
  cuenta: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  cuentaFuerte: { fontFamily: fuente.textoNegro, color: color.tinta },
});
