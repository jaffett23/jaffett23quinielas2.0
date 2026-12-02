/**
 * JAFFETT23 · La pantalla de arranque · C1, «Cae desde arriba»
 * (docs/etapa-5/32-arranque-e-icono.html, decidida el 2 de diciembre de 2026;
 *  sustituye a la variante A del artefacto 31)
 * ---------------------------------------------------------------------------
 * Arrancar tiene dos tiempos:
 *   1. El sistema pinta su imagen fija (app.json › expo-splash-screen): blanco liso.
 *   2. Esta capa, también blanca, toma el relevo: el 23 entra cayendo desde arriba, se
 *      aplasta, rebota, se asienta y se va. Dura 2.5 s, en la primera apertura, con
 *      sesión y sin ella:
 *        · con sesión, sube encogiéndose y la capa se desvanece sobre el Inicio;
 *        · sin sesión, viaja al centro de su espacio en la pantalla de entrar, al tamaño
 *          de la pelota (`zonaLogo`), y ahí la pelota sigue botando: es el mismo 23.
 * Si a los 2.5 s la app todavía no sabe si hay sesión, el 23 late hasta que lo sabe,
 * con un techo de 8 s. Con «reducir movimiento», el 23 aparece quieto y la capa se
 * desvanece en 300 ms. Solo en el arranque en frío (la capa vive en la raíz y se
 * desmonta al terminar). En la web no sale, salvo con ?arranque=1 para revisarla.
 */
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming, type WithTimingConfig } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { MAGENTA, zonaLogo } from "./Logo23";
import { marcarArranqueTerminado } from "./senalArranque";
import { VEINTITRES_MARCO, VEINTITRES_PROPORCION, VEINTITRES_TRAZO } from "./veintitres";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const ANCHO = 132;
const ALTO = ANCHO / VEINTITRES_PROPORCION;
const TECHO_MS = 8000;
/** Los tiempos de la caída. Suman 2.5 s con la salida. */
const T = { cae: 650, aplasta: 110, rebota: 260, recae: 220, toca: 100, asienta: 160, reposa: 120, quieto: 280, sale: 600 } as const;
const ANTES_DE_SALIR = T.cae + T.aplasta + T.rebota + T.recae + T.toca + T.asienta + T.reposa + T.quieto;

const enWeb = Platform.OS === "web";
const verEnWeb = () => enWeb && typeof location !== "undefined" && new URLSearchParams(location.search).has("arranque");

