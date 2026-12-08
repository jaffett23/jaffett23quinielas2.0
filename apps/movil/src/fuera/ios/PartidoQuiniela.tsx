/**
 * Live Activity de la quiniela (iOS). Elegido por Braulio el 8 de diciembre de 2026
 * (docs/etapa-6/49-widgets.html, «Lo elegido»): la tarjeta de A en la pantalla de bloqueo; en la
 * Isla compacta, tu prenda local con el marcador y, a la derecha, el minuto (ajuste de las 11:08);
 * la Isla mínima, el minuto; la desplegada y la tarjeta chica del reloj, de A.
 *
 * Reglas de la casa que aquí cambian de forma, no de fondo:
 *   · La función viaja como TEXTO a la extensión (directiva 'widget'): no puede importar nada.
 *     Los colores son los de tema.ts escritos a mano y los textos van en los dos idiomas;
 *     `fuera-espejo.test.ts` comprueba que no se separen de tema.ts ni de textos/.
 *   · La prenda es la silueta de jersey del sistema (SF Symbols «tshirt») con los dos colores del
 *     equipo: nunca un escudo. El dibujo de ui/Prenda.tsx no cabe aquí (@expo/ui solo trae figuras
 *     básicas) y una imagen exigiría la ruta del aparato, que el servidor no conoce.
 *   · Las cifras van en SF Rounded Heavy: Bricolage no llega a la extensión (sin verificar que
 *     se pueda; el plugin no copia fuentes).
 *   · El reloj corre en el teléfono (`Text` con `timerInterval`, sin horas: «65:12» y no «1:05:12»;
 *     `showsHours` lo agrega patches/@expo+ui). El servidor solo lo corrige si se desfasa más de un
 *     minuto (D6).
 */
