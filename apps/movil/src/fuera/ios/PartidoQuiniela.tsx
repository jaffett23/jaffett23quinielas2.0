/**
 * Live Activity de la quiniela (iOS). Rediseño elegido por Braulio el 14 de diciembre de 2026 a
 * las 11:23 de CDMX (docs/etapa-6/60-partido-fuera.html, decisiones.md §4):
 *   · Pantalla de bloqueo: B «Dos aficiones». Banderín grande y nombre de cada equipo en las
 *     orillas, el marcador al centro y el reloj en una cápsula; el fondo, un degradado sutil del
 *     color del local al del visitante. (Por ahora sin banderín ni degradado: ver `prueba`.)
 *   · Reloj y CarPlay: C «Imágenes y marcador». Los dos banderines y el marcador; abajo el reloj
 *     y tu marcador.
 *   · El equipo es su banderín (51 · C): los dos colores y la abreviatura. Nunca un escudo.
 *   · El reloj corre con segundos en el teléfono (`Text` con `timerInterval`, `showsHours` del
 *     parche de @expo/ui) y se detiene en 45:00, 90:00, 105:00 o 120:00 (`reloj.tope`); el
 *     añadido llega del servidor y se lee aparte («90:00 +4»). Así no pasa de 90 ni se corta en la
 *     Isla, que era el problema del 8 de diciembre.
 *
 * Reglas de la casa que aquí cambian de forma, no de fondo:
 *   · La función viaja como TEXTO a la extensión (directiva 'widget'): no puede importar nada.
 *     Los colores son los de tema.ts escritos a mano y los textos van en los dos idiomas;
 *     `fuera-espejo.test.ts` comprueba que no se separen de tema.ts ni de textos/.
 *   · Las piezas son funciones en minúscula que se llaman (`banderin(...)`): un componente con
 *     Mayúscula anidado lleva `_c` del React Compiler y la tarjeta sale negra.
 *   · Las cifras van en SF Rounded Heavy: Bricolage no llega a la extensión.
 */
