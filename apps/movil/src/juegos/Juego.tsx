/**
 * Una partida de Último hilo, en cualquiera de sus tres modos:
 *   Elige y mira  → corre sola.
 *   Tú la mueves  → un toque en la arena manda tu pelota hacia el dedo; el aro lima es la recarga.
 *   Tres tiros    → la partida se detiene tres veces y tú apuntas; la línea enseña los rebotes.
 */
import { apuntaHilo, caminoHilo, HILO, type EventoHilo } from "@jaffett23/reglas";
import * as Haptics from "expo-haptics";
import { useRef, useState } from "react";
import { type GestureResponderEvent, Platform, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useSharedValue } from "react-native-reanimated";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Prenda } from "@/ui/Prenda";
import { Arena } from "./Arena";
import { useCuadros } from "./cuadros";
import type { Elenco } from "./elenco";
import { RobotChico } from "./Iconos";
import { Partida } from "./partida";
import { ChispasGanadas } from "./PildoraChispas";
import { usePremio } from "./premio";
import { useUso } from "./uso";

const enTelefono = Platform.OS !== "web";
const golpe = () => { if (enTelefono) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); };
const aviso = (tipo: Haptics.NotificationFeedbackType) => { if (enTelefono) void Haptics.notificationAsync(tipo); };
type Final = { titulo: string; nota: string };

export function Juego({ lado, elenco, activo }: { lado: number; elenco: Elenco; activo: boolean }) {
  // Una partida nueva es un tablero nuevo: nada de la anterior sobrevive.
  const [vuelta, setVuelta] = useState(0);
  return <Tablero key={vuelta} lado={lado} elenco={elenco} activo={activo} alRepetir={() => setVuelta((v) => v + 1)} />;
}

