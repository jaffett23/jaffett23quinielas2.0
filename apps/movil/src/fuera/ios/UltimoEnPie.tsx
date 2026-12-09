/**
 * Widget chico «Último en pie» (iOS). Variante C «Mixto» (8 de diciembre de 2026): la otra opción
 * del chico. Tu equipo de la jornada con su prenda, tus vidas y la cuenta atrás de su cierre.
 * Las vidas son las de tu último vistazo a la app; la cuenta atrás la corre el sistema.
 */
import { HStack, Image, RoundedRectangle, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, lineLimit, monospacedDigit, opacity, padding } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { PropsWidgets } from "@jaffett23/reglas";

export const NOMBRE = "UltimoEnPie";

const UltimoEnPie = (p: PropsWidgets, env: WidgetEnvironment) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", tinta: "#0C0B12", tinta2: "#5F5C6B", tinta3: "#8E8B99", rojo: "#E5484D" }; /* fin */
  const u = p.uep;
  const oscuro = env.colorScheme === "dark";
  const tinta = oscuro ? "#FFFFFF" : C.tinta;
  const tenue = oscuro ? "#FFFFFFA6" : C.tinta2;
  const vidas = u ? u.vidas : 0;
  const total = Math.max(5, vidas);
  // Pantalla de inicio «tintada» o «transparente» (iOS 18+): el sistema pinta todo de un solo
  // color y un relleno se vuelve un bloque que tapa el texto que lleva encima (9 dic 2026). Ahí
  // los rellenos van a media opacidad y las píldoras sin fondo.
  const tinte = /accent|vibrant/i.test(String(env.widgetRenderingMode ?? ""));
  // A más de un día, «5 d 22 h», calculado a la hora de cada entrada de la línea de tiempo (la app
  // escribe una por hora). Dentro del último día, el reloj que corre: «7:41:12». El estilo
  // relativo del sistema salía en inglés (la extensión no declara idiomas hasta la 2.1.1) y se cortaba.
  const plazo = (cierre: number) => {
    const resta = cierre - ((env as { date?: Date }).date?.getTime() ?? p.escrito);
    if (resta <= 86_400_000) return { timerInterval: { lower: new Date(Math.min(p.escrito, cierre)), upper: new Date(cierre) }, countsDown: true };
    const horas = Math.floor(resta / 3_600_000);
    return { children: `${Math.floor(horas / 24)} d ${horas % 24} h` };
  };

  return (
    <VStack alignment="leading" spacing={0} modifiers={[padding({ all: 2 }), frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: "leading" }),
      containerBackground(oscuro ? C.tinta : "#FFFFFF", "widget")]}>
      <HStack spacing={6}>
        <ZStack modifiers={[frame({ width: 18, height: 18 })]}>
          <RoundedRectangle cornerRadius={6} modifiers={[foregroundStyle(C.magenta), opacity(tinte ? 0.3 : 1)]} />
          <Text modifiers={[font({ size: 10, weight: "heavy", design: "rounded" }), foregroundStyle("#FFFFFF")]}>23</Text>
        </ZStack>
        <Text modifiers={[font({ size: 12, weight: "bold" }), foregroundStyle(tenue), lineLimit(1)]}>{p.t.ultimoEnPie}</Text>
      </HStack>
      <Spacer />
      <HStack spacing={8}>
        {u && u.abrev ? (
          <ZStack modifiers={[frame({ width: 34, height: 34 })]}>
            <Image systemName="tshirt.fill" size={34} color={u.c1 ?? C.tinta3} />
            <Image systemName="tshirt" size={34} color={u.c2 ?? "#0C0B1240"} modifiers={[opacity(tinte ? 0 : 1)]} />
          </ZStack>
        ) : (
          <Image systemName="tshirt" size={34} color={C.tinta3} />
        )}
        <Text modifiers={[font({ size: u && u.abrev ? 17 : 13, weight: "bold" }), foregroundStyle(u && u.abrev ? tinta : tenue), lineLimit(1)]}>{u ? (u.abrev ?? p.t.sinElegir) : p.t.sinLigas}</Text>
      </HStack>
      <Spacer />
      <HStack spacing={2}>
        {Array.from({ length: total }, (_, i) => (
          <Image key={i} systemName={i < vidas ? "heart.fill" : "heart"} size={15} color={C.rojo} modifiers={[opacity(i < vidas ? 1 : 0.45)]} />
        ))}
      </HStack>
      {u && u.cierre != null ? (
        <HStack spacing={4} modifiers={[padding({ top: 4 })]}>
          <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(tenue)]}>{p.t.cierraEn}</Text>
          <Text {...plazo(u.cierre)}
            modifiers={[font({ size: 12, weight: "bold" }), monospacedDigit(), foregroundStyle(tinta), lineLimit(1)]} />
        </HStack>
      ) : null}
    </VStack>
  );
};

export default createWidget<PropsWidgets>(NOMBRE, UltimoEnPie);
