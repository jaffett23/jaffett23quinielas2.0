/**
 * La llave para elegir · artefacto 76, variante C «Árbol vertical» (elegida el 18 de diciembre de
 * 2026, 17:58 CDMX). La AFC cae hacia el Super Bowl, al centro, y la NFC sube hacia él. Cada línea
 * lleva el color del equipo que avanza y sale del cruce que ganó (`origenesLlave`), así la
 * re-siembra se lee sola. Un toque hace avanzar; otro toque regresa al favorito de Fuerza 23.
 * Gemela de apps/sitio/app/simulador/nfl/LlaveVertical.tsx.
 */
import * as Haptics from "expo-haptics";
import { Fragment, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import { origenesLlave, type Conferencia, type Cruce, type LadoCruce, type LlaveNfl, type SiembraNfl } from "@jaffett23/reglas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Casco, pintura, type Equipos } from "./Piezas";

type Props = { llave: LlaveNfl; siembra: SiembraNfl; equipos: Equipos; elegidos: Record<string, LadoCruce>; alTocar: (clave: string, lado: LadoCruce) => void };
type Caja = { x: number; y: number; w: number; h: number };

const vibrar = () => { if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {}); };

export function LlaveVertical({ llave, siembra, equipos, elegidos, alTocar }: Props) {
  const cruces = useMemo<Record<string, Cruce>>(() => Object.fromEntries(llave.cruces.map((c) => [c.clave, c])), [llave]);
  const origenes = useMemo(() => origenesLlave(llave), [llave]);
  // Las medidas llegan por onLayout en tres niveles (fila → cruce → equipo) y se suman aquí.
  const filas = useRef<Record<string, Caja>>({});
  const cajas = useRef<Record<string, Caja & { fila: string }>>({});
  const renglones = useRef<Record<string, Caja>>({});
  const [vuelta, setVuelta] = useState(0);
  const [lienzo, setLienzo] = useState({ w: 0, h: 0 });
  const pendiente = useRef(false);
  const remedir = () => {
    if (pendiente.current) return;
    pendiente.current = true;
    requestAnimationFrame(() => { pendiente.current = false; setVuelta((n) => n + 1); });
  };
  const medida = (e: LayoutChangeEvent): Caja => { const { x, y, width, height } = e.nativeEvent.layout; return { x, y, w: width, h: height }; };
  const enFila = (fila: string) => (e: LayoutChangeEvent) => { filas.current[fila] = medida(e); remedir(); };
  const enCaja = (clave: string, fila: string) => (e: LayoutChangeEvent) => { cajas.current[clave] = { ...medida(e), fila }; remedir(); };
  const enRenglon = (clave: string, id: string) => (e: LayoutChangeEvent) => { renglones.current[`${clave}|${id}`] = medida(e); remedir(); };

  const trazos = useMemo(() => {
    void vuelta;
    const absoluta = (clave: string): Caja | null => {
      const c = cajas.current[clave]; const f = c && filas.current[c.fila];
      return c && f ? { x: f.x + c.x, y: f.y + c.y, w: c.w, h: c.h } : null;
    };
    const salida: { d: string; color: string }[] = [];
    for (const [clave, o] of Object.entries(origenes)) {
      const destino = absoluta(clave);
      if (!destino) continue;
      for (const [id, de] of Object.entries(o)) {
        const a = absoluta(de), r = renglones.current[`${clave}|${id}`];
        if (!a || !r) continue;
        const b = { x: destino.x + r.x, y: destino.y + r.y, w: r.w, h: r.h };
        const baja = b.y > a.y;
        const x1 = a.x + a.w / 2, y1 = baja ? a.y + a.h : a.y;
        const x2 = b.x + b.w / 2, y2 = baja ? b.y : b.y + b.h;
        const ym = (y1 + y2) / 2;
        salida.push({ d: `M${x1.toFixed(1)} ${y1.toFixed(1)}V${ym.toFixed(1)}H${x2.toFixed(1)}V${y2.toFixed(1)}`, color: pintura(equipos[id]).fondo });
      }
    }
    return salida;
  }, [vuelta, origenes, equipos]);

  const lugar = (conf: Conferencia, id: string) => siembra[conf].sembrados.indexOf(id) + 1;
  const caja = (c: Cruce | undefined, conf: Conferencia | null, fila: string, corto: boolean, estilo?: object) => {
    if (!c) return null;
    const lado = (id: string, l: LadoCruce) => {
      const eq = equipos[id];
      const gana = c.ganador === id;
      const pin = pintura(eq);
      return (
        <Pressable
          key={id}
          onLayout={enRenglon(c.clave, id)}
          onPress={() => { vibrar(); alTocar(c.clave, l); }}
          accessibilityRole="button" accessibilityState={{ selected: gana }} accessibilityLabel={t.simulador.gana(eq?.nombre ?? id)}
          style={({ pressed }) => [e.eq, corto && e.eqCorto, gana ? { backgroundColor: pin.fondo } : e.pierde, pressed && { transform: [{ scale: 0.97 }] }]}
        >
          {conf ? <Text style={[e.n, gana && { color: pin.tinta }]}>{lugar(conf, id)}</Text> : null}
          <View style={gana && !corto ? e.casco : undefined}><Casco e={eq} tamano={corto ? 16 : 18} /></View>
          <Text style={[e.nombre, corto && e.nombreCorto, gana && { color: pin.tinta }]} numberOfLines={1}>{corto ? eq?.abrev : eq?.corto ?? id}</Text>
        </Pressable>
      );
    };
    return (
      <View key={c.clave} onLayout={enCaja(c.clave, fila)} style={[e.cruce, elegidos[c.clave] && e.tuyo, estilo]}>
        {lado(c.local, "local")}{lado(c.visita, "visita")}
      </View>
    );
  };
  const rotulo = (conf: Conferencia, ronda: string) => <Text style={e.rotulo}>{conf} · {ronda}</Text>;
  const fila = (clave: string, hijos: ReactNode) => <View onLayout={enFila(clave)} style={e.fila}>{hijos}</View>;
  const comodines = (conf: Conferencia) => {
    const uno = siembra[conf].sembrados[0];
    const f = `${conf}-c`;
    return (
      <Fragment key={f}>
        {rotulo(conf, t.simulador.rondas.comodines)}
        {fila(f, <>
          {uno ? (
            <View onLayout={enCaja(`${conf}-bye`, f)} style={[e.bye, e.descanso]}>
              <Casco e={equipos[uno]} tamano={16} />
              <Text style={[e.nombre, e.nombreCorto]}>{equipos[uno]?.abrev}</Text>
              <Text style={e.descansa}>{t.simulador.descansa}</Text>
            </View>
          ) : null}
          {[1, 2, 3].map((i) => caja(cruces[`${conf}-c${i}`], conf, f, true, e.chica))}
        </>)}
      </Fragment>
    );
  };
  const divisional = (conf: Conferencia) => (
    <Fragment key={`${conf}-d`}>
      {rotulo(conf, t.simulador.rondas.divisional)}
      {fila(`${conf}-d`, <>{caja(cruces[`${conf}-d1`], conf, `${conf}-d`, false, e.media)}{caja(cruces[`${conf}-d2`], conf, `${conf}-d`, false, e.media)}</>)}
    </Fragment>
  );
  const campeonato = (conf: Conferencia) => (
    <Fragment key={`${conf}-f`}>
      {rotulo(conf, t.simulador.rondas.conferencia)}
      {fila(`${conf}-f`, caja(cruces[`${conf}-f`], conf, `${conf}-f`, false, e.grande))}
    </Fragment>
  );
  const campeon = equipos[llave.campeon];
  const pc = pintura(campeon);

  return (
    <View onLayout={(ev) => setLienzo({ w: ev.nativeEvent.layout.width, h: ev.nativeEvent.layout.height })}>
      <Svg width={lienzo.w} height={lienzo.h} style={e.lineas} pointerEvents="none">
        {trazos.map((x, i) => <Path key={i} d={x.d} stroke={x.color} strokeWidth={2.5} strokeLinejoin="round" fill="none" />)}
      </Svg>
      {comodines("AFC")}{divisional("AFC")}{campeonato("AFC")}
      <Text style={[e.rotulo, e.rotuloSb]}>{t.simulador.rondas.super_bowl}</Text>
      <View onLayout={enFila("sb")} style={e.sb}>
        {caja(cruces.sb, null, "sb", false, { flex: 1, justifyContent: "center" })}
        {campeon ? (
          <View style={[e.campeon, { backgroundColor: pc.fondo }]}>
            <View style={e.casco}><Casco e={campeon} tamano={38} /></View>
            <Text style={[e.campeonNombre, { color: pc.tinta }]} numberOfLines={2}>{campeon.nombre}</Text>
            <Text style={[e.campeonSub, { color: pc.tinta }]}>{t.simulador.campeon}</Text>
          </View>
        ) : null}
      </View>
      {campeonato("NFC")}{divisional("NFC")}{comodines("NFC")}
    </View>
  );
}