function Tablero({ lado, elenco, activo, alRepetir }: { lado: number; elenco: Elenco; activo: boolean; alRepetir: () => void }) {
  const { modo, pelotas, dePronos } = elenco;
  const [partida] = useState(() => new Partida(elenco));
  const uso = useUso(modo);
  const { premio, estado: cobro } = usePremio(partida, elenco);
  const cuadro = useSharedValue(useState(() => partida.cuadro())[0]);
  const [cuentas, setCuentas] = useState<number[]>(() => partida.e.bolas.map((b) => b.hilos.length));
  const [final, setFinal] = useState<Final | null>(null);
  const [tiros, setTiros] = useState<number>(HILO.tiros.length);
  const [empezo, setEmpezo] = useState(modo === "mira");
  /** Lo que cambia en cada cuadro y no se dibuja con React. */
  const j = useRef({ corre: modo === "mira", espera: modo === "tiros", detenida: 0, dedo: null as { x: number; y: number } | null, pulso: 0, cerro: false }).current;

  const cierra = (f: Final) => { j.cerro = true; uso.termina(); setFinal(f); };
  const escucha = (v: EventoHilo) => {
    if (j.cerro) return;
    if (v.tipo === "fuera" && v.bola === 0 && modo !== "mira") {
      partida.ritmo = 3;
      aviso(Haptics.NotificationFeedbackType.Warning);
      cierra({ titulo: t.hilo.lugar(partida.e.bolas.filter((b) => b.vivo).length + 1), nota: t.hilo.sinHilos });
    }
    if (v.tipo !== "fin" || j.cerro) return;
    if (v.bola === 0) aviso(Haptics.NotificationFeedbackType.Success);
    if (v.bola === 0) void premio.cobra();
    if (modo !== "mira") return cierra({ titulo: t.hilo.ganaste, nota: t.hilo.teQuedaron(partida.e.bolas[0]!.hilos.length) });
    cierra({
      titulo: t.hilo.gano(pelotas[v.bola]!.nombre),
      nota: v.bola === 0 ? t.hilo.leAtinaste : v.bola === dePronos ? t.hilo.leAtinoPronos : dePronos === null ? t.hilo.estaVezNo : t.hilo.nadieAtino,
    });
  };

  useCuadros(activo, (dt) => {
    if (modo === "mira" && !j.cerro) uso.empieza();
    uso.suma(dt);
    const e = partida.e, tuya = e.bolas[0]!;
    const alto = () => {
      if (modo !== "tiros" || !tuya.vivo || e.paso <= j.detenida || !HILO.tiros.includes(e.paso)) return false;
      j.detenida = e.paso; j.espera = true; j.corre = false;
      return true;
    };
    for (const v of partida.avanza(dt, j.corre, alto)) escucha(v);
    partida.guia = "";
    if (j.espera && tuya.vivo) {
      j.pulso += dt;
      // Sin el dedo puesto, la línea sugiere un tiro y parpadea para invitar.
      const m = j.dedo ?? (Math.floor(j.pulso * 1.6) % 2 ? null : apuntaHilo(e, 0, 0));
      if (m) partida.guia = caminoHilo(tuya, m.x, m.y).map((p, i) => `${i ? "L" : "M"}${Math.round(p.x * 1000)} ${Math.round(p.y * 1000)}`).join("");
    }
    cuadro.value = partida.cuadro();
    const n = e.bolas.map((b) => (b.vivo ? b.hilos.length : 0));
    setCuentas((antes) => (n.every((v, i) => v === antes[i]) ? antes : n));
  });

  const punto = (ev: GestureResponderEvent) => {
    const m = (v: number) => Math.max(-1, Math.min(1, (v / lado) * 2 - 1));
    return { x: m(ev.nativeEvent.locationX), y: m(ev.nativeEvent.locationY) };
  };
  const manda = (p: { x: number; y: number }) => {
    if (premio.aguanta(() => manda(p))) return;
    if (!partida.toca(p.x * 1000, p.y * 1000)) return;
    golpe();
    uso.empieza();
    j.corre = true; j.espera = false; j.dedo = null;
    if (modo === "tiros") { j.detenida = partida.e.paso; setTiros((n) => n - 1); }
    setEmpezo(true);
  };
  const puede = () => modo !== "mira" && !j.cerro;
  /** Con lector de pantalla, un toque doble apunta solo al rival con más hilos. */
  const solo = () => { const m = apuntaHilo(partida.e, 0, 0); if (m && puede() && (modo === "mueve" || j.espera)) manda(m); };

  return (
    <>
      <View style={e.cinta}>
        {modo === "tiros" ? (
          <View style={e.tiros} accessible accessibilityLabel={t.hilo.tiros(tiros)}>
            {HILO.tiros.map((_, i) => <View key={i} style={[e.tiro, i >= tiros && e.tiroUsado]} />)}
          </View>
        ) : <Text style={e.pista}>{modo === "mueve" && !empezo ? t.hilo.tocaArena : t.hilo.vasCon(pelotas[0]!.nombre)}</Text>}
      </View>
      <View style={{ width: lado, height: lado, alignSelf: "center" }}>
        <View
          onStartShouldSetResponder={puede} onMoveShouldSetResponder={puede} onResponderTerminationRequest={() => false}
          onResponderGrant={(ev) => { if (modo === "mueve") manda(punto(ev)); else if (j.espera) j.dedo = punto(ev); }}
          onResponderMove={(ev) => { if (j.dedo) j.dedo = punto(ev); }}
          onResponderRelease={() => { if (j.dedo && j.espera) manda(j.dedo); }}
          onResponderTerminate={() => { j.dedo = null; }}
          accessible accessibilityRole={modo === "mira" ? "image" : "button"} accessibilityLabel={t.hilo.arena} onAccessibilityTap={solo} testID="hilo-arena"
        >
          <View pointerEvents="none"><Arena lado={lado} elenco={elenco} cuadro={cuadro} aro /></View>
        </View>
        {final ? (
          <Animated.View entering={FadeIn.duration(220)} style={[e.final, { borderRadius: lado / 2 }]} accessibilityLiveRegion="polite" testID="hilo-final">
            <Text style={e.finalTitulo} numberOfLines={2} adjustsFontSizeToFit>{final.titulo}</Text>
            <Text style={e.finalNota}>{final.nota}</Text>
            <ChispasGanadas estado={cobro} alReintentar={() => void premio.cobra()} />
            <View style={e.otra}><Boton texto={t.hilo.otra} alPulsar={alRepetir} testID="hilo-otra" /></View>
          </Animated.View>
        ) : null}
      </View>
      <View style={e.marcador}>
        {pelotas.map((p, i) => {
          const n = cuentas[i] ?? 0;
          return (
            <View key={i} style={[e.ficha, { width: pelotas.length === 3 || pelotas.length > 4 && pelotas.length < 7 ? "31.5%" : "23.2%" }]} accessible accessibilityLabel={`${p?.nombre ?? t.hilo.pronos} ${n || t.hilo.fuera}`}>
              <View style={[e.fichaDentro, i === 0 && e.fichaTuya, !n && e.fichaFuera]}>
                {p ? <Prenda deporte={p.deporte} c1={p.c1} c2={p.c2} patron={p.patron} tamano={26} /> : <RobotChico activo tamano={26} />}
                <Text style={[e.cuenta, !n && e.cuentaFuera]}>{n || t.hilo.fuera}</Text>
                <Text style={[e.sigla, i === 0 && e.siglaTuya]} numberOfLines={1}>{p?.sigla ?? t.hilo.pronos}</Text>
              </View>
              {i === 0 || (i === dePronos && p) ? <View style={e.quien}><Text style={[e.quienTexto, i > 0 && e.quienPronos]}>{i ? t.hilo.pronos : t.hilo.tu}</Text></View> : null}
            </View>
          );
        })}
      </View>
    </>
  );
}

