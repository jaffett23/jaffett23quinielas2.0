/**
 * La cancha de Fantasy (artefacto 50 · Armar A y En vivo A, elegidos el 8 dic 2026).
 * Cada jugador es su playera (la prenda del equipo, nunca un escudo), su nombre en una
 * píldora y debajo su precio; con la jornada en juego, sus puntos en una píldora lima.
 * El que ya cerró lleva candado; el que ya terminó, además, se oscurece.
 * Al tocar a uno que ya juega se abre su ficha de puntos pegada a él (artefacto 56, 11 dic 2026).
 * En una eliminatoria (artefacto 64 · A, 14 dic 2026), el que ya quedó fuera o descansa lleva un sello
 * sobre su playera en gris: dice por qué suma 0, y se puede cambiar como cualquiera.
 */
import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { Pressable, StyleSheet, Text, View, type HostInstance } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import type { Posicion } from "@jaffett23/reglas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import { Vidrio } from "@/ui/Vidrio";
import { filas, type Borrador, type Lado, type Lugar } from "./borrador";
import type { JugadorMercado, Sello } from "./datos";

/** libre: se puede mover · jugando: su partido va · termino: ya no juega más · espera: cerró por cifras sin partido en curso. */
export type Estado = "libre" | "jugando" | "termino" | "espera";
export type Vista = {
  estado: Estado; puntos: number | null; hora: string | null; sello?: Sello | null;
  /** Una jornada pasada (artefacto 88 · A): la banca va apagada y quien entró por un titular lleva la flecha. */
  apagado?: boolean; entro?: boolean;
};
/** «c»: la C apagada, en el capitán que elegiste cuando nadie dobló. */
type Gafete = "C" | "V" | "c" | null;

type PropsPieza = {
  j: JugadorMercado | undefined; pos: Posicion; gafete: Gafete; vista: Vista; vivo: boolean;
  elegido: boolean; destino: boolean; alPulsar: () => void; testID: string; ref?: Ref<HostInstance>;
};

export function Pieza({ j, pos, gafete, vista, vivo, elegido, destino, alPulsar, testID, ref }: PropsPieza) {
  const cerrado = vista.estado !== "libre";
  const etiqueta = j
    ? [j.nombre, t.fantasy.pos[j.posicion], gafete === "C" ? t.fantasy.capitan : gafete === "c" ? t.fantasy.capitanSinDoble : gafete === "V" ? t.fantasy.vice : null,
       vista.entro ? t.fantasy.entro : null,
       vista.sello ? t.fantasy.sello[vista.sello] : null,
       vista.puntos != null ? `${vista.puntos} ${t.fantasy.pts}` : `${j.precio}`, cerrado ? t.fantasy.cerrado : null].filter(Boolean).join(", ")
    : `${t.fantasy.elegir[pos]}`;
  return (
    <Pressable ref={ref} onPress={alPulsar} style={[e.pieza, elegido && e.piezaElegida, destino && e.piezaDestino, vista.apagado && e.apagado]} accessibilityRole="button" accessibilityLabel={etiqueta} accessibilityState={{ selected: elegido }} testID={testID}>
      <View style={[e.playera, vista.estado === "termino" && e.oscuro]}>
        {j && vista.sello ? (
          <View style={e.gris}><Prenda deporte="futbol" c1={color.tinta3} c2="#fff" patron={j.equipo.patron} tamano={34} /></View>
        ) : j ? <Prenda deporte="futbol" c1={j.equipo.c1} c2={j.equipo.c2} patron={j.equipo.patron} tamano={34} /> : <Vacia />}
        {vista.sello ? (
          <View style={[e.sello, vista.sello === "descansa" && e.selloDescansa]} testID={`${testID}-sello`}>
            <Text style={[e.selloTexto, vista.sello === "descansa" && e.selloTextoDescansa]} numberOfLines={1}>{t.fantasy.sello[vista.sello]}</Text>
          </View>
        ) : null}
        {cerrado ? <View style={e.candado}><Candado /></View> : null}
        {gafete ? (
          <View style={[e.gafete, gafete === "V" && e.gafeteVice, gafete === "c" && e.gafeteApagado]}>
            <Text style={[e.gafeteTexto, gafete === "V" && e.gafeteViceTexto, gafete === "c" && e.gafeteApagadoTexto]}>{gafete === "V" ? t.fantasy.letraVice : t.fantasy.letraCapitan}</Text>
          </View>
        ) : null}
        {vista.entro ? <View style={e.flecha} testID={`${testID}-entro`}><Flecha /></View> : null}
        {vista.estado === "jugando" ? <View style={e.enJuego} /> : null}
      </View>
      <View style={[e.nombre, cerrado && e.nombreCerrado]}>
        <Text style={[e.nombreTexto, cerrado && e.nombreTextoCerrado, (!j || vista.sello === "fuera") && e.nombreVacio]} numberOfLines={1}>{j ? j.nombre : pos}</Text>
      </View>
      {vista.puntos != null ? (
        <View style={[e.puntos, vista.sello && e.puntosSello]}><Text style={[e.puntosTexto, vista.sello && e.puntosTextoSello]}>{vista.puntos}</Text></View>
      ) : vivo && vista.hora ? (
        <Text style={e.bajo}>{vista.hora}</Text>
      ) : j ? (
        <Text style={e.bajo}>{j.precio}</Text>
      ) : null}
    </Pressable>
  );
}

