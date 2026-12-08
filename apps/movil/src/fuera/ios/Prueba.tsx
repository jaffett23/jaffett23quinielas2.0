/**
 * Solo para el diagnóstico de la 2.1.0 interna (8 de diciembre de 2026): la tarjeta del servidor
 * sale en negro mientras los widgets ya dibujan. Dos tarjetas locales lo separan:
 *   · PruebaTexto: un texto y nada más. Si sale negra, ninguna Live Activity dibuja.
 *   · PruebaCopia: el diseño de la quiniela, arrancado desde la app. Si sale y la del servidor
 *     no, el problema es el arranque remoto; si no sale, es el diseño.
 * Se quita en cuanto se encuentre la causa.
 */
import { Text, VStack } from "@expo/ui/swift-ui";
import { activityBackgroundTint, font, foregroundStyle, padding } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity } from "expo-widgets";
import { disenoQuiniela, type PropsTarjetaQuiniela } from "./PartidoQuiniela";

type PropsTexto = { texto: string };

const PruebaTexto = (p: PropsTexto) => {
  "widget";
  return {
    banner: (
      <VStack modifiers={[padding({ all: 16 }), activityBackgroundTint("#EF3093")]}>
        <Text modifiers={[font({ size: 18, weight: "bold" }), foregroundStyle("#FFFFFF")]}>{p.texto}</Text>
      </VStack>
    ),
    compactLeading: <Text modifiers={[foregroundStyle("#FFFFFF")]}>P</Text>,
    compactTrailing: <Text modifiers={[foregroundStyle("#D8FF5E")]}>1</Text>,
    minimal: <Text modifiers={[foregroundStyle("#D8FF5E")]}>P</Text>,
    expandedBottom: <Text modifiers={[foregroundStyle("#FFFFFF")]}>{p.texto}</Text>,
  };
};

export const pruebaTexto = createLiveActivity<PropsTexto>("PruebaTexto", PruebaTexto);
export const pruebaCopia = createLiveActivity<PropsTarjetaQuiniela>("PruebaCopia", disenoQuiniela);