import { Circle, HStack, Image, Rectangle, RoundedRectangle, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { activityBackgroundTint, background, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, monospacedDigit, clipped, cornerRadius, opacity, padding, resizable, rotationEffect, shapes } from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";
import type { PropsQuiniela } from "@jaffett23/reglas";

/**
 * Qué piezas del diseño del 14 de diciembre lleva la tarjeta. El 25 y 26 de diciembre de 2026 iOS
 * la dibujó vacía tres veces en el iPhone de Braulio, con los datos completos y el diseño sano; la
 * de Fantasy, que no las usa, salió bien. Mientras se sabe cuál es, la tarjeta real va sin ellas
 * (solo piezas de FantasyJornada.tsx) y «Enviar diagnóstico» de quien administra abre una tarjeta
 * con cada una (`probarTarjetas`, registro.ios.ts).
 *   b · banderín con punta (símbolo estirado, girado y recortado)
 *   d · degradado de los dos equipos en el fondo
 *   e · textos que se encogen, transparencias y cápsulas
 */
export type PropsTarjetaQuiniela = PropsQuiniela & { idioma?: "es" | "en"; prueba?: string };
export const NOMBRE = "PartidoQuiniela";
/** Las de prueba van con otro nombre: el servidor y `engancharTarjetas` no las tocan. */
export const NOMBRE_PRUEBA = "PruebaQuiniela";

const PartidoQuiniela = (p: PropsTarjetaQuiniela, env: LiveActivityEnvironment) => {
  "widget";
  /* espejo:colores */ const C = { magenta: "#EF3093", tinta: "#0C0B12", tinta2: "#5F5C6B", tinta3: "#8E8B99", lima: "#D8FF5E", limaTinta: "#24330A", rojo: "#E5484D", verde: "#18A058" }; /* fin */
  /* espejo:textos */ const TX = { es: { tu: "Tú", final: "Final", quiniela: "Quiniela" }, en: { tu: "You", final: "Final", quiniela: "Pick'em" } }; /* fin */
  /* espejo:ligas */ const LIGAS: Record<string, string> = { nfl: "NFL", "liga-mx": "Liga MX", laliga: "LaLiga", premier: "Premier", "serie-a": "Serie A", champions: "Champions" }; /* fin */
  type Equipo = PropsQuiniela["local"];
  const T = p.idioma === "en" ? TX.en : TX.es;
  const liga = p.prueba != null ? `Prueba ${p.prueba}` : LIGAS[p.liga] ?? p.liga;
  const conPunta = (p.prueba ?? "").includes("b"), conDegradado = (p.prueba ?? "").includes("d"), conEfectos = (p.prueba ?? "").includes("e");
  const encoge = (f: number) => (conEfectos ? [minimumScaleFactor(f)] : []);
  const pastillaDe = (fondo: string, r: number) => (conEfectos ? [background(fondo, shapes.capsule())] : [background(fondo), cornerRadius(r)]);
  const desde = p.reloj.desde;
  const corre = desde != null && !p.final;
  const quieto = p.final ? T.final : p.reloj.texto;
  const oscuro = env.colorScheme === "dark";
  const tinta = oscuro ? "#FFFFFF" : C.tinta;
  const tenue = oscuro ? "#FFFFFFA6" : C.tinta2;
  const velo = oscuro ? "#FFFFFF1F" : "#0C0B1212";
  const cifra = (tam: number) => font({ size: tam, weight: "heavy", design: "rounded" });

  // Colores del equipo: el primario para el degradado, salvo que sea casi blanco o casi negro.
  const hex = (c: string | null | undefined, d: string) => (c && /^#[0-9a-fA-F]{6}/.test(c) ? c.slice(0, 7) : d);
  const lum = (h: string) => {
    const n = parseInt(h.slice(1, 7), 16);
    const v = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0]! + 0.7152 * v[1]! + 0.0722 * v[2]!;
  };
  const contraste = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const sobre = (fondo: string, pref: string) => (contraste(fondo, pref) >= 3.2 ? pref : contraste(fondo, "#FFFFFF") > contraste(fondo, C.tinta) ? "#FFFFFF" : C.tinta);
  const tono = (e: Equipo) => { const c1 = hex(e.c1, C.tinta3); const l = lum(c1); return l > 0.8 || l < 0.02 ? hex(e.c2, c1) : c1; };
  const degradado = (alfa: string) => background({
    type: "linearGradient",
    colors: [tono(p.local) + alfa, tono(p.local) + "00", tono(p.visitante) + "00", tono(p.visitante) + alfa],
    startPoint: { x: 0, y: 0.5 }, endPoint: { x: 1, y: 0.5 },
  });

  // El banderín (51 · C): el cuerpo y la punta en el primario, la franja de arriba en el
  // secundario y la abreviatura en el color que se lea.
  // Sin la punta: una ficha con los mismos colores, hecha solo de rectángulos redondeados.
  const ficha = (e: Equipo, h: number) => {
    const w = Math.round(h * 0.8), fs = Math.round(h * 0.28), a = hex(e.c1, C.tinta3), b = hex(e.c2, "#FFFFFF");
    // Un primario casi blanco (Colts, Juventus) se perdería en la tarjeta clara: el fondo es el otro color.
    const alReves = lum(a) > 0.8, c1 = alReves ? b : a, c2 = alReves ? a : b;
    const franja = Math.round(w / 5);
    return (
      <ZStack modifiers={[frame({ width: w, height: h }), background(c1), cornerRadius(Math.round(h * 0.16))]}>
        {e.patron === "rayas" ? (
          <HStack spacing={franja}>
            {[0, 1].map((i) => <RoundedRectangle key={i} cornerRadius={0} modifiers={[foregroundStyle(c2), frame({ width: franja, height: h })]} />)}
          </HStack>
        ) : e.patron === "mitades" ? (
          <HStack spacing={0}>
            <RoundedRectangle cornerRadius={0} modifiers={[foregroundStyle(c1), frame({ width: Math.round(w / 2), height: h })]} />
            <RoundedRectangle cornerRadius={0} modifiers={[foregroundStyle(c2), frame({ width: Math.round(w / 2), height: h })]} />
          </HStack>
        ) : (
          <VStack spacing={0}>
            <RoundedRectangle cornerRadius={0} modifiers={[foregroundStyle(c2), frame({ width: w, height: Math.max(2, Math.round(h * 0.12)) })]} />
            <Spacer />
          </VStack>
        )}
        <Text modifiers={[font({ size: e.abrev.length > 3 ? fs * 0.8 : fs, weight: "heavy", design: "rounded" }), foregroundStyle(sobre(c1, c2)), lineLimit(1),
          padding({ horizontal: 2, vertical: 1 }), background(c1), cornerRadius(3)]}>{e.abrev}</Text>
      </ZStack>
    );
  };

  const banderin = (e: Equipo, h: number) => {
    if (!conPunta) return ficha(e, h);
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

  // El reloj que corre solo, con segundos, hasta su tope; el añadido, aparte.
  const reloj = (tam: number, color: string, ancho: number) => {
    if (!corre) return <Text modifiers={[font({ size: tam, weight: "bold" }), foregroundStyle(color), lineLimit(1), ...encoge(0.6)]}>{quieto}</Text>;
    const tope = p.reloj.tope ?? 240;
    return (
      <HStack spacing={3}>
        <Text timerInterval={{ lower: new Date(desde ?? 0), upper: new Date((desde ?? 0) + tope * 60_000) }} countsDown={false} {...{ showsHours: false }}
          modifiers={[font({ size: tam, weight: "bold" }), monospacedDigit(), foregroundStyle(color), lineLimit(1), ...encoge(0.6), frame({ width: ancho })]} />
        {p.reloj.anadido ? <Text modifiers={[font({ size: tam * 0.85, weight: "heavy", design: "rounded" }), foregroundStyle(color)]}>{p.reloj.anadido}</Text> : null}
      </HStack>
    );
  };

  const sello = () => (
    <ZStack modifiers={[frame({ width: 18, height: 18 })]}>
      <RoundedRectangle cornerRadius={6} modifiers={[foregroundStyle(C.magenta)]} />
      <Text modifiers={[font({ size: 10, weight: "heavy", design: "rounded" }), foregroundStyle("#FFFFFF")]}>23</Text>
    </ZStack>
  );

  const casillas = (on: string, off: string) => (
    <HStack spacing={3}>
      {p.casillas.map((ok, i) => <RoundedRectangle key={i} cornerRadius={3} modifiers={[foregroundStyle(ok ? on : off), frame({ width: 16, height: 6 })]} />)}
    </HStack>
  );

  const pastilla = (fondo: string, color: string) => (
    <Text modifiers={[cifra(13), foregroundStyle(color), padding({ horizontal: 8, vertical: 2 }), ...pastillaDe(fondo, 10)]}>{`+${p.puntos}`}</Text>
  );

  const lado = (e: Equipo, color: string) => (
    <VStack spacing={4} modifiers={[frame({ width: 86 })]}>
      {banderin(e, 46)}
      <Text modifiers={[font({ size: 12, weight: "bold" }), foregroundStyle(color), lineLimit(1), ...encoge(0.7)]}>{e.nombre ?? e.abrev}</Text>
    </VStack>
  );

  const marcador = (tam: number, color: string) => (
    <HStack spacing={6}>
      <Text modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(color)]}>{p.gl}</Text>
      <Text modifiers={[cifra(tam * 0.7), ...(conEfectos ? [foregroundStyle(color), opacity(0.3)] : [foregroundStyle(color + "4D")])]}>–</Text>
      <Text modifiers={[cifra(tam), monospacedDigit(), foregroundStyle(color)]}>{p.gv}</Text>
    </HStack>
  );

  // La cápsula del reloj: negra sobre claro, blanca sobre oscuro; quieta, en el velo.
  const capFondo = corre ? (oscuro ? "#FFFFFF" : C.tinta) : velo;
  const capTinta = corre ? (oscuro ? C.tinta : "#FFFFFF") : tinta;

  return {
    // Pantalla de bloqueo: B «Dos aficiones».
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 14 }), ...(conDegradado ? [degradado(oscuro ? "59" : "38")] : []), activityBackgroundTint(oscuro ? "#0C0B12D9" : "#FFFFFFE6")]}>
        <HStack spacing={6}>
          {sello()}
          <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(tenue)]}>{liga}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(tenue)]}>{T.quiniela}</Text>
        </HStack>
        <HStack spacing={4}>
          {lado(p.local, tinta)}
          <Spacer />
          <VStack spacing={6}>
            {marcador(42, tinta)}
            <HStack spacing={5} modifiers={[padding({ horizontal: 10, vertical: 3 }), ...pastillaDe(capFondo, 11)]}>
              {corre ? <Circle modifiers={[foregroundStyle(C.rojo), frame({ width: 6, height: 6 })]} /> : null}
              {reloj(13, capTinta, 40)}
            </HStack>
          </VStack>
          <Spacer />
          {lado(p.visitante, tinta)}
        </HStack>
        <HStack spacing={10}>
          <Spacer />
          <HStack spacing={5}>
            <Text modifiers={[font({ size: 12.5, weight: "semibold" }), foregroundStyle(tenue)]}>{T.tu}</Text>
            <Text modifiers={[cifra(14), foregroundStyle(tinta)]}>{`${p.tu[0]}–${p.tu[1]}`}</Text>
          </HStack>
          {casillas(oscuro ? C.lima : C.verde, velo)}
          {pastilla(p.puntos > 0 ? C.lima : velo, p.puntos > 0 ? C.limaTinta : tenue)}
          <Spacer />
        </HStack>
      </VStack>
    ),
    // El reloj y CarPlay: C «Imágenes y marcador».
    bannerSmall: (
      <VStack spacing={5} modifiers={[padding({ all: 10 }), frame({ maxWidth: 4000 }), degradado("8C")]}>
        <HStack spacing={4}>
          {banderin(p.local, 34)}
          <Spacer />
          {marcador(24, "#FFFFFF")}
          <Spacer />
          {banderin(p.visitante, 34)}
        </HStack>
        <HStack spacing={5}>
          <Spacer />
          {reloj(11, "#FFFFFFCC", 34)}
          <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle("#FFFFFF99")]}>·</Text>
          <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle("#FFFFFFCC")]}>{`${T.tu} ${p.tu[0]}–${p.tu[1]}`}</Text>
          <Text modifiers={[cifra(11), foregroundStyle(C.lima)]}>{`+${p.puntos}`}</Text>
          <Spacer />
        </HStack>
      </VStack>
    ),
    // Isla compacta: el banderín local y el marcador; el reloj en lima.
    compactLeading: (
      <HStack spacing={5}>
        {banderin(p.local, 20)}
        <Text modifiers={[cifra(14), monospacedDigit(), foregroundStyle("#FFFFFF")]}>{`${p.gl}–${p.gv}`}</Text>
      </HStack>
    ),
    compactTrailing: reloj(14, C.lima, 44),
    minimal: reloj(12, C.lima, 36),
    // Isla desplegada: lo mismo que la tarjeta, en negro.
    expandedLeading: (
      <HStack spacing={6} modifiers={[padding({ leading: 6 })]}>
        {sello()}
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle("#FFFFFF99")]}>{liga}</Text>
      </HStack>
    ),
    expandedTrailing: (
      <HStack spacing={5} modifiers={[padding({ trailing: 6 })]}>
        {corre ? <Circle modifiers={[foregroundStyle(C.rojo), frame({ width: 6, height: 6 })]} /> : null}
        {reloj(12, C.lima, 40)}
      </HStack>
    ),
    expandedBottom: (
      <VStack spacing={10} modifiers={[padding({ horizontal: 6, bottom: 4 })]}>
        <HStack spacing={4}>
          {lado(p.local, "#FFFFFF")}
          <Spacer />
          {marcador(34, "#FFFFFF")}
          <Spacer />
          {lado(p.visitante, "#FFFFFF")}
        </HStack>
        <HStack spacing={10}>
          <Spacer />
          <Text modifiers={[font({ size: 12.5, weight: "semibold" }), foregroundStyle("#FFFFFFA6")]}>{T.tu}</Text>
          <Text modifiers={[cifra(14), foregroundStyle("#FFFFFF")]}>{`${p.tu[0]}–${p.tu[1]}`}</Text>
          {casillas(C.lima, "#FFFFFF29")}
          {pastilla(p.puntos > 0 ? C.lima : "#FFFFFF29", p.puntos > 0 ? C.limaTinta : "#FFFFFFB3")}
          <Spacer />
        </HStack>
      </VStack>
    ),
  };
};

export default createLiveActivity<PropsTarjetaQuiniela>(NOMBRE, PartidoQuiniela);
export const pruebaQuiniela = createLiveActivity<PropsTarjetaQuiniela>(NOMBRE_PRUEBA, PartidoQuiniela);