type PropsCancha = {
  b: Borrador; jugadores: Map<number, JugadorMercado>; vista: (id: number | null) => Vista; vivo: boolean;
  elegido: Lugar | null; destinos: Set<string>; alPulsar: (l: Lugar) => void;
  /** La ficha de puntos abierta: a quién apunta y lo que lleva dentro. */
  /** Jornada pasada en la que nadie dobló: la C va apagada en el capitán elegido (artefacto 88, D5). */
  capitanApagado?: boolean;
  ficha?: { lugar: Lugar; nodo: ReactNode } | null;
};

const llave = (l: Lugar) => `${l.lado}:${l.i}`;
type Caja = { x: number; y: number; w: number; h: number };
const MARGEN = 8;

export function Cancha({ b, jugadores, vista, vivo, elegido, destinos, alPulsar, ficha, capitanApagado }: PropsCancha) {
  const caja = useRef<HostInstance>(null);
  const piezas = useRef(new Map<string, HostInstance>());
  const [medida, setMedida] = useState({ w: 0, h: 0 });
  const [alturaCancha, setAlturaCancha] = useState(0);
  const [ancla, setAncla] = useState<{ llave: string; c: Caja } | null>(null);
  const abierta = ficha ? llave(ficha.lugar) : null;

  // Dónde quedó el jugador dentro de la caja (cancha + banca): de ahí cuelga la ficha.
  useLayoutEffect(() => {
    const nodo = abierta ? piezas.current.get(abierta) : undefined;
    if (!abierta || !nodo || !caja.current) { setAncla(null); return; }
    nodo.measureLayout(caja.current, (x, y, w, h) => setAncla({ llave: abierta, c: { x, y, w, h } }), () => setAncla(null));
  }, [abierta, medida.w, medida.h]);

  const pieza = (lado: Lado, i: number) => {
    const h = b[lado][i]!;
    const l = { lado, i };
    return (
      <Pieza key={llave(l)} ref={(v: HostInstance | null) => { if (v) piezas.current.set(llave(l), v); else piezas.current.delete(llave(l)); }}
        j={h.id != null ? jugadores.get(h.id) : undefined} pos={h.pos} vivo={vivo}
        gafete={h.id != null && h.id === b.capitan ? (capitanApagado ? "c" : "C") : h.id != null && h.id === b.vice ? "V" : null}
        vista={vista(h.id)} elegido={elegido?.lado === lado && elegido.i === i} destino={destinos.has(llave(l))}
        alPulsar={() => alPulsar(l)} testID={`fantasy-${lado}-${i}`} />
    );
  };
  let flotante: ReactNode = null;
  if (ficha && ancla && ancla.llave === abierta && medida.w > 0) {
    const ancho = Math.min(medida.w - MARGEN * 2, 340);
    const cx = ancla.c.x + ancla.c.w / 2;
    const izq = Math.min(Math.max(cx - ancho / 2, MARGEN), medida.w - ancho - MARGEN);
    // En la mitad de abajo de la cancha (y en la banca) se abre hacia arriba; en la de arriba, hacia abajo.
    const haciaArriba = ancla.c.y + ancla.c.h / 2 > (alturaCancha || medida.h) / 2;
    const pico = Math.min(Math.max(cx - izq, 22), ancho - 22);
    flotante = (
      <View pointerEvents="box-none" style={[e.ficha, { width: ancho, left: izq }, haciaArriba ? { bottom: medida.h - ancla.c.y + 6 } : { top: ancla.c.y + ancla.c.h + 6 }]}>
        <View style={[e.pico, { left: pico - 7 }, haciaArriba ? e.picoAbajo : e.picoArriba]} />
        {ficha.nodo}
      </View>
    );
  }

  return (
    <View ref={caja} style={e.caja} onLayout={(ev) => setMedida({ w: ev.nativeEvent.layout.width, h: ev.nativeEvent.layout.height })}>
      <Vidrio style={e.cancha}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(ev) => setAlturaCancha(ev.nativeEvent.layout.height)} />
        <View style={e.lineas} pointerEvents="none">
          <View style={e.mitad} />
          <View style={e.circulo} />
        </View>
        {filas(b).map((f) => (
          <View key={f.pos} style={e.fila}>{f.lugares.map((i) => pieza("titulares", i))}</View>
        ))}
      </Vidrio>
      <Vidrio style={e.banca}>
        <View style={e.bancaRotuloCaja}><Text style={e.bancaRotulo}>{t.fantasy.banca.toUpperCase()}</Text></View>
        <View style={e.bancaFila}>{b.banca.map((_, i) => pieza("banca", i))}</View>
      </Vidrio>
      {flotante}
    </View>
  );
}