/** `destino`: null mientras no se sabe si hay sesión. */
export function Arranque({ destino }: { destino: "inicio" | "entrar" | null }) {
  const [visible, setVisible] = useState(() => !enWeb || verEnWeb());
  const [listoParaSalir, setListoParaSalir] = useState(false);
  const [techo, setTecho] = useState(false);
  const quieto = useReducedMotion();
  const pantalla = useWindowDimensions();
  const margen = useSafeAreaInsets();
  const salio = useRef(false);

  const velo = useSharedValue(1);
  const y = useSharedValue(quieto ? 0 : -(pantalla.height / 2 + ALTO));
  const ancha = useSharedValue(quieto ? 1 : 0.9);
  const alta = useSharedValue(quieto ? 1 : 1.15);
  const late = useSharedValue(1);
  const sale = useSharedValue(0);
  const opaco = useSharedValue(1);

  useEffect(() => {
    if (visible) return;
    void SplashScreen.hideAsync().catch(() => undefined);
    marcarArranqueTerminado();
  }, [visible]);

  // La caída, en cuanto la capa está montada. Se pinta encima de la imagen del sistema.
  useEffect(() => {
    if (!visible) return;
    const corta = setTimeout(() => setTecho(true), TECHO_MS);
    if (quieto) { setListoParaSalir(true); return () => clearTimeout(corta); }
    const c = (v: number, ms: number, e: NonNullable<WithTimingConfig["easing"]> = Easing.bezier(0.3, 0.7, 0.4, 1)) => withTiming(v, { duration: ms, easing: e });
    const gravedad = Easing.bezier(0.55, 0, 1, 0.45);
    y.value = withSequence(c(0, T.cae, gravedad), c(0, T.aplasta), c(-50, T.rebota, Easing.out(Easing.quad)), c(0, T.recae, Easing.in(Easing.quad)), c(0, T.toca), c(0, T.asienta), c(0, T.reposa));
    ancha.value = withSequence(c(0.92, T.cae), c(1.28, T.aplasta), c(0.9, T.rebota), c(0.95, T.recae), c(1.12, T.toca), c(0.97, T.asienta), c(1, T.reposa));
    alta.value = withSequence(c(1.12, T.cae), c(0.68, T.aplasta), c(1.14, T.rebota), c(1.08, T.recae), c(0.88, T.toca), c(1.04, T.asienta), c(1, T.reposa));
    const lista = setTimeout(() => setListoParaSalir(true), ANTES_DE_SALIR);
    return () => { clearTimeout(lista); clearTimeout(corta); };
  }, [visible, quieto, y, ancha, alta]);

  // Si al terminar la caída aún no se sabe adónde va, late.
  useEffect(() => {
    if (!visible || quieto || !listoParaSalir || destino) return;
    late.value = withRepeat(withSequence(withTiming(1.06, { duration: 420, easing: Easing.inOut(Easing.ease) }), withTiming(1, { duration: 480, easing: Easing.inOut(Easing.ease) })), -1);
  }, [visible, quieto, listoParaSalir, destino, late]);

  // La salida: con sesión sube y se va; sin sesión se vuelve la pelota de la pantalla de entrar.
  const zona = zonaLogo(pantalla, margen.top);
  useEffect(() => {
    const va = destino ?? (techo ? "inicio" : null);
    if (!visible || salio.current || !listoParaSalir || !va) return;
    salio.current = true;
    cancelAnimation(late);
    late.value = withTiming(1, { duration: 120 });
    const dura = quieto ? 300 : T.sale;
    const curva = { duration: dura, easing: Easing.bezier(0.5, 0, 0.2, 1) };
    velo.value = withTiming(0, { duration: dura, easing: Easing.linear });
    if (!quieto) {
      sale.value = withTiming(1, curva);
      if (va === "inicio") opaco.value = withTiming(0, curva);
    }
    const fin = setTimeout(() => setVisible(false), dura + 30);
    return () => clearTimeout(fin);
  }, [visible, listoParaSalir, destino, techo, quieto, late, velo, sale, opaco]);

  // Adónde viaja el 23 al salir.
  const haciaY = destino === "entrar" ? zona.centroY - pantalla.height / 2 : -190;
  const haciaTalla = destino === "entrar" ? zona.ancho / ANCHO : 0.4;
  const estiloVelo = useAnimatedStyle(() => ({ opacity: velo.value }));
  const estiloSale = useAnimatedStyle(() => ({
    opacity: opaco.value,
    transform: [{ translateY: sale.value * haciaY }, { scale: (1 + (haciaTalla - 1) * sale.value) * late.value }],
  }));
  const estiloCae = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scaleX: ancha.value }, { scaleY: alta.value }] }));

  if (!visible) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={destino ? "none" : "auto"} testID="arranque"
      onLayout={() => void SplashScreen.hideAsync().catch(() => undefined)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, e.fondo, estiloVelo]} />
      <View style={e.centro}>
        <Animated.View style={estiloSale}>
          <Animated.View style={[{ width: ANCHO, height: ALTO, transformOrigin: "50% 100%" }, estiloCae]}>
            <Svg width={ANCHO} height={ALTO} viewBox={VEINTITRES_MARCO}><Path d={VEINTITRES_TRAZO} fill={MAGENTA} /></Svg>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  fondo: { backgroundColor: "#FFFFFF" },
  centro: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
});
