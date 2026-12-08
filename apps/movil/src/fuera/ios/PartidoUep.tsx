/**
 * Live Activity de Último en pie (iOS). Elegido por Braulio el 8 de diciembre de 2026
 * (docs/etapa-6/49-widgets.html, «Lo elegido»): la tarjeta de C sin el anillo del tiempo, con el
 * borde del color de cómo va tu equipo; la Isla compacta de B (tus vidas y el marcador con su
 * punto de color) y la desplegada de A. Gana el turno a la quiniela cuando te puede costar una
 * vida (D2). Las mismas reglas de forma que PartidoQuiniela.tsx: función en texto, colores y
 * textos en espejo (fuera-espejo.test.ts), prenda de SF Symbols, cifras en SF Rounded.
 */
import { Circle, HStack, Image, RoundedRectangle, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, lineLimit, monospacedDigit, opacity, padding, strokeBorder } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";
import type { PropsUep } from "@jaffett23/reglas";

export type PropsTarjetaUep = PropsUep & { idioma?: "es" | "en" };
export const NOMBRE = "PartidoUep";

const PartidoUep = (p: PropsTarjetaUep, env: LiveActivityEnvironment) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", tinta: "#0C0B12", tinta2: "#5F5C6B", tinta3: "#8E8B99", rojo: "#E5484D", verde: "#18A058", ambar: "#F5A524", ambarTinta: "#B87400" }; /* fin */
  /* espejo:textos */ const TX = {
    es: { final: "Final", ultimoEnPie: "Último en pie", gana: "Va ganando", empata: "Va empatando", pierde: "Va perdiendo", sigue: "Sigues en pie", cae: "Una vida menos" },
    en: { final: "Final", ultimoEnPie: "Last One Standing", gana: "Winning", empata: "Drawing", pierde: "Losing", sigue: "Still standing", cae: "One life lost" },
  }; /* fin */
  const T = p.idioma === "en" ? TX.en : TX.es;
  const GRIS = "#6E6B78";
  const tono = p.estado === "gana" || p.estado === "sigue" ? C.verde : p.estado === "empata" ? C.ambar : p.estado === "pierde" ? C.rojo : GRIS;
  // Sobre blanco, el ámbar se lee en su tinta.
  const tonoTexto = p.estado === "empata" ? C.ambarTinta : tono;
  const estado = T[p.estado];
  const mio = p.lado === "local" ? p.local : p.visitante;
  const corre = p.reloj.desde != null && !p.final;
  const oscuro = env.colorScheme === "dark";
  const tinta = oscuro ? "#FFFFFF" : C.tinta;
  const tenue = oscuro ? "#FFFFFFA6" : C.tinta2;
  const cifra = (tam: number) => font({ size: tam, weight: "heavy", design: "rounded" });
  const total = Math.max(5, p.vidas);

  const Prenda = ({ e, t }: { e: PropsUep["local"]; t: number }) => (
    <ZStack modifiers={[frame({ width: t, height: t })]}>
      <Image systemName="tshirt.fill" size={t} color={e.c1 ?? C.tinta3} />
      <Image systemName="tshirt" size={t} color={e.c2 ?? "#0C0B1240"} />
    </ZStack>
  );

  const Reloj = ({ tam, color }: { tam: number; color: string }) =>
    corre ? (
      <Text
        timerInterval={{ lower: new Date(p.reloj.desde ?? 0), upper: new Date((p.reloj.desde ?? 0) + 4 * 3600 * 1000) }}
        countsDown={false}
        {...{ showsHours: false }}
        modifiers={[font({ size: tam, weight: "bold" }), monospacedDigit(), foregroundStyle(color), frame({ width: tam * 3.6, alignment: "trailing" })]}
      />
    ) : (
      <Text modifiers={[font({ size: tam, weight: "bold" }), foregroundStyle(color), lineLimit(1)]}>{p.final ? T.final : p.reloj.texto}</Text>
    );

  // El que está en juego (va empatando o perdiendo) se ve a medias: es el que puedes perder.
  const Vidas = ({ t }: { t: number }) => (
    <HStack spacing={2}>
      {Array.from({ length: total }, (_, i) => (
        <Image key={i} systemName={i < p.vidas ? "heart.fill" : "heart"} size={t} color={C.rojo}
          modifiers={[opacity(i >= p.vidas ? 0.45 : p.riesgo && i === p.vidas - 1 ? 0.55 : 1)]} />
      ))}
    </HStack>
  );

  const Sello = () => (
    <ZStack modifiers={[frame({ width: 18, height: 18 })]}>
      <RoundedRectangle cornerRadius={6} modifiers={[foregroundStyle(C.magenta)]} />
      <Text modifiers={[font({ size: 10, weight: "heavy", design: "rounded" }), foregroundStyle("#FFFFFF")]}>23</Text>
    </ZStack>
  );

  const marcador = `${p.gl}–${p.gv}`;

  return {
    // Pantalla de bloqueo: C sin anillo, con el borde del estado.
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 14 }), containerBackground(oscuro ? "#0C0B12D1" : "#FFFFFFE0", "widget"),
        strokeBorder({ content: tono, style: { lineWidth: 2 }, shape: "containerRelativeShape" })]}>
        <HStack spacing={6}>
          <Sello />
          <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(tenue)]}>{T.ultimoEnPie}</Text>
          <Spacer />
          <Vidas t={14} />
        </HStack>
        <HStack spacing={8}>
          <Prenda e={p.local} t={p.lado === "local" ? 40 : 30} />
          <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle(tinta)]}>{p.local.abrev}</Text>
          <Spacer />
          <Text modifiers={[cifra(40), monospacedDigit(), foregroundStyle(tinta)]}>{p.gl}</Text>
          <Text modifiers={[cifra(28), foregroundStyle(tinta), opacity(0.3)]}>–</Text>
          <Text modifiers={[cifra(40), monospacedDigit(), foregroundStyle(tinta)]}>{p.gv}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle(tinta)]}>{p.visitante.abrev}</Text>
          <Prenda e={p.visitante} t={p.lado === "visitante" ? 40 : 30} />
        </HStack>
        <HStack>
          <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle(oscuro ? tono : tonoTexto)]}>{estado}</Text>
          <Spacer />
          <Reloj tam={12} color={tenue} />
        </HStack>
      </VStack>
    ),
    bannerSmall: (
      <VStack spacing={4} modifiers={[padding({ all: 10 })]}>
        <HStack>
          <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle(tono)]}>{estado}</Text>
          <Spacer />
          <Reloj tam={11} color="#FFFFFFB3" />
        </HStack>
        <HStack>
          <Text modifiers={[cifra(22), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{marcador}</Text>
          <Spacer />
          <Image systemName="heart.fill" size={14} color={C.rojo} />
          <Text modifiers={[cifra(18), foregroundStyle("#FFFFFF")]}>{`${p.vidas}`}</Text>
        </HStack>
      </VStack>
    ),
    // Isla compacta de B: tus vidas; el marcador y el punto del estado.
    compactLeading: (
      <HStack spacing={5}>
        <Image systemName="heart.fill" size={15} color={C.rojo} />
        <Text modifiers={[cifra(14), foregroundStyle("#FFFFFF")]}>{`${p.vidas}`}</Text>
      </HStack>
    ),
    compactTrailing: (
      <HStack spacing={5}>
        <Text modifiers={[cifra(14), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{marcador}</Text>
        <Circle modifiers={[foregroundStyle(tono), frame({ width: 8, height: 8 })]} />
      </HStack>
    ),
    minimal: (
      <ZStack>
        <Circle modifiers={[foregroundStyle(tono), frame({ width: 22, height: 22 }), opacity(0.35)]} />
        <Text modifiers={[cifra(12), foregroundStyle("#FFFFFF")]}>{`${p.vidas}`}</Text>
      </ZStack>
    ),
    // Isla desplegada de A: tu prenda, cómo va y tus vidas.
    expandedBottom: (
      <HStack spacing={10} modifiers={[padding({ horizontal: 8, bottom: 4 })]}>
        <Prenda e={mio} t={30} />
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle(tono)]}>{estado}</Text>
          <Text modifiers={[font({ size: 12, weight: "medium" }), foregroundStyle("#FFFFFFB3")]}>{`${p.local.abrev} ${marcador} ${p.visitante.abrev}`}</Text>
        </VStack>
        <Spacer />
        <Vidas t={13} />
      </HStack>
    ),
    expandedTrailing: <Reloj tam={12} color="#FFFFFFB3" />,
  };
};

export default createLiveActivity<PropsTarjetaUep>(NOMBRE, PartidoUep);