import { Circle, HStack, Image, RoundedRectangle, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { activityBackgroundTint, background, cornerRadius, font, foregroundStyle, frame, lineLimit, monospacedDigit, opacity, padding } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";
import type { PropsQuiniela } from "@jaffett23/reglas";

export type PropsTarjetaQuiniela = PropsQuiniela & { idioma?: "es" | "en" };
export const NOMBRE = "PartidoQuiniela";

const PartidoQuiniela = (p: PropsTarjetaQuiniela, env: LiveActivityEnvironment) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", magentaTinta: "#C81F78", tinta: "#0C0B12", tinta2: "#5F5C6B", tinta3: "#8E8B99", lima: "#D8FF5E", verde: "#18A058" }; /* fin */
  /* espejo:textos */ const TX = { es: { tu: "Tú", final: "Final" }, en: { tu: "You", final: "Final" } }; /* fin */
  /* espejo:ligas */ const LIGAS: Record<string, string> = { nfl: "NFL", "liga-mx": "Liga MX", laliga: "LaLiga", premier: "Premier", "serie-a": "Serie A", champions: "Champions" }; /* fin */
  const T = p.idioma === "en" ? TX.en : TX.es;
  const liga = LIGAS[p.liga] ?? p.liga;
  const corre = p.reloj.desde != null && !p.final;
  const quieto = p.final ? T.final : p.reloj.texto;
  const oscuro = env.colorScheme === "dark";
  const tinta = oscuro ? "#FFFFFF" : C.tinta;
  const tenue = oscuro ? "#FFFFFFA6" : C.tinta2;
  const velo = oscuro ? "#FFFFFF1F" : "#0C0B1212";
  const cifra = (tam: number) => font({ size: tam, weight: "heavy", design: "rounded" });

  const Prenda = ({ e, t }: { e: PropsQuiniela["local"]; t: number }) => (
    <ZStack modifiers={[frame({ width: t, height: t })]}>
      <Image systemName="tshirt.fill" size={t} color={e.c1 ?? C.tinta3} />
      <Image systemName="tshirt" size={t} color={e.c2 ?? "#0C0B1240"} />
    </ZStack>
  );

  // El minuto que corre solo. Sin horas: pasado el 60 se lee «65:12».
  const Reloj = ({ tam, color, ancho }: { tam: number; color: string; ancho: number }) =>
    corre ? (
      <Text
        timerInterval={{ lower: new Date(p.reloj.desde ?? 0), upper: new Date((p.reloj.desde ?? 0) + 4 * 3600 * 1000) }}
        countsDown={false}
        {...{ showsHours: false }}
        modifiers={[font({ size: tam, weight: "bold" }), monospacedDigit(), foregroundStyle(color), frame({ width: ancho, alignment: "trailing" })]}
      />
    ) : (
      <Text modifiers={[font({ size: tam, weight: "bold" }), foregroundStyle(tenue), lineLimit(1)]}>{quieto}</Text>
    );

  const Sello = () => (
    <ZStack modifiers={[frame({ width: 18, height: 18 })]}>
      <RoundedRectangle cornerRadius={6} modifiers={[foregroundStyle(C.magenta)]} />
      <Text modifiers={[font({ size: 10, weight: "heavy", design: "rounded" }), foregroundStyle("#FFFFFF")]}>23</Text>
    </ZStack>
  );

  const Casillas = ({ on, off }: { on: string; off: string }) => (
    <HStack spacing={3}>
      {p.casillas.map((ok, i) => <RoundedRectangle key={i} cornerRadius={3} modifiers={[foregroundStyle(ok ? on : off), frame({ width: 16, height: 6 })]} />)}
    </HStack>
  );

  const Marcador = ({ tam, prenda, color }: { tam: number; prenda: number; color: string }) => (
    <HStack spacing={8}>
      <Prenda e={p.local} t={prenda} />
      <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle(color)]}>{p.local.abrev}</Text>
      <Spacer />
      <Text modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(color)]}>{p.gl}</Text>
      <Text modifiers={[cifra(tam * 0.7), foregroundStyle(color), opacity(0.3)]}>–</Text>
      <Text modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(color)]}>{p.gv}</Text>
      <Spacer />
      <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle(color)]}>{p.visitante.abrev}</Text>
      <Prenda e={p.visitante} t={prenda} />
    </HStack>
  );

  const Tu = ({ fondo, color }: { fondo: string; color: string }) => (
    <HStack spacing={5} modifiers={[padding({ horizontal: 10, vertical: 5 }), background(fondo), cornerRadius(14)]}>
      <Text modifiers={[font({ size: 12.5, weight: "semibold" }), foregroundStyle(color)]}>{T.tu}</Text>
      <Text modifiers={[cifra(14), foregroundStyle(color)]}>{`${p.tu[0]}–${p.tu[1]}`}</Text>
    </HStack>
  );

  return {
    // Pantalla de bloqueo: la tarjeta de A.
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 14 }), activityBackgroundTint(oscuro ? "#0C0B12D1" : "#FFFFFFDB")]}>
        <HStack spacing={6}>
          <Sello />
          <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(tenue)]}>{liga}</Text>
          <Spacer />
          {corre ? <Circle modifiers={[foregroundStyle(oscuro ? C.lima : C.magentaTinta), frame({ width: 6, height: 6 })]} /> : null}
          <Reloj tam={12} color={oscuro ? C.lima : C.magentaTinta} ancho={44} />
        </HStack>
        <Marcador tam={40} prenda={26} color={tinta} />
        <HStack spacing={8}>
          <Tu fondo={velo} color={tinta} />
          <Spacer />
          <Casillas on={oscuro ? C.lima : C.verde} off={velo} />
          <Text modifiers={[cifra(24), foregroundStyle(tinta)]}>{`+${p.puntos}`}</Text>
        </HStack>
      </VStack>
    ),
    // El reloj y CarPlay: la tarjeta chica de A.
    bannerSmall: (
      <VStack spacing={4} modifiers={[padding({ all: 10 })]}>
        <HStack>
          <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle("#FFFFFFB3")]}>{`${p.local.abrev} · ${p.visitante.abrev}`}</Text>
          <Spacer />
          <Reloj tam={11} color="#FFFFFFB3" ancho={40} />
        </HStack>
        <HStack>
          <Text modifiers={[cifra(22), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{`${p.gl}–${p.gv}`}</Text>
          <Spacer />
          <Text modifiers={[cifra(18), foregroundStyle(C.lima)]}>{`+${p.puntos}`}</Text>
        </HStack>
      </VStack>
    ),
    // Isla compacta (C con el minuto): tu prenda local y el marcador; el minuto en lima.
    compactLeading: (
      <HStack spacing={5}>
        <Prenda e={p.local} t={18} />
        <Text modifiers={[cifra(14), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{`${p.gl}–${p.gv}`}</Text>
      </HStack>
    ),
    compactTrailing: (
      <HStack spacing={4}>
        {corre ? <Circle modifiers={[foregroundStyle(C.lima), frame({ width: 6, height: 6 })]} /> : null}
        <Reloj tam={14} color={C.lima} ancho={44} />
      </HStack>
    ),
    minimal: <Reloj tam={12} color={C.lima} ancho={36} />,
    // Isla desplegada de A.
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 6 })]}>
        <Sello />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle("#FFFFFF99")]}>{liga}</Text>
      </HStack>
    ),
    expandedTrailing: (
      <HStack spacing={5} modifiers={[padding({ trailing: 6 })]}>
        {corre ? <Circle modifiers={[foregroundStyle(C.lima), frame({ width: 6, height: 6 })]} /> : null}
        <Reloj tam={12} color={C.lima} ancho={44} />
      </HStack>
    ),
    expandedBottom: (
      <VStack spacing={10} modifiers={[padding({ horizontal: 6, bottom: 4 })]}>
        <Marcador tam={32} prenda={24} color="#FFFFFF" />
        <HStack>
          <Tu fondo="#FFFFFF1F" color="#FFFFFF" />
          <Spacer />
          <Casillas on={C.lima} off="#FFFFFF29" />
          <Text modifiers={[cifra(22), foregroundStyle(C.lima)]}>{`+${p.puntos}`}</Text>
        </HStack>
      </VStack>
    ),
  };
};

/** El diseño tal cual (texto, tras la directiva 'widget'), para la tarjeta de prueba del diagnóstico. */
export const disenoQuiniela = PartidoQuiniela;
export default createLiveActivity<PropsTarjetaQuiniela>(NOMBRE, PartidoQuiniela);
