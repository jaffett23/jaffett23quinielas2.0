/**
 * Live Activity de Fantasy (iOS). Elegido por Braulio el 8 de diciembre de 2026
 * (docs/etapa-6/52-fantasy-actividad.html): la tarjeta y la Isla desplegada de A (tu total, el
 * capitán con sus puntos en la píldora lima y lo último que sumaste); la Isla compacta, la mínima
 * y el reloj con el anillo de B (de tu once: lima los que ya terminaron, verde los que juegan).
 * Al cerrar la jornada, los retos logrados y cuánto subió tu presupuesto.
 *
 * Toma el turno mientras juega la Liga MX y tienes plantilla; la quiniela lo recupera con un
 * partido de otra liga y Último en pie lo gana con una vida en juego (elegirTurno, reglas).
 * Mismas reglas de forma que PartidoQuiniela.tsx: función en texto, piezas en minúscula, colores
 * y textos en espejo (fuera-espejo.test.ts), prenda de SF Symbols, cifras en SF Rounded.
 *
 * El anillo son once puntos, uno por jugador: @expo/ui no trae `trim` para dibujar el arco, y
 * once puntos dicen lo mismo («tu once») sin inventar una pieza.
 */
import { Circle, HStack, Image, RoundedRectangle, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { activityBackgroundTint, background, cornerRadius, font, foregroundStyle, frame, lineLimit, monospacedDigit, offset, padding } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";
import type { PropsFantasy } from "@jaffett23/reglas";

export type PropsTarjetaFantasy = PropsFantasy & { idioma?: "es" | "en" };
export const NOMBRE = "FantasyJornada";

const FantasyJornada = (p: PropsTarjetaFantasy, env: LiveActivityEnvironment) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", tinta: "#0C0B12", tinta2: "#5F5C6B", tinta3: "#8E8B99", lima: "#D8FF5E", limaTinta: "#24330A", verde: "#18A058", rojo: "#E5484D" }; /* fin */
  /* espejo:textos */ const TX = {
    es: { fantasy: "Fantasy", jugando: "jugando", porJugar: "por jugar", entrePartidos: "Entre partidos", final: "Final", pts: "pts", presupuesto: "Presupuesto", primero: "Tu once ya está en la cancha", capitan: "capitán", gol: "gol", asistencia: "asistencia", penal_atajado: "penal atajado", penal_fallado: "penal fallado", roja: "roja", amarilla: "amarilla", autogol: "autogol", recibido: "gol recibido", atajadas: "atajadas", porteria_cero: "portería en cero", minutos: "minutos", seis_titulares: "Seis titulares", mas_de_25: "Más de 25", muro_o_goleada: "Muro o goleada", juego_limpio: "Juego limpio" },
    en: { fantasy: "Fantasy", jugando: "playing", porJugar: "to play", entrePartidos: "Between matches", final: "Final", pts: "pts", presupuesto: "Budget", primero: "Your XI is on the pitch", capitan: "captain", gol: "goal", asistencia: "assist", penal_atajado: "penalty saved", penal_fallado: "penalty missed", roja: "red card", amarilla: "yellow card", autogol: "own goal", recibido: "goal conceded", atajadas: "saves", porteria_cero: "clean sheet", minutos: "minutes", seis_titulares: "Six starters", mas_de_25: "Over 25", muro_o_goleada: "Wall or rout", juego_limpio: "Fair play" },
  }; /* fin */
  const T: Record<string, string> = p.idioma === "en" ? TX.en : TX.es;
  const oscuro = env.colorScheme === "dark";
  const tinta = oscuro ? "#FFFFFF" : C.tinta;
  const tenue = oscuro ? "#FFFFFFA6" : C.tinta2;
  const cifra = (tam: number) => font({ size: tam, weight: "heavy", design: "rounded" });
  const titulo = `${T.fantasy} · J${p.jornada}`;
  const cerro = p.retos.length > 0 || p.sube > 0;
  const signo = (n: number) => (n < 0 ? `−${Math.abs(n)}` : `+${n}`);

  const sello = () => (
    <ZStack modifiers={[frame({ width: 18, height: 18 })]}>
      <RoundedRectangle cornerRadius={6} modifiers={[foregroundStyle(C.magenta)]} />
      <Text modifiers={[font({ size: 10, weight: "heavy", design: "rounded" }), foregroundStyle("#FFFFFF")]}>23</Text>
    </ZStack>
  );

  const prenda = (c1: string | undefined, c2: string | undefined, t: number) => (
    <ZStack modifiers={[frame({ width: t, height: t })]}>
      <Image systemName="tshirt.fill" size={t} color={c1 ?? C.tinta3} />
      <Image systemName="tshirt" size={t} color={c2 ?? "#0C0B1240"} />
    </ZStack>
  );

  // La píldora de puntos: lima con su tinta (se lee igual en claro y en oscuro); roja si resta.
  const pildora = (texto: string, tam: number, negativo = false) => (
    <Text modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(negativo ? "#FFFFFF" : C.limaTinta),
      padding({ horizontal: 7, vertical: 2 }), background(negativo ? C.rojo : C.lima), cornerRadius(9)]}>{texto}</Text>
  );

  // En juego: el punto verde y cuántos juegan; si no, entre partidos o final.
  const estado = (tam: number, color: string) => (
    p.jugando > 0 ? (
      <HStack spacing={4}>
        <Circle modifiers={[foregroundStyle(C.verde), frame({ width: 7, height: 7 })]} />
        <Text modifiers={[font({ size: tam, weight: "semibold" }), foregroundStyle(color), lineLimit(1)]}>{`${p.jugando} ${T.jugando}`}</Text>
      </HStack>
    ) : (
      <Text modifiers={[font({ size: tam, weight: "semibold" }), foregroundStyle(color), lineLimit(1)]}>{p.por_jugar > 0 ? T.entrePartidos : T.final}</Text>
    )
  );

  // El anillo de B: once puntos alrededor, desde arriba y en el sentido del reloj. Primero los que
  // ya terminaron (lima), luego los que juegan (verde); los que faltan, apagados.
  const anillo = (t: number) => {
    const d = Math.max(3, Math.round(t * 0.2));
    const r = (t - d) / 2;
    return (
      <ZStack modifiers={[frame({ width: t, height: t })]}>
        {Array.from({ length: 11 }, (_, i) => {
          const a = (i * 2 * Math.PI) / 11;
          const tono = i < p.hechos ? C.lima : i < p.hechos + p.jugando ? C.verde : "#FFFFFF33";
          return <Circle key={i} modifiers={[foregroundStyle(tono), frame({ width: d, height: d }), offset({ x: r * Math.sin(a), y: -r * Math.cos(a) })]} />;
        })}
      </ZStack>
    );
  };

  // El capitán: su prenda, su nombre, la C y sus puntos (ya dobles) en la píldora.
  const capitan = (color: string) => (
    p.capitan ? (
      <HStack spacing={5}>
        {prenda(p.capitan.c1 ?? undefined, p.capitan.c2 ?? undefined, 20)}
        <Text modifiers={[font({ size: 14, weight: "bold" }), foregroundStyle(color), lineLimit(1)]}>{p.capitan.nombre}</Text>
        <ZStack modifiers={[frame({ width: 16, height: 16 })]}>
          <Circle modifiers={[foregroundStyle(C.magenta)]} />
          <Text modifiers={[font({ size: 9, weight: "heavy", design: "rounded" }), foregroundStyle("#FFFFFF")]}>C</Text>
        </ZStack>
        {pildora(`${p.capitan.puntos}`, 13)}
      </HStack>
    ) : <Spacer />
  );

  // Lo último que pasó: «+6 Cuevas · portería en cero».
  const evento = (color: string, sub: string) => (
    p.evento ? (
      <HStack spacing={6}>
        {pildora(signo(p.evento.puntos), 13, p.evento.puntos < 0)}
        <Text modifiers={[font({ size: 13, weight: "semibold" }), foregroundStyle(color), lineLimit(1)]}>{p.evento.nombre}</Text>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(sub), lineLimit(1)]}>{`· ${T[p.evento.motivo] ?? p.evento.motivo}${p.capitan && p.capitan.nombre === p.evento.nombre ? ` · ${T.capitan}` : ""}`}</Text>
      </HStack>
    ) : <Text modifiers={[font({ size: 13 }), foregroundStyle(sub), lineLimit(1)]}>{T.primero}</Text>
  );

  // Al cerrar: los retos logrados y lo que subió el presupuesto.
  const cierre = (color: string, sub: string) => (
    <VStack alignment="leading" spacing={6}>
      <HStack spacing={5}>
        {p.retos.map((k) => (
          <Text key={k} modifiers={[font({ size: 11.5, weight: "semibold" }), foregroundStyle(C.limaTinta), lineLimit(1),
            padding({ horizontal: 8, vertical: 3 }), background(C.lima), cornerRadius(9)]}>{T[k] ?? k}</Text>
        ))}
      </HStack>
      {p.sube > 0 ? (
        <HStack>
          <Text modifiers={[font({ size: 13 }), foregroundStyle(sub)]}>{T.presupuesto}</Text>
          <Spacer />
          <Text modifiers={[cifra(16), foregroundStyle(color)]}>{`+${p.sube}`}</Text>
        </HStack>
      ) : null}
    </VStack>
  );

  const total = (tam: number, color: string, sub: string) => (
    <HStack spacing={3} alignment="lastTextBaseline">
      <Text modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(color)]}>{`${p.puntos}`}</Text>
      <Text modifiers={[font({ size: tam * 0.36, weight: "bold" }), foregroundStyle(sub)]}>{T.pts}</Text>
    </HStack>
  );

  // Lo de abajo de A: el evento y cuántos faltan; al cerrar, los retos.
  const pie = (color: string, sub: string) => (
    cerro ? cierre(color, sub) : (
      <HStack spacing={6}>
        {evento(color, sub)}
        <Spacer />
        {p.por_jugar > 0 ? <Text modifiers={[font({ size: 12 }), foregroundStyle(sub), lineLimit(1)]}>{`${p.por_jugar} ${T.porJugar}`}</Text> : null}
      </HStack>
    )
  );

  return {
    // Pantalla de bloqueo: la tarjeta de A.
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 14 }), activityBackgroundTint(oscuro ? "#0C0B12D1" : "#FFFFFFDB")]}>
        <HStack spacing={6}>
          {sello()}
          <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(tenue)]}>{titulo}</Text>
          <Spacer />
          {estado(12, tenue)}
        </HStack>
        <HStack>
          {total(40, tinta, tenue)}
          <Spacer />
          {capitan(tinta)}
        </HStack>
        {pie(tinta, tenue)}
      </VStack>
    ),
    // Reloj (y CarPlay): tu total y el anillo de B.
    // El reloj y CarPlay (14 de diciembre de 2026, artefacto 60 · C): centrada, con «Fantasy · J16»,
    // tu total grande y cuántos juegan; «7» con el anillo solo no decía de qué era.
    bannerSmall: (
      <VStack spacing={3} modifiers={[padding({ all: 10 }), frame({ maxWidth: 4000 }),
        background({ type: "linearGradient", colors: [C.lima + "47", C.lima + "00"], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } })]}>
        <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle("#FFFFFFB3")]}>{titulo}</Text>
        <HStack spacing={4}>
          <Text modifiers={[cifra(26), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{`${p.puntos}`}</Text>
          <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle("#FFFFFFB3")]}>{T.pts}</Text>
        </HStack>
        {estado(11, "#FFFFFFCC")}
      </VStack>
    ),
    // Isla compacta de B: el sello y tu total; el anillo.
    compactLeading: (
      <HStack spacing={5}>
        {sello()}
        <Text modifiers={[cifra(15), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{`${p.puntos}`}</Text>
      </HStack>
    ),
    compactTrailing: anillo(20),
    minimal: anillo(20),
    // Isla desplegada de A: lo mismo que la tarjeta, sobre negro.
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 6 })]}>
        {sello()}
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle("#FFFFFFB3")]}>{titulo}</Text>
      </HStack>
    ),
    expandedTrailing: (
      <HStack modifiers={[padding({ trailing: 6 })]}>{estado(12, "#FFFFFFB3")}</HStack>
    ),
    expandedBottom: (
      <VStack spacing={8} modifiers={[padding({ horizontal: 8, bottom: 4 })]}>
        <HStack>
          {total(34, "#FFFFFF", "#FFFFFFA6")}
          <Spacer />
          {capitan("#FFFFFF")}
        </HStack>
        {pie("#FFFFFF", "#FFFFFFA6")}
      </VStack>
    ),
  };
};

export default createLiveActivity<PropsTarjetaFantasy>(NOMBRE, FantasyJornada);
