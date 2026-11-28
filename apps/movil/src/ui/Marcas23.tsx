/** Las marcas de Google y Apple de los botones de acceso, y el aviso de una línea. */
import { StyleSheet, Text } from "react-native";
import Svg, { Path } from "react-native-svg";
import { color, fuente } from "@/tema";
import { t, type ClaveAviso } from "@/textos";

export const IconoGoogle = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24">
    <Path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.800h5.400a4.600 4.600 0 0 1-2 3v2.500h3.200c1.900-1.700 3-4.300 3-7.300z" />
    <Path fill="#34A853" d="M12 22c2.700 0 5-.9 6.600-2.400l-3.200-2.500c-.9.600-2 1-3.400 1-2.600 0-4.800-1.800-5.600-4.100H3.100v2.600A10 10 0 0 0 12 22z" />
    <Path fill="#FBBC05" d="M6.400 14c-.2-.6-.3-1.300-.3-2s.1-1.400.3-2V7.400H3.100a10 10 0 0 0 0 9.200z" />
    <Path fill="#EA4335" d="M12 5.900c1.500 0 2.800.5 3.800 1.500l2.900-2.900A10 10 0 0 0 3.100 7.400L6.400 10c.8-2.300 3-4.100 5.600-4.100z" />
  </Svg>
);

export const IconoApple = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24">
    <Path fill="#fff" d="M16.400 12.600c0-2.300 1.900-3.400 2-3.500-1.100-1.600-2.800-1.800-3.400-1.800-1.400-.1-2.800.9-3.500.9s-1.800-.8-3-.8c-1.500 0-3 .9-3.800 2.300-1.600 2.800-.4 7 1.200 9.300.8 1.100 1.700 2.400 2.900 2.300 1.200 0 1.600-.7 3-.7s1.800.7 3 .7 2-1.100 2.800-2.300c.9-1.300 1.200-2.500 1.300-2.600-.1 0-2.500-1-2.500-3.800zM14.100 5.800c.6-.8 1.100-1.900.9-3-.9 0-2.100.6-2.700 1.400-.6.700-1.100 1.800-1 2.800 1 .1 2.100-.5 2.800-1.200z" />
  </Svg>
);

export type Aviso = { clave: ClaveAviso; tono: "error" | "info" } | null;

export function LineaAviso({ aviso }: { aviso: Aviso }) {
  if (!aviso) return null;
  return (
    <Text style={[e.aviso, aviso.tono === "error" ? e.error : e.info]} accessibilityLiveRegion="polite" role="alert" testID="aviso">
      {t.aviso[aviso.clave]}
    </Text>
  );
}

const e = StyleSheet.create({
  aviso: { fontFamily: fuente.textoMedio, fontSize: 13 },
  error: { color: color.rojoTinta },
  info: { color: color.tinta2 },
});
