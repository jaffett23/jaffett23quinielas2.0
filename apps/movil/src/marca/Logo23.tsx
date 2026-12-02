/**
 * JAFFETT23 · El 23 de la pantalla de entrar · «Pelota libre» (S1)
 * (docs/etapa-5/32-arranque-e-icono.html, decidido el 2 de diciembre de 2026;
 *  sustituye a la «Gelatina» de la etapa 3, que ahora es la caída del arranque)
 * ---------------------------------------------------------------------------
 * Sin sesión, el 23 bota libre por su espacio: la franja de arriba de la pantalla,
 * sobre el panel. Va de pared a pared y de techo a piso sin parar, cae con gravedad
 * y se aplasta al tocar el piso. Arranca desde el centro de su espacio, que es donde
 * el arranque lo deja (`zonaLogo`), y solo cuando el arranque terminó: así nunca se
 * ven dos 23.
 * Todo corre en el hilo de la interfaz (Reanimated). Con «reducir movimiento», quieto
 * al centro.
 */
import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useArranqueTerminado } from "./senalArranque";
import { VEINTITRES_MARCO, VEINTITRES_PROPORCION, VEINTITRES_TRAZO } from "./veintitres";

export const MAGENTA = "#EF3093";

/** Cuándo puede subir lo que va debajo del logo, contado desde que terminó el arranque. */
export const TIEMPOS_LOGO = { aparece: 180 } as const;

/** La franja donde bota: de la zona segura de arriba hasta el panel (al 33.3 % del alto). */
export function zonaLogo(pantalla: { width: number; height: number }, arriba: number) {
  const ancho = Math.min(pantalla.width, 520) * 0.3;
  const alto = ancho / VEINTITRES_PROPORCION;
  const top = arriba + 8;
  const bottom = pantalla.height * 0.333 - 12;
  return { ancho, alto, top, bottom, centroY: (top + bottom) / 2 };
}

/** Tiempo de un viaje de pared a pared y de techo a piso. Distintos, para que el recorrido no se repita igual. */
const CRUCE_MS = 3100;
const CAIDA_MS = 1150;
const APLASTA_MS = 80;

export function Logo23() {
  const pantalla = useWindowDimensions();
  const margen = useSafeAreaInsets();
  const quieto = useReducedMotion();
  const libre = useArranqueTerminado();
  const z = zonaLogo(pantalla, margen.top);
  const recorridoX = Math.max(0, pantalla.width - z.ancho - 24);
  const recorridoY = Math.max(0, z.bottom - z.top - z.alto);
  const centroX = recorridoX / 2;
  const centroY = recorridoY / 2;

  const x = useSharedValue(centroX);
  const y = useSharedValue(centroY);
  const ancha = useSharedValue(1);
  const alta = useSharedValue(1);

  useEffect(() => {
    if (quieto || !libre || recorridoX <= 0 || recorridoY <= 0) return;
    const recta = Easing.linear;
    const cae = Easing.in(Easing.quad);
    const sube = Easing.out(Easing.quad);
    // Desde el centro: medio cruce a la derecha y luego de pared a pared sin fin.
    x.value = withSequence(
      withTiming(recorridoX, { duration: CRUCE_MS / 2, easing: recta }),
      withRepeat(withSequence(withTiming(0, { duration: CRUCE_MS, easing: recta }), withTiming(recorridoX, { duration: CRUCE_MS, easing: recta })), -1),
    );
    // Desde el centro cae al piso; después, piso → techo → piso con gravedad.
    const primera = CAIDA_MS * Math.sqrt(0.5);
    y.value = withSequence(
      withTiming(recorridoY, { duration: primera, easing: cae }),
      withRepeat(withSequence(withTiming(0, { duration: CAIDA_MS, easing: sube }), withTiming(recorridoY, { duration: CAIDA_MS, easing: cae })), -1),
    );
    // El aplastón al tocar el piso, en el mismo compás.
    const golpe = (a: number) => withSequence(withTiming(a, { duration: APLASTA_MS }), withTiming(1, { duration: APLASTA_MS * 1.6 }));
    const ciclo = (a: number) => withSequence(golpe(a), withDelay(2 * CAIDA_MS - APLASTA_MS * 2.6, withTiming(1, { duration: 0 })));
    ancha.value = withDelay(primera, withRepeat(ciclo(1.22), -1));
    alta.value = withDelay(primera, withRepeat(ciclo(0.74), -1));
  }, [quieto, libre, recorridoX, recorridoY, x, y, ancha, alta]);

  const estilo = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scaleX: ancha.value }, { scaleY: alta.value }],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ position: "absolute", left: 12, top: z.top, width: z.ancho, height: z.alto, transformOrigin: "50% 100%", opacity: libre || quieto ? 1 : 0 }, estilo]}>
        <Svg width={z.ancho} height={z.alto} viewBox={VEINTITRES_MARCO}>
          <Path d={VEINTITRES_TRAZO} fill={MAGENTA} />
        </Svg>
      </Animated.View>
    </View>
  );
}
