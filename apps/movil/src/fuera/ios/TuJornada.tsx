/**
 * Widget mediano (iOS) y el circular de la pantalla de bloqueo. Variante C «Mixto» (8 de diciembre
 * de 2026): a la izquierda la cuenta atrás de la liga (la que cierra antes o la que elegiste), a la
 * derecha tus puntos de la jornada contra los de Pronos. El circular: tus puntos de la jornada.
 * Los puntos son los de tu último vistazo a la app (solo partidos ya calificados).
 */
import { Capsule, HStack, RoundedRectangle, Spacer, Text, VStack, ZStack, Rectangle } from "@expo/ui/swift-ui";
import { background, containerBackground, cornerRadius, font, foregroundStyle, frame, lineLimit, monospacedDigit, opacity, padding } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { PropsWidgets } from "@jaffett23/reglas";

export const NOMBRE = "TuJornada";
export type ConfigLiga = { liga?: string };

const TuJornada = (p: PropsWidgets, env: WidgetEnvironment<ConfigLiga>) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", magentaTinta: "#C81F78", tinta: "#0C0B12", tinta2: "#5F5C6B", tinta3: "#8E8B99", lima: "#D8FF5E", limaTinta: "#24330A" }; /* fin */
  const elegida = env.configuration?.liga;
  const l = (elegida && elegida !== "auto" ? p.ligas.find((x) => x.clave === elegida) : undefined) ?? p.ligas[0];
  // A más de un día, «5 d 22 h», calculado a la hora de cada entrada de la línea de tiempo (la app
  // escribe una por hora). Dentro del último día, el reloj que corre: «7:41:12». El estilo
  // relativo del sistema salía en inglés (la extensión no declara idiomas hasta la 2.1.1) y se cortaba.
  const plazo = (cierre: number) => {
    const resta = cierre - ((env as { date?: Date }).date?.getTime() ?? p.escrito);
    if (resta <= 86_400_000) return { timerInterval: { lower: new Date(Math.min(p.escrito, cierre)), upper: new Date(cierre) }, countsDown: true };
    const horas = Math.floor(resta / 3_600_000);
    return { children: `${Math.floor(horas / 24)} d ${horas % 24} h` };
  };
  // Pantalla de inicio «tintada» o «transparente» (iOS 18+): el sistema pinta todo de un solo
  // color y un relleno se vuelve un bloque que tapa el texto que lleva encima (9 dic 2026). Ahí
  // los rellenos van a media opacidad y las píldoras sin fondo.
  const tinte = /accent|vibrant/i.test(String(env.widgetRenderingMode ?? ""));
  const cifra = (tam: number) => font({ size: tam, weight: "heavy", design: "rounded" });
  const mios = l ? l.mios : 0;
  const pronos = l ? l.pronos : 0;

  if (env.widgetFamily === "accessoryCircular") {
    return (
      <VStack spacing={0}>
        <Text modifiers={[cifra(20), monospacedDigit()]}>{`${mios}`}</Text>
        <Text modifiers={[font({ size: 9, weight: "semibold" })]}>{p.t.pts}</Text>
      </VStack>
    );
  }

  const oscuro = env.colorScheme === "dark";
  const tinta = oscuro ? "#FFFFFF" : C.tinta;
  const tenue = oscuro ? "#FFFFFFA6" : C.tinta2;
  const linea = oscuro ? "#FFFFFF26" : "#140A281A";
  const ANCHO = 130;
  const suma = mios + pronos;
  const anchoMio = suma === 0 ? ANCHO / 2 : Math.max(8, Math.min(ANCHO - 8, (ANCHO * mios) / suma));
  const faltan = l ? p.t.faltan.replace("{n}", String(l.faltan)).replace("{m}", String(l.partidos)) : "";

  return (
    <HStack spacing={12} modifiers={[padding({ all: 2 }), frame({ maxWidth: Infinity, maxHeight: Infinity }), containerBackground(oscuro ? C.tinta : "#FFFFFF", "widget")]}>
      <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" })]}>
        <HStack spacing={6}>
          <ZStack modifiers={[frame({ width: 18, height: 18 })]}>
            <RoundedRectangle cornerRadius={6} modifiers={[foregroundStyle(C.magenta), opacity(tinte ? 0.3 : 1)]} />
            <Text modifiers={[font({ size: 10, weight: "heavy", design: "rounded" }), foregroundStyle("#FFFFFF")]}>23</Text>
          </ZStack>
          <Text modifiers={[font({ size: 12, weight: "bold" }), foregroundStyle(tenue), lineLimit(1)]}>{l ? l.nombre : p.t.sinLigas}</Text>
        </HStack>
        <Spacer />
        <Text modifiers={tinte ? [font({ size: 11.5, weight: "bold" }), opacity(0.7), padding({ vertical: 3 })] : [font({ size: 11.5, weight: "bold" }), foregroundStyle(C.limaTinta), padding({ horizontal: 9, vertical: 3 }), background(C.lima), cornerRadius(10)]}>{p.t.cierraEn}</Text>
        {l && l.cierre != null ? (
          <Text {...plazo(l.cierre)}
            modifiers={[cifra(22), monospacedDigit(), foregroundStyle(tinta), lineLimit(1)]} />
        ) : (
          <Text modifiers={[cifra(22), foregroundStyle(tinta)]}>{l && l.faltan === 0 ? p.t.listo : "—"}</Text>
        )}
        <Spacer />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(tenue), lineLimit(1)]}>{faltan}</Text>
      </VStack>
      <Rectangle modifiers={[foregroundStyle(linea), frame({ width: 1 })]} />
      <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" })]}>
        <Text modifiers={[font({ size: 12, weight: "bold" }), foregroundStyle(tenue), lineLimit(1)]}>{p.t.tuJornada}</Text>
        <Spacer />
        <Text modifiers={[cifra(38), monospacedDigit(), foregroundStyle(tinta)]}>{`${mios}`}</Text>
        <Spacer />
        <HStack>
          <Text modifiers={[font({ size: 11.5, weight: "semibold" }), foregroundStyle(tinta)]}>{`${p.t.tu} ${mios}`}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 11.5, weight: "semibold" }), foregroundStyle(tenue)]}>{`${p.t.pronos} ${pronos}`}</Text>
        </HStack>
        <HStack spacing={0} modifiers={[frame({ width: ANCHO, height: 8 }), cornerRadius(4)]}>
          <Capsule modifiers={[foregroundStyle(C.magenta), frame({ width: anchoMio, height: 8 })]} />
          <Capsule modifiers={[foregroundStyle(C.tinta3), frame({ width: ANCHO - anchoMio, height: 8 }), opacity(tinte ? 0.3 : 1)]} />
        </HStack>
      </VStack>
    </HStack>
  );
};

export default createWidget<PropsWidgets, ConfigLiga>(NOMBRE, TuJornada);