const e = StyleSheet.create({
  final: { ...StyleSheet.absoluteFill, backgroundColor: color.veloArena, alignItems: "center", justifyContent: "center", paddingHorizontal: 44, gap: 4 },
  finalTitulo: { fontFamily: fuente.titulo, fontSize: 32, lineHeight: 36, letterSpacing: -0.8, color: "#fff", textAlign: "center" },
  finalNota: { fontFamily: fuente.textoFuerte, fontSize: 14, color: "rgba(255,255,255,0.86)", textAlign: "center" },
  otra: { marginTop: 12, minWidth: 120 },
  marcador: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 6, rowGap: 12, marginTop: 6 },
  ficha: { alignItems: "stretch" },
  fichaDentro: { alignItems: "center", paddingTop: 8, paddingBottom: 5, borderRadius: 16, backgroundColor: color.flotante, borderWidth: 1.5, borderColor: "#fff" },
  fichaTuya: { borderColor: color.magenta },
  fichaFuera: { opacity: 0.4 },
  cuenta: { fontFamily: fuente.titulo, fontSize: 19, lineHeight: 23, color: color.tinta, fontVariant: ["tabular-nums"] },
  cuentaFuera: { fontSize: 14 },
  sigla: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  siglaTuya: { color: color.magentaTinta },
  quien: { position: "absolute", top: -9, left: 0, right: 0, alignItems: "center" },
  quienTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, lineHeight: 18, color: "#fff", backgroundColor: color.magenta, paddingHorizontal: 8, borderRadius: 9, overflow: "hidden" },
  quienPronos: { backgroundColor: color.pronosRotulo },
  // Mide lo mismo que el selector de modo: al empezar, la arena no se mueve de lugar.
  cinta: { height: 44, alignItems: "center", justifyContent: "center" },
  tiros: { flexDirection: "row", gap: 8 },
  tiro: { width: 34, height: 8, borderRadius: 4, backgroundColor: color.magenta },
  tiroUsado: { backgroundColor: color.punteado },
  pista: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.tinta },
});
