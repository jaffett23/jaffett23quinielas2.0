/**
 * Live Activity de Último en pie (iOS). Rediseño elegido por Braulio el 14 de diciembre de 2026 a
 * las 11:23 de CDMX (docs/etapa-6/60-partido-fuera.html, decisiones.md §4): la misma tarjeta B
 * «Dos aficiones» que la quiniela (banderines, nombres, marcador al centro, reloj con segundos en
 * cápsula y degradado de los dos equipos) y la tarjeta chica C del reloj y del auto. **Se conserva
 * el contorno del estado** (pedido por Braulio, solo en Último en pie): verde si tu equipo gana,
 * ámbar si empata, rojo si pierde; así se sabe de un vistazo si conservas o pierdes la vida.
 * Gana el turno a la quiniela cuando te puede costar una vida (D2). Mismas reglas de forma que
 * PartidoQuiniela.tsx: función en texto, colores y textos en espejo (fuera-espejo.test.ts), piezas
 * en minúscula, cifras en SF Rounded.
 */
import { Circle, HStack, Image, Rectangle, RoundedRectangle, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { activityBackgroundTint, background, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, monospacedDigit, clipped, opacity, padding, resizable, rotationEffect, shapes, strokeBorder } from "@expo/ui/swift-ui/modifiers";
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
  /* espejo:ligas */ const LIGAS: Record<string, string> = { nfl: "NFL", "liga-mx": "Liga MX", laliga: "LaLiga", premier: "Premier", "serie-a": "Serie A", champions: "Champions" }; /* fin */
  type Equipo = PropsUep["local"];
  const T = p.idioma === "en" ? TX.en : TX.es;
  const liga = LIGAS[p.liga] ?? p.liga;
  const GRIS = "#6E6B78";
  const tono = p.estado === "gana" || p.estado === "sigue" ? C.verde : p.estado === "empata" ? C.ambar : p.estado === "pierde" ? C.rojo : GRIS;
  // Sobre blanco, el ámbar se lee en su tinta.
  const tonoTexto = p.estado === "empata" ? C.ambarTinta : tono;
  const estado = T[p.estado];
  const mio = p.lado === "local" ? p.local : p.visitante;
  const desde = p.reloj.desde;
  const corre = desde != null && !p.final;
  const quieto = p.final ? T.final : p.reloj.texto;
  const oscuro = env.colorScheme === "dark";
  const tinta = oscuro ? "#FFFFFF" : C.tinta;
  const tenue = oscuro ? "#FFFFFFA6" : C.tinta2;
  const velo = oscuro ? "#FFFFFF1F" : "#0C0B1212";
  const cifra = (tam: number) => font({ size: tam, weight: "heavy", design: "rounded" });
  const total = Math.max(5, p.vidas);

  const hex = (c: string | null | undefined, d: string) => (c && /^#[0-9a-fA-F]{6}/.test(c) ? c.slice(0, 7) : d);
  const lum = (h: string) => {
    const n = parseInt(h.slice(1, 7), 16);
    const v = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
  };
  const contraste = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const sobre = (fondo: string, pref: string) => (contraste(fondo, pref) >= 3.2 ? pref : contraste(fondo, "#FFFFFF") > contraste(fondo, C.tinta) ? "#FFFFFF" : C.tinta);
  const color = (e: Equipo) => { const c1 = hex(e.c1, C.tinta3); const l = lum(c1); return l > 0.8 || l < 0.02 ? hex(e.c2, c1) : c1; };
  const degradado = (alfa: string) => background({
    type: "linearGradient",
    colors: [color(p.local) + alfa, color(p.local) + "00", color(p.visitante) + "00", color(p.visitante) + alfa],
    startPoint: { x: 0, y: 0.5 }, endPoint: { x: 1, y: 0.5 },
  });
  const contorno = strokeBorder({ content: tono, style: { lineWidth: 2 }, shape: "containerRelativeShape" });

  const banderin = (e: Equipo, h: number) => {
    const w = Math.round(h * 0.8), c1 = hex(e.c1, C.tinta3), c2 = hex(e.c2, "#FFFFFF");
    // La tela del equipo (rayas, mitades, aros o banda) con un degradado de cortes duros: cada
    // color se repite seis veces y el paso entre dos dura 1/(n·6−1) del largo. Las dos piezas
    // (cuerpo y punta) son más anchas que el banderín y se recortan a w, para que la punta del
    // símbolo llene de orilla a orilla; cada una traduce la misma línea global a sus coordenadas
    // y así las franjas casan entre las dos.
    const p = e.patron ?? "liso";
    const W = Math.round(w * 1.22), cuerpo = Math.round(h * 0.36), monta = Math.max(1, Math.round(h * 0.05)), punta = h - cuerpo + monta;
    const telas: Record<string, { cs: string[]; de: [number, number]; a: [number, number] }> = {
      rayas: { cs: [c1, c2, c1, c2, c1], de: [0, 0.5], a: [1, 0.5] },
      mitades: { cs: [c1, c2], de: [0, 0.5], a: [1, 0.5] },
      aros: { cs: [c1, c2, c1, c2, c1], de: [0.5, 0], a: [0.5, 1] },
      banda: { cs: [c1, c1, c2, c1, c1], de: [0, 0], a: [1, 1] },
    };
    const t = telas[p];
    // La punta va girada 180°, y el giro se lleva su relleno: sus puntos se voltean antes.
    const tela = (y0: number, alto: number, girada: boolean) => {
      if (!t) return foregroundStyle(c1);
      const g = (u: number) => (girada ? 1 - u : u);
      const ux = (gx: number) => g((gx * w + (W - w) / 2) / W), uy = (gy: number) => g((gy * h - y0) / alto);
      return foregroundStyle({ type: "linearGradient", colors: t.cs.flatMap((c) => [c, c, c, c, c, c]),
        startPoint: { x: ux(t.de[0]), y: uy(t.de[1]) }, endPoint: { x: ux(t.a[0]), y: uy(t.a[1]) } });
    };
    const fs = Math.round(h * 0.25);
    return (
      <ZStack alignment="top" modifiers={[frame({ width: w, height: h }), clipped()]}>
        <VStack spacing={-monta}>
          <Rectangle modifiers={[tela(0, cuerpo, false), frame({ width: W, height: cuerpo })]} />
          <Image systemName="triangle.fill" modifiers={[resizable(), tela(cuerpo - monta, punta, true), frame({ width: W, height: punta }), rotationEffect(180)]} />
        </VStack>
        <Rectangle modifiers={[foregroundStyle(c2), frame({ width: w, height: Math.max(2, Math.round(h * 0.1)) })]} />
        <ZStack modifiers={[padding({ top: Math.round(h * 0.17) })]}>
          {t ? <Rectangle modifiers={[foregroundStyle(c1), opacity(0.92), frame({ width: w, height: fs + 4 })]} /> : <Spacer modifiers={[frame({ width: 1, height: 1 })]} />}
          <Text modifiers={[font({ size: fs, weight: "heavy", design: "rounded" }), foregroundStyle(sobre(c1, c2)), lineLimit(1), minimumScaleFactor(0.5), frame({ width: w - 4 })]}>{e.abrev}</Text>
        </ZStack>
      </ZStack>
    );
  };

  const reloj = (tam: number, colorTexto: string, ancho: number) => {
    if (!corre) return <Text modifiers={[font({ size: tam, weight: "bold" }), foregroundStyle(colorTexto), lineLimit(1), minimumScaleFactor(0.6)]}>{quieto}</Text>;
    const tope = p.reloj.tope ?? 240;
    return (
      <HStack spacing={3}>
        <Text timerInterval={{ lower: new Date(desde ?? 0), upper: new Date((desde ?? 0) + tope * 60_000) }} countsDown={false} {...{ showsHours: false }}
          modifiers={[font({ size: tam, weight: "bold" }), monospacedDigit(), foregroundStyle(colorTexto), lineLimit(1), minimumScaleFactor(0.6), frame({ width: ancho })]} />
        {p.reloj.anadido ? <Text modifiers={[font({ size: tam * 0.85, weight: "heavy", design: "rounded" }), foregroundStyle(colorTexto)]}>{p.reloj.anadido}</Text> : null}
      </HStack>
    );
  };

  // El que está en juego (va empatando o perdiendo) se ve a medias: es el que puedes perder.
  const vidas = (t: number) => (
    <HStack spacing={2}>
      {Array.from({ length: total }, (_, i) => (
        <Image key={i} systemName={i < p.vidas ? "heart.fill" : "heart"} size={t} color={C.rojo}
          modifiers={[opacity(i >= p.vidas ? 0.45 : p.riesgo && i === p.vidas - 1 ? 0.55 : 1)]} />
      ))}
    </HStack>
  );

  const sello = () => (
    <ZStack modifiers={[frame({ width: 18, height: 18 })]}>
      <RoundedRectangle cornerRadius={6} modifiers={[foregroundStyle(C.magenta)]} />
      <Text modifiers={[font({ size: 10, weight: "heavy", design: "rounded" }), foregroundStyle("#FFFFFF")]}>23</Text>
    </ZStack>
  );

  // Tu equipo va un poco más grande: es el que te cuesta o te salva la vida.
  const lado = (e: Equipo, colorTexto: string) => (
    <VStack spacing={4} modifiers={[frame({ width: 86 })]}>
      {banderin(e, e === mio ? 50 : 42)}
      <Text modifiers={[font({ size: 12, weight: "bold" }), foregroundStyle(colorTexto), lineLimit(1), minimumScaleFactor(0.7)]}>{e.nombre ?? e.abrev}</Text>
    </VStack>
  );

  const marcador = (tam: number, colorTexto: string) => (
    <HStack spacing={6}>
      <Text modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(colorTexto)]}>{p.gl}</Text>
      <Text modifiers={[cifra(tam * 0.7), foregroundStyle(colorTexto), opacity(0.3)]}>–</Text>
      <Text modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(colorTexto)]}>{p.gv}</Text>
    </HStack>
  );

  const capFondo = corre ? (oscuro ? "#FFFFFF" : C.tinta) : velo;
  const capTinta = corre ? (oscuro ? C.tinta : "#FFFFFF") : tinta;
  const marcadorCorto = `${p.gl}–${p.gv}`;

  return {
    // Pantalla de bloqueo: B «Dos aficiones», con el contorno de cómo va tu equipo.
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 14 }), degradado(oscuro ? "59" : "38"), activityBackgroundTint(oscuro ? "#0C0B12D9" : "#FFFFFFE6"), contorno]}>
        <HStack spacing={6}>
          {sello()}
          <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(tenue)]}>{liga}</Text>
          <Spacer />
          {vidas(13)}
        </HStack>
        <HStack spacing={4}>
          {lado(p.local, tinta)}
          <Spacer />
          <VStack spacing={6}>
            {marcador(42, tinta)}
            <HStack spacing={5} modifiers={[padding({ horizontal: 10, vertical: 3 }), background(capFondo, shapes.capsule())]}>
              {corre ? <Circle modifiers={[foregroundStyle(C.rojo), frame({ width: 6, height: 6 })]} /> : null}
              {reloj(13, capTinta, 40)}
            </HStack>
          </VStack>
          <Spacer />
          {lado(p.visitante, tinta)}
        </HStack>
        <HStack spacing={8}>
          <Spacer />
          {banderin(mio, 18)}
          <Text modifiers={[font({ size: 14, weight: "bold" }), foregroundStyle(oscuro ? tono : tonoTexto)]}>{estado}</Text>
          <Spacer />
        </HStack>
      </VStack>
    ),
    // El reloj y CarPlay: C «Imágenes y marcador», con el mismo contorno.
    bannerSmall: (
      <VStack spacing={5} modifiers={[padding({ all: 10 }), frame({ maxWidth: 4000 }), degradado("8C"), contorno]}>
        <HStack spacing={4}>
          {banderin(p.local, 34)}
          <Spacer />
          <Text modifiers={[cifra(24), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{marcadorCorto}</Text>
          <Spacer />
          {banderin(p.visitante, 34)}
        </HStack>
        <HStack spacing={5}>
          <Spacer />
          {reloj(11, "#FFFFFFCC", 34)}
          <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle("#FFFFFF99")]}>·</Text>
          <Text modifiers={[font({ size: 11, weight: "bold" }), foregroundStyle(tono)]}>{estado}</Text>
          <Spacer />
        </HStack>
      </VStack>
    ),
    // Isla compacta: tus vidas; el marcador y el punto del estado.
    compactLeading: (
      <HStack spacing={5}>
        <Image systemName="heart.fill" size={15} color={C.rojo} />
        <Text modifiers={[cifra(14), foregroundStyle("#FFFFFF")]}>{`${p.vidas}`}</Text>
      </HStack>
    ),
    compactTrailing: (
      <HStack spacing={5}>
        <Text modifiers={[cifra(14), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{marcadorCorto}</Text>
        <Circle modifiers={[foregroundStyle(tono), frame({ width: 8, height: 8 })]} />
      </HStack>
    ),
    minimal: (
      <ZStack>
        <Circle modifiers={[foregroundStyle(tono), frame({ width: 22, height: 22 }), opacity(0.35)]} />
        <Text modifiers={[cifra(12), foregroundStyle("#FFFFFF")]}>{`${p.vidas}`}</Text>
      </ZStack>
    ),
    // Isla desplegada: tu banderín, cómo va y tus vidas.
    expandedBottom: (
      <HStack spacing={10} modifiers={[padding({ horizontal: 8, bottom: 4 })]}>
        {banderin(mio, 32)}
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle(tono)]}>{estado}</Text>
          <Text modifiers={[font({ size: 12, weight: "medium" }), foregroundStyle("#FFFFFFB3"), lineLimit(1)]}>{`${p.local.nombre ?? p.local.abrev} ${marcadorCorto} ${p.visitante.nombre ?? p.visitante.abrev}`}</Text>
        </VStack>
        <Spacer />
        {vidas(13)}
      </HStack>
    ),
    expandedTrailing: reloj(12, "#FFFFFFB3", 40),
  };
};

export default createLiveActivity<PropsTarjetaUep>(NOMBRE, PartidoUep);