const e = StyleSheet.create({
  rotulo: { fontFamily: fuente.titulo, fontSize: 13, color: color.tinta, marginTop: 14, marginBottom: 8, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.85)", borderRadius: 6, paddingRight: 8, paddingVertical: 2, overflow: "hidden" },
  rotuloSb: { alignSelf: "center", paddingHorizontal: 8, marginTop: 18 },
  fila: { flexDirection: "row", justifyContent: "center", gap: 7 },
  chica: { flexBasis: 84, flexShrink: 1, flexGrow: 0 },
  descanso: { flexBasis: 66, flexShrink: 1, flexGrow: 0 },
  lineas: { position: "absolute", left: 0, top: 0 },
  eqCorto: { gap: 3, paddingHorizontal: 4 },
  media: { flexBasis: 140, flexShrink: 1, flexGrow: 0 },
  grande: { flexBasis: 160, flexShrink: 1, flexGrow: 0 },
  cruce: { gap: 3, padding: 4, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.97)", borderWidth: 1, borderColor: color.linea },
  tuyo: { borderWidth: 2.5, borderColor: color.lima },
  eq: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32, paddingHorizontal: 5, borderRadius: 10 },
  pierde: { opacity: 0.5 },
  n: { width: 10, textAlign: "center", fontFamily: fuente.titulo, fontSize: 11, color: color.tinta3 },
  nombre: { flexShrink: 1, fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  nombreCorto: { fontSize: 12 },
  casco: { backgroundColor: "#fff", borderRadius: 99, padding: 2 },
  bye: { alignItems: "center", justifyContent: "center", gap: 3, paddingVertical: 6, borderRadius: 14, backgroundColor: "#fff", borderWidth: 1, borderColor: color.linea },
  descansa: { fontFamily: fuente.textoNegro, fontSize: 10, color: color.limaTinta, backgroundColor: color.lima, borderRadius: radio.pildora, paddingHorizontal: 6, paddingVertical: 2, overflow: "hidden" },
  sb: { flexDirection: "row", gap: 8, padding: 10, borderRadius: 22, backgroundColor: color.tinta },
  campeon: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 16 },
  campeonNombre: { fontFamily: fuente.titulo, fontSize: 15, textAlign: "center", letterSpacing: -0.3 },
  campeonSub: { fontFamily: fuente.textoFuerte, fontSize: 11, opacity: 0.8 },
});
