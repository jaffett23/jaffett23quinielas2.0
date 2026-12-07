/** El botón de la casa: redondeado (radio 14), con el aplastón de gelatina al pulsar. */
import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { color, fuente, gelatina, radio } from "@/tema";

/** «oro» paga con Coin; «azul» es el corazón comprado de Último en pie (Etapa 6, artefacto 44). */
type Papel = "primario" | "claro" | "oscuro" | "texto" | "oro" | "azul";
type Props = {
  texto: string;
  alPulsar: () => void;
  papel?: Papel;
  icono?: ReactNode;
  ocupado?: boolean;
  deshabilitado?: boolean;
  testID?: string;
  /** Lo que lee el lector de pantalla cuando el texto solo es una cifra. */
  etiqueta?: string;
  /** Algo después del texto: el precio en Coin de «Volver», lo tachado de una promoción. */
  alFinal?: ReactNode;
};

export function Boton({ texto, alPulsar, papel = "primario", icono, ocupado, deshabilitado, testID, etiqueta, alFinal }: Props) {
  const ancho = useSharedValue(1);
  const alto = useSharedValue(1);
  const estilo = useAnimatedStyle(() => ({ transform: [{ scaleX: ancho.value }, { scaleY: alto.value }] }));
  const inactivo = deshabilitado || ocupado;

  return (
    <Animated.View style={estilo}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={etiqueta}
        accessibilityState={{ disabled: !!inactivo, busy: !!ocupado }}
        disabled={inactivo}
        onPressIn={() => {
          ancho.value = withSpring(1.04, gelatina);
          alto.value = withSpring(0.93, gelatina);
        }}
        onPressOut={() => {
          ancho.value = withSpring(1, gelatina);
          alto.value = withSpring(1, gelatina);
        }}
        onPress={() => {
          if (Platform.OS !== "web") void Haptics.selectionAsync();
          alPulsar();
        }}
        style={[e.base, FONDO[papel], deshabilitado && e.apagado]}
      >
        {ocupado ? <ActivityIndicator color={papel === "claro" || papel === "texto" ? color.tinta : papel === "oro" ? color.oroTinta : "#fff"} /> : icono}
        {texto ? <Text style={[e.texto, papel === "claro" && e.textoTinta, papel === "texto" && e.textoEnlace, papel === "oro" && e.textoOro]}>{texto}</Text> : null}
        {ocupado ? null : alFinal}
      </Pressable>
    </Animated.View>
  );
}

const FONDO = StyleSheet.create({
  primario: { backgroundColor: color.magenta },
  oscuro: { backgroundColor: color.tinta },
  claro: { backgroundColor: "rgba(255,255,255,0.86)", borderWidth: 1, borderColor: color.linea },
  texto: { backgroundColor: "transparent", height: 32, paddingHorizontal: 4 },
  oro: { backgroundColor: color.oro, borderWidth: 1, borderColor: "rgba(184,116,0,0.35)" },
  azul: { backgroundColor: color.azul },
});

const e = StyleSheet.create({
  base: { height: 48, borderRadius: radio.boton, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  texto: { fontFamily: fuente.textoNegro, fontSize: 15, color: "#fff" },
  textoTinta: { color: color.tinta },
  textoOro: { color: color.oroTinta },
  textoEnlace: { color: color.magentaTinta, fontFamily: fuente.textoFuerte, fontSize: 13 },
  apagado: { opacity: 0.4 },
});
