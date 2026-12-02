/**
 * JAFFETT23 · La pantalla de arranque · variante A, «El 23 que rebota»
 * (docs/etapa-5/31-pantalla-de-arranque.html, decidida el 2 de diciembre de 2026)
 * ---------------------------------------------------------------------------
 * Arrancar tiene dos tiempos:
 *   1. El sistema pinta su imagen fija (app.json › expo-splash-screen): el 23 magenta
 *      de 132 de ancho al centro, sobre blanco. No se anima.
 *   2. Esta capa la sustituye en el mismo lugar y al mismo tamaño, así que el relevo
 *      no se nota. Cuando la app tiene las fuentes y sabe si hay sesión, el 23 hace la
 *      gelatina del logo (se aplasta, rebota) y sube encogiéndose mientras la capa se
 *      desvanece y aparece lo de debajo.
 * Si tarda, el 23 late (crece un 6 % y vuelve) hasta 8 segundos; pasado eso, la app
 * abre de todos modos. Con «reducir movimiento», un fundido de 300 ms.
 * Solo en el arranque en frío: la capa vive en la raíz y se desmonta al terminar, así
 * que al volver de segundo plano no sale. En la web no sale (no hay imagen del sistema),
 * salvo con ?arranque=1 para revisarla.
 */
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { MAGENTA } from "./Logo23";
import { VEINTITRES_MARCO, VEINTITRES_PROPORCION, VEINTITRES_TRAZO } from "./veintitres";

// El sistema la quita cuando esta capa ya está pintada encima (ver `alPintar`).
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** El ancho del 23 en la imagen del sistema: el `imageWidth` de app.json. Si cambia uno, cambia el otro. */
export const ANCHO_ARRANQUE = 132;
const ALTO = ANCHO_ARRANQUE / VEINTITRES_PROPORCION;
/** Cuánto puede esperar el 23 latiendo antes de abrir de todos modos. */
const TECHO_MS = 8000;
/** El gesto: aplastón, rebote, toque y reposo; luego la salida. */
const GESTO = { aplasta: 120, sube: 170, toca: 150, reposa: 140, sale: 450 } as const;
const TOTAL = GESTO.aplasta + GESTO.sube + GESTO.toca + GESTO.reposa + GESTO.sale;

const enWeb = Platform.OS === "web";
const verEnWeb = () => enWeb && typeof location !== "undefined" && new URLSearchParams(location.search).has("arranque");

export function Arranque({ listo }: { listo: boolean }) {
  const [visible, setVisible] = useState(() => !enWeb || verEnWeb());
  const [techo, setTecho] = useState(false);
  const quieto = useReducedMotion();
  const salio = useRef(false);

  const velo = useSharedValue(1);
  const late = useSharedValue(1);
  const ancha = useSharedValue(1);
  const alta = useSharedValue(1);
  const salto = useSharedValue(0);
  const sube = useSharedValue(0);
  const talla = useSharedValue(1);
  const opaco = useSharedValue(1);

  // En la web la imagen del sistema no existe: se suelta de una vez.
  useEffect(() => { if (!visible) void SplashScreen.hideAsync().catch(() => undefined); }, [visible]);

  // Si tarda, late; si tarda de más, abre igual.
  useEffect(() => {
    if (!visible || quieto) return;
    const empieza = setTimeout(() => {
      late.value = withRepeat(withSequence(withTiming(1.06, { duration: 420, easing: Easing.inOut(Easing.ease) }), withTiming(1, { duration: 480, easing: Easing.inOut(Easing.ease) })), -1);
    }, 350);
    const corta = setTimeout(() => setTecho(true), TECHO_MS);
    return () => { clearTimeout(empieza); clearTimeout(corta); };
  }, [visible, quieto, late]);

  useEffect(() => {
    if (!visible || salio.current || !(listo || techo)) return;
    salio.current = true;
    cancelAnimation(late);
    late.value = withTiming(1, { duration: 120 });
    if (quieto) {
      velo.value = withTiming(0, { duration: 300 });
      const fin = setTimeout(() => setVisible(false), 320);
      return () => clearTimeout(fin);
    }
    const t = (v: number, ms: number) => withTiming(v, { duration: ms, easing: Easing.bezier(0.3, 0.7, 0.4, 1) });
    const salida = { duration: GESTO.sale, easing: Easing.bezier(0.5, 0, 0.2, 1) };
    ancha.value = withSequence(t(1.28, GESTO.aplasta), t(0.9, GESTO.sube), t(1.1, GESTO.toca), t(1, GESTO.reposa));
    alta.value = withSequence(t(0.68, GESTO.aplasta), t(1.12, GESTO.sube), t(0.9, GESTO.toca), t(1, GESTO.reposa));
    salto.value = withSequence(t(0, GESTO.aplasta), t(-34, GESTO.sube), t(0, GESTO.toca), t(0, GESTO.reposa));
    const antes = GESTO.aplasta + GESTO.sube + GESTO.toca + GESTO.reposa;
    const sale = setTimeout(() => {
      sube.value = withTiming(-150, salida);
      talla.value = withTiming(0.4, salida);
      opaco.value = withTiming(0, salida);
      velo.value = withTiming(0, { duration: GESTO.sale, easing: Easing.linear });
    }, antes);
    const fin = setTimeout(() => setVisible(false), TOTAL + 40);
    return () => { clearTimeout(sale); clearTimeout(fin); };
  }, [visible, listo, techo, quieto, late, velo, ancha, alta, salto, sube, talla, opaco]);

  const estiloVelo = useAnimatedStyle(() => ({ opacity: velo.value }));
  const estiloFuera = useAnimatedStyle(() => ({ opacity: opaco.value, transform: [{ translateY: sube.value }, { scale: talla.value * late.value }] }));
  const estiloGesto = useAnimatedStyle(() => ({ transform: [{ translateY: salto.value }, { scaleX: ancha.value }, { scaleY: alta.value }] }));

  if (!visible) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, e.capa, estiloVelo]} pointerEvents={listo ? "none" : "auto"}
      onLayout={() => void SplashScreen.hideAsync().catch(() => undefined)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="arranque">
      <View style={e.centro}>
        <Animated.View style={estiloFuera}>
          <Animated.View style={[{ width: ANCHO_ARRANQUE, height: ALTO, transformOrigin: "50% 100%" }, estiloGesto]}>
            <Svg width={ANCHO_ARRANQUE} height={ALTO} viewBox={VEINTITRES_MARCO}><Path d={VEINTITRES_TRAZO} fill={MAGENTA} /></Svg>
          </Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const e = StyleSheet.create({
  capa: { backgroundColor: "#FFFFFF", zIndex: 1000, elevation: 1000 },
  centro: { flex: 1, alignItems: "center", justifyContent: "center" },
});
