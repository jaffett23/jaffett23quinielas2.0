/**
 * JAFFETT23 · El logo animado · variante «Gelatina»
 * ---------------------------------------------------------------------------
 * Dos estados continuos, sin corte entre ellos:
 *   1. Entrada (2.1 s): el 23 cae desde arriba, se aplasta al tocar y rebota.
 *   2. Bucle: sube al tercio superior, se encoge y se queda temblando como un
 *      Blobatar.
 *
 * Tres capas anidadas, cada una con un solo oficio: `sube` lo lleva arriba,
 * `talla` lo encoge y `gesto` hace la caída y el temblor. Así el gesto no
 * depende del tamaño ni de la posición.
 *
 * Todo corre en el hilo de la interfaz (Reanimated): no pasa por JavaScript.
 * Con «reducir movimiento» el logo aparece ya colocado y quieto.
 */
import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { VEINTITRES_MARCO, VEINTITRES_PROPORCION, VEINTITRES_TRAZO } from "./veintitres";

export const MAGENTA = "#EF3093";

/** Los tiempos, en milisegundos. Los comparte quien monte algo alrededor del logo. */
export const TIEMPOS_LOGO = {
  entrada: 2100,
  empiezaASubir: 2160,
  subida: 840,
  /** Cuándo puede empezar a aparecer lo que va debajo. */
  aparece: 2500,
  bucle: 2800,
} as const;

/** Dónde queda el centro del logo, como fracción del alto de la pantalla. */
const CENTRO_FINAL = 0.18;
const TALLA_FINAL = 0.62;

const suave = Easing.bezier(0.3, 0, 0.3, 1);
const paso = (valor: number, fraccion: number) =>
  withTiming(valor, { duration: TIEMPOS_LOGO.entrada * fraccion, easing: suave });

type Props = {
  /** Ancho del 23 al centro, antes de encogerse. Por defecto, el 46 % de la pantalla. */
  ancho?: number;
};

export function Logo23({ ancho }: Props) {
  const pantalla = useWindowDimensions();
  const quieto = useReducedMotion();
  const anchoLogo = ancho ?? Math.min(pantalla.width, 520) * 0.46;
  const altoLogo = anchoLogo / VEINTITRES_PROPORCION;
  const recorrido = -pantalla.height * (0.5 - CENTRO_FINAL);

  const sube = useSharedValue(quieto ? recorrido : 0);
  const talla = useSharedValue(quieto ? TALLA_FINAL : 1);
  const cae = useSharedValue(quieto ? 0 : -4.2);
  const ancha = useSharedValue(quieto ? 1 : 0.9);
  const alta = useSharedValue(quieto ? 1 : 1.15);
  const opaco = useSharedValue(quieto ? 1 : 0);

  useEffect(() => {
    if (quieto) return;
    const lento = { duration: TIEMPOS_LOGO.subida, easing: Easing.bezier(0.3, 0, 0.2, 1) };

    opaco.value = withTiming(1, { duration: TIEMPOS_LOGO.entrada * 0.08 });
    // La caída: toca al 30 %, rebota al 50 % y vuelve a tocar al 62 %.
    cae.value = withSequence(paso(0, 0.3), paso(0, 0.08), paso(-0.14, 0.12), paso(0, 0.12));

    const temblor = (a: number, b: number, c: number) =>
      withRepeat(
        withSequence(
          withTiming(a, { duration: TIEMPOS_LOGO.bucle * 0.25, easing: Easing.inOut(Easing.ease) }),
          withTiming(b, { duration: TIEMPOS_LOGO.bucle * 0.3, easing: Easing.inOut(Easing.ease) }),
          withTiming(c, { duration: TIEMPOS_LOGO.bucle * 0.23, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: TIEMPOS_LOGO.bucle * 0.22, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
      );
    const espera = TIEMPOS_LOGO.empiezaASubir + TIEMPOS_LOGO.subida - TIEMPOS_LOGO.entrada * 0.86;

    // El aplastón al tocar (1.28 × 0.68) y el asentamiento; después, el temblor sin fin.
    ancha.value = withSequence(
      paso(0.92, 0.3), paso(1.28, 0.08), paso(0.9, 0.12), paso(1.12, 0.12), paso(0.97, 0.12), paso(1, 0.12),
      withDelay(espera, temblor(1.05, 0.97, 1.015)),
    );
    alta.value = withSequence(
      paso(1.12, 0.3), paso(0.68, 0.08), paso(1.14, 0.12), paso(0.88, 0.12), paso(1.04, 0.12), paso(1, 0.12),
      withDelay(espera, temblor(0.95, 1.04, 0.99)),
    );

    sube.value = withDelay(TIEMPOS_LOGO.empiezaASubir, withTiming(recorrido, lento));
    talla.value = withDelay(TIEMPOS_LOGO.empiezaASubir, withTiming(TALLA_FINAL, lento));
    // Una vez por montaje: la animación no se reinicia si cambia el tamaño de la ventana.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quieto]);

  const estiloSube = useAnimatedStyle(() => ({ transform: [{ translateY: sube.value }] }));
  const estiloTalla = useAnimatedStyle(() => ({ transform: [{ scale: talla.value }] }));
  const estiloGesto = useAnimatedStyle(() => ({
    opacity: opaco.value,
    transform: [{ translateY: cae.value * altoLogo }, { scaleX: ancha.value }, { scaleY: alta.value }],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={estilos.centro}>
        <Animated.View style={estiloSube}>
          <Animated.View style={estiloTalla}>
            <Animated.View style={[{ width: anchoLogo, height: altoLogo, transformOrigin: "50% 100%" }, estiloGesto]}>
              <Svg width={anchoLogo} height={altoLogo} viewBox={VEINTITRES_MARCO}>
                <Path d={VEINTITRES_TRAZO} fill={MAGENTA} />
              </Svg>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: "center", justifyContent: "center" },
});