function Candado() {
  return (
    <Svg width={10} height={10} viewBox="0 0 10 10">
      <Rect x={1.5} y={4.3} width={7} height={5.2} rx={1.3} fill="#fff" />
      <Path d="M3.2 4.5V3.2a1.8 1.8 0 0 1 3.6 0v1.3" stroke="#fff" strokeWidth={1.3} fill="none" />
    </Svg>
  );
}

function Flecha() {
  return (
    <Svg width={9} height={9} viewBox="0 0 10 10">
      <Path d="M5 8.5V1.8M2 4.6l3-3 3 3" stroke={color.limaTinta} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function Vacia() {
  return (
    <Svg width={34} height={34} viewBox="0 0 32 32">
      <Path d="M11 4l-6 3-3 7 5 2v12h18V16l5-2-3-7-6-3c-.6 2-2.6 3.2-5 3.2S11.6 6 11 4z" fill="none" stroke={color.tinta3} strokeWidth={1.4} strokeDasharray="2.6 2.4" strokeLinejoin="round" />
      <Circle cx={16} cy={18} r={4.6} fill={color.magenta} />
      <Path d="M16 15.8v4.4M13.8 18h4.4" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

const e = StyleSheet.create({
  caja: { gap: 10 },
  ficha: {
    position: "absolute", zIndex: 20, padding: 12, borderRadius: 18, backgroundColor: color.fondo,
    borderWidth: 1, borderColor: color.linea,
    shadowColor: "#1E0A32", shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 14,
  },
  pico: { position: "absolute", width: 14, height: 14, backgroundColor: color.fondo, borderColor: color.linea, transform: [{ rotate: "45deg" }] },
  picoAbajo: { bottom: -7.5, borderRightWidth: 1, borderBottomWidth: 1 },
  picoArriba: { top: -7.5, borderLeftWidth: 1, borderTopWidth: 1 },
  cancha: { borderRadius: radio.tarjeta, paddingVertical: 14, paddingHorizontal: 6, gap: 12 },
  lineas: { position: "absolute", top: 8, left: 8, right: 8, bottom: 8, borderRadius: 18, borderWidth: 1, borderColor: color.linea, alignItems: "center", justifyContent: "center" },
  mitad: { position: "absolute", left: 0, right: 0, top: "50%", height: 1, backgroundColor: color.linea },
  circulo: { width: 86, height: 86, borderRadius: 43, borderWidth: 1, borderColor: color.linea },
  fila: { flexDirection: "row", justifyContent: "space-evenly", alignItems: "flex-start" },
  pieza: { width: 70, alignItems: "center", gap: 3, paddingVertical: 4, borderRadius: 14 },
  piezaElegida: { backgroundColor: "rgba(239, 48, 147, 0.10)" },
  piezaDestino: { backgroundColor: color.limaVelo },
  playera: { width: 38, height: 36, alignItems: "center", justifyContent: "center" },
  oscuro: { opacity: 0.45 },
  gris: { opacity: 0.55 },
  sello: { position: "absolute", top: 11, alignSelf: "center", paddingHorizontal: 5, paddingVertical: 2.5, borderRadius: 5, backgroundColor: color.tinta, transform: [{ rotate: "-8deg" }] },
  selloDescansa: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: color.tinta3 },
  selloTexto: { fontFamily: fuente.textoNegro, fontSize: 8.5, letterSpacing: 0.5, color: "#fff", textTransform: "uppercase" },
  selloTextoDescansa: { color: color.tinta2 },
  candado: { position: "absolute", bottom: -2, alignSelf: "center", width: 17, height: 17, borderRadius: 9, backgroundColor: color.tinta, borderWidth: 1.5, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  gafete: { position: "absolute", top: -5, right: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: color.magenta, borderWidth: 1.5, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  gafeteVice: { backgroundColor: "#fff", borderColor: color.magenta },
  gafeteTexto: { fontFamily: fuente.textoNegro, fontSize: 9.5, color: "#fff" },
  gafeteViceTexto: { color: color.magenta },
  gafeteApagado: { backgroundColor: "#fff", borderColor: color.tinta3, borderStyle: "dashed" },
  gafeteApagadoTexto: { color: color.tinta3 },
  flecha: { position: "absolute", top: -5, left: -9, width: 17, height: 17, borderRadius: 9, backgroundColor: color.lima, borderWidth: 1.5, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  apagado: { opacity: 0.55 },
  enJuego: { position: "absolute", top: -3, left: -7, width: 11, height: 11, borderRadius: 6, backgroundColor: color.lima, borderWidth: 1.5, borderColor: color.limaTinta },
  nombre: { maxWidth: 70, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radio.pildora, backgroundColor: "rgba(255,255,255,0.92)" },
  nombreCerrado: { backgroundColor: color.tinta },
  nombreTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta },
  nombreTextoCerrado: { color: "#fff" },
  nombreVacio: { color: color.tinta3 },
  bajo: { fontFamily: fuente.textoFuerte, fontSize: 11, color: color.tinta2, fontVariant: ["tabular-nums"] },
  puntos: { minWidth: 26, paddingHorizontal: 7, paddingVertical: 1, borderRadius: radio.pildora, backgroundColor: color.lima, alignItems: "center" },
  puntosSello: { backgroundColor: color.velo },
  puntosTextoSello: { color: color.tinta3 },
  puntosTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  banca: { flexDirection: "row", alignItems: "center", borderRadius: radio.tarjeta, paddingVertical: 8, paddingLeft: 4, paddingRight: 8 },
  bancaRotuloCaja: { width: 18, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  bancaRotulo: { position: "absolute", width: 64, left: -23, fontFamily: fuente.textoNegro, fontSize: 9, letterSpacing: 1.2, color: color.tinta3, transform: [{ rotate: "-90deg" }], textAlign: "center" },
  bancaFila: { flex: 1, flexDirection: "row", justifyContent: "space-evenly" },
});
