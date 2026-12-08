/**
 * Widget chico «Cierra pronto» (iOS) y su versión rectangular de la pantalla de bloqueo.
 * Variante C «Mixto», elegida por Braulio el 8 de diciembre de 2026 (docs/etapa-6/49-widgets.html):
 * fondo magenta, la cuenta atrás en grande y cuántos te faltan. Se configura por liga (iOS 17+);
 * sin elegir, la que cierra antes. La cuenta atrás la corre el sistema: siempre está al día;
 * «te faltan» es el de tu último vistazo a la app. Qué datos lleva: packages/reglas/src/widgets.ts.
 */
import { HStack, RoundedRectangle, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { background, containerBackground, cornerRadius, font, foregroundStyle, frame, lineLimit, monospacedDigit, padding } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { PropsWidgets } from "@jaffett23/reglas";

export const NOMBRE = "CierraPronto";
export type ConfigLiga = { liga?: string };

const CierraPronto = (p: PropsWidgets, env: WidgetEnvironment<ConfigLiga>) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", magentaTinta: "#C81F78" }; /* fin */
  const elegida = env.configuration?.liga;
  const l = (elegida && elegida !== "auto" ? p.ligas.find((x) => x.clave === elegida) : undefined) ?? p.ligas[0];
  const cifra = (tam: number) => font({ size: tam, weight: "heavy", design: "rounded" });
  const faltan = l ? p.t.faltan.replace("{n}", String(l.faltan)).replace("{m}", String(l.partidos)) : "";

  const Cuenta = ({ tam, color }: { tam: number; color: string }) =>
    l && l.cierre != null ? (
      <Text timerInterval={{ lower: new Date(Math.min(p.escrito, l.cierre)), upper: new Date(l.cierre) }} countsDown
        modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(color), lineLimit(1)]} />
    ) : (
      <Text modifiers={[cifra(tam), foregroundStyle(color)]}>{l && l.faltan === 0 ? p.t.listo : "—"}</Text>
    );

  if (env.widgetFamily === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={1}>
        <Text modifiers={[font({ size: 13, weight: "semibold" }), lineLimit(1)]}>{l ? `${l.nombre} · ${p.t.cierraEn}` : p.t.sinLigas}</Text>
        <Cuenta tam={20} color="#FFFFFF" />
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={0} modifiers={[padding({ all: 2 }), frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }),
      containerBackground({ type: "linearGradient", colors: ["#F45AA8", C.magenta], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } }, "widget")]}>
      <HStack spacing={6}>
        <ZStack modifiers={[frame({ width: 18, height: 18 })]}>
          <RoundedRectangle cornerRadius={6} modifiers={[foregroundStyle("#FFFFFF")]} />
          <Text modifiers={[font({ size: 10, weight: "heavy", design: "rounded" }), foregroundStyle(C.magenta)]}>23</Text>
        </ZStack>
        <Text modifiers={[font({ size: 12, weight: "bold" }), foregroundStyle("#FFFFFFD9"), lineLimit(1)]}>{l ? l.nombre : p.t.sinLigas}</Text>
      </HStack>
      <Spacer />
      <Text modifiers={[font({ size: 11.5, weight: "bold" }), foregroundStyle(C.magentaTinta), padding({ horizontal: 9, vertical: 3 }), background("#FFFFFF"), cornerRadius(10)]}>{p.t.cierraEn}</Text>
      <Cuenta tam={26} color="#FFFFFF" />
      <Spacer />
      <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle("#FFFFFFD9"), lineLimit(1)]}>{faltan}</Text>
    </VStack>
  );
};

export default createWidget<PropsWidgets, ConfigLiga>(NOMBRE, CierraPronto);
