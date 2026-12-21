/**
 * Las piezas del simulador de la Champions en la app (paso 5, 18 de diciembre de 2026), gemelas
 * de apps/sitio/app/simulador/champions/SimuladorChampions.tsx. Lo elegido: fila A «Mitades con
 * centro» y playoff A «Parejas con ⇄» (artefacto 68) y la llave en árbol vertical (artefacto 76 C).
 * Un toque elige; otro toque en lo mismo regresa al favorito. Las reglas, en @jaffett23/reglas.
 */
import * as Haptics from "expo-haptics";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import {
  zonaChampions, type DecisionFutbol, type FilaFutbol, type LadoSerie, type PendienteSimFutbol, type ResultadoFutbol, type SerieResuelta,
} from "@jaffett23/reglas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import type { EquipoFutbol } from "./datosFutbol";
import { pintura } from "./Piezas";

export type EquiposFutbol = Record<string, EquipoFutbol>;
const vibrar = () => { if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {}); };
const pct = (x: number) => `${Math.round(x * 100)} %`;

export function Jersey({ e, tamano = 24, aro = false }: { e: EquipoFutbol | undefined; tamano?: number; aro?: boolean }) {
  const prenda = <Prenda deporte="futbol" c1={e?.c1} c2={e?.c2} patron={e?.patron} tamano={tamano} />;
  return aro ? <View style={s.aro}>{prenda}</View> : prenda;
}

type FilaProps = {
  p: PendienteSimFutbol; d: DecisionFutbol; equipos: EquiposFutbol; elegido: boolean;
  quiniela: readonly [number, number] | undefined; alElegir: (r: ResultadoFutbol) => void;
};

/** Fila A · Mitades con centro: local, la E del empate y visita. El que gana se pinta con su color. */
export function FilaFutbol({ p, d, equipos, elegido, quiniela, alElegir }: FilaProps) {
  const lado = (id: string, r: ResultadoFutbol, prob: number, der: boolean) => {
    const eq = equipos[id];
    const gana = d.resultado === r;
    const pin = pintura(eq);
    return (
      <Pressable
        onPress={() => { vibrar(); alElegir(r); }}
        accessibilityRole="button" accessibilityState={{ selected: gana }} accessibilityLabel={t.simulador.gana(eq?.nombre ?? id)}
        style={({ pressed }) => [s.mitad, der && s.mitadDer, gana && { backgroundColor: pin.fondo, borderColor: "transparent" }, gana && elegido && s.tuya, pressed && s.apretado]}
      >
        <Jersey e={eq} tamano={26} aro={gana} />
        <View style={[s.mitadTexto, der && { alignItems: "flex-end" }]}>
          <Text style={[s.nombre, gana && { color: pin.tinta }]} numberOfLines={1}>{eq?.corto ?? id}</Text>
          <Text style={[s.prob, gana && { color: pin.tinta, opacity: 0.75 }]}>{pct(prob)}</Text>
        </View>
      </Pressable>
    );
  };
  const empate = d.resultado === "E";
  return (
    <View>
      <View style={s.fila}>
        {lado(p.local, "L", p.prob.local, false)}
        <Pressable
          onPress={() => { vibrar(); alElegir("E"); }}
          accessibilityRole="button" accessibilityState={{ selected: empate }}
          accessibilityLabel={t.simuladorUcl.empateLargo(equipos[p.local]?.corto ?? "", equipos[p.visita]?.corto ?? "")}
          style={({ pressed }) => [s.e, empate && s.eGana, empate && elegido && s.tuya, pressed && s.apretado]}
        >
          <Text style={[s.eLetra, empate && { color: "#fff" }]}>{t.simuladorUcl.empate}</Text>
          <Text style={[s.prob, empate && { color: "#fff", opacity: 0.7 }]}>{pct(p.prob.empate)}</Text>
        </Pressable>
        {lado(p.visita, "V", p.prob.visita, true)}
      </View>
      <View style={s.fuente}>
        {d.fuente === "quiniela" && quiniela
          ? <Text style={s.fuenteQuiniela}>{t.simuladorUcl.quiniela(quiniela[0], quiniela[1])}</Text>
          : <Text style={s.fuenteTexto}>{d.fuente === "tu" ? t.simulador.tu : t.simuladorUcl.fuente[p.fuente]}</Text>}
      </View>
    </View>
  );
}

/** La tabla de 36 con sus dos rayas: la del 8.º (octavos directo) y la del 24.º (playoff). */
export function TablaChampions({ tabla, equipos, liga = "champions" }: { tabla: FilaFutbol[]; equipos: EquiposFutbol; liga?: "champions" | "liga-mx" }) {
  const mx = liga === "liga-mx";
  return (
    <View>
      <View style={s.cabTabla}>
        <Text style={[s.cabTexto, { width: 22 }]}>#</Text>
        <Text style={[s.cabTexto, { flex: 1 }]}>{t.simulador.equipo}</Text>
        <Text style={[s.cabTexto, s.celda]}>{t.simuladorUcl.pts}</Text>
        <Text style={[s.cabTexto, s.celda]}>{t.simuladorUcl.dif}</Text>
      </View>
      {tabla.map((f, i) => {
        const n = i + 1;
        const eq = equipos[f.id];
        return (
          <View key={f.id}>
            {mx ? (n === 9 ? <Raya texto={t.simuladorUcl.fuera} /> : null)
              : n === 9 ? <Raya texto={t.simuladorUcl.octavos} /> : n === 25 ? <Raya texto={t.simuladorUcl.fuera} /> : null}
            <View style={[s.filaTabla, (mx ? n > 8 : zonaChampions(n) === "fuera") && { opacity: 0.55 }]}>
              <Text style={s.lugar}>{n}</Text>
              <View style={s.filaEquipo}>
                <Jersey e={eq} tamano={20} />
                <Text style={s.filaNombre} numberOfLines={1}>{eq?.corto ?? f.id}</Text>
                {f.porConfirmar ? <Text style={s.porConfirmar}>{t.simuladorUcl.porConfirmar}</Text> : null}
              </View>
              <Text style={[s.celda, s.pts]}>{f.pts}</Text>
              <Text style={[s.celda, s.dif]}>{f.dif > 0 ? `+${f.dif}` : f.dif}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Raya({ texto }: { texto: string }) {
  return (
    <View style={s.raya} accessibilityElementsHidden>
      <Text style={s.rayaTexto}>{texto}</Text><View style={s.rayaLinea} />
    </View>
  );
}

type PlayoffProps = {
  series: SerieResuelta[]; equipos: EquiposFutbol; lugar: (id: string) => number;
  sorteo: boolean[]; sorteoFijo: boolean; alSortear: (bloque: number) => void; alTocar: (clave: string, l: LadoSerie) => void;
};

/** Playoff A · Parejas con ⇄: cuatro bloques (9/10 contra 23/24…); ⇄ cruza al revés el bloque. */
export function PlayoffChampions({ series, equipos, lugar, sorteo, sorteoFijo, alSortear, alTocar }: PlayoffProps) {
  return (
    <View style={{ gap: 10 }}>
      {[0, 1, 2, 3].map((b) => {
        const par = [series.find((x) => x.clave === `playoff-${2 * b}`), series.find((x) => x.clave === `playoff-${2 * b + 1}`)];
        const cab = `${9 + 2 * b}/${10 + 2 * b}`, aba = `${23 - 2 * b}/${24 - 2 * b}`, oct = `${7 - 2 * b} ${b === 0 ? "u" : "o"} ${8 - 2 * b}`;
        return (
          <View key={b} style={s.par}>
            <View style={s.parCab}>
              <Text style={s.parTexto}>{t.simuladorUcl.bloque(cab, aba, oct)}</Text>
              {sorteoFijo ? <Text style={s.fijo}>{t.simuladorUcl.fijo}</Text> : (
                <Pressable onPress={() => { vibrar(); alSortear(b); }} hitSlop={6} accessibilityRole="button" accessibilityState={{ selected: !!sorteo[b] }}
                  style={({ pressed }) => [s.sorteo, sorteo[b] && s.sorteoCambiado, pressed && s.apretado]}>
                  <Text style={[s.sorteoTexto, sorteo[b] && { color: "#fff" }]}>⇄ {t.simuladorUcl.sorteo}</Text>
                </Pressable>
              )}
            </View>
            {par.map((x) => x ? (
              <View key={x.clave} style={[s.serie, x.elegida && s.serieTuya]}>
                {(["alto", "bajo"] as LadoSerie[]).map((l) => {
                  const id = x[l], eq = equipos[id], gana = x.ganador === id, pin = pintura(eq);
                  return (
                    <Pressable key={l} onPress={() => { vibrar(); alTocar(x.clave, l); }}
                      accessibilityRole="button" accessibilityState={{ selected: gana }} accessibilityLabel={t.simulador.gana(eq?.nombre ?? id)}
                      style={({ pressed }) => [s.sl, l === "bajo" && s.mitadDer, gana ? { backgroundColor: pin.fondo, borderColor: "transparent" } : s.pierde, pressed && s.apretado]}>
                      <Text style={[s.n, gana && { color: pin.tinta }]}>{lugar(id)}</Text>
                      <Jersey e={eq} tamano={20} aro={gana} />
                      <Text style={[s.slNombre, gana && { color: pin.tinta }, l === "bajo" && { textAlign: "right" }]} numberOfLines={1}>{eq?.corto ?? id}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null)}
          </View>
        );
      })}
    </View>
  );
}

/** Liguilla A · Se reordena (artefacto 68): cuartos, la frase de la re-siembra, semis, final y campeón. */
export function LiguillaMx({ series, reorden, campeon, equipos, lugar, alTocar }: {
  series: SerieResuelta[]; reorden: [number, number][]; campeon: string; equipos: EquiposFutbol; lugar: (id: string) => number; alTocar: (clave: string, l: LadoSerie) => void;
}) {
  const porClave = Object.fromEntries(series.map((x) => [x.clave, x]));
  const serie = (clave: string) => {
    const x = porClave[clave];
    if (!x) return null;
    return (
      <View key={clave} style={[s.serie, x.elegida && s.serieTuya]}>
        {(["alto", "bajo"] as LadoSerie[]).map((l) => {
          const id = x[l], eq = equipos[id], gana = x.ganador === id, pin = pintura(eq);
          return (
            <Pressable key={l} onPress={() => { vibrar(); alTocar(clave, l); }}
              accessibilityRole="button" accessibilityState={{ selected: gana }} accessibilityLabel={t.simulador.gana(eq?.nombre ?? id)}
              style={({ pressed }) => [s.sl, l === "bajo" && s.mitadDer, gana ? { backgroundColor: pin.fondo, borderColor: "transparent" } : s.pierde, pressed && s.apretado]}>
              <Text style={[s.n, gana && { color: pin.tinta }]}>{lugar(id)}</Text>
              <Jersey e={eq} tamano={20} aro={gana} />
              <Text style={[s.slNombre, gana && { color: pin.tinta }, l === "bajo" && { textAlign: "right" }]} numberOfLines={1}>{eq?.corto ?? id}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  };
  const M = t.simuladorMx;
  const c = equipos[campeon], pc = pintura(c);
  return (
    <View style={{ gap: 8 }}>
      <View style={s.mxRot}><Text style={s.mxRotTexto}>{M.cuartos}</Text><Text style={s.mxRotSub}>{M.global}</Text></View>
      {[0, 1, 2, 3].map((i) => serie(`cuartos-${i}`))}
      {reorden.length === 2 ? <Text style={s.mxReorden}>{M.reorden(reorden[0]!, reorden[1]!)}</Text> : null}
      <View style={s.mxRot}><Text style={s.mxRotTexto}>{M.semis}</Text></View>
      {serie("semis-0")}{serie("semis-1")}
      <View style={s.mxRot}><Text style={s.mxRotTexto}>{M.final}</Text><Text style={s.mxRotSub}>{M.penales}</Text></View>
      {serie("final")}
      {c ? (
        <View style={[s.mxCampeon, { backgroundColor: pc.fondo }]}>
          <Jersey e={c} tamano={40} aro />
          <Text style={[s.campeonNombre, { color: pc.tinta, fontSize: 18 }]} numberOfLines={2}>{c.nombre}</Text>
          <Text style={[s.campeonSub, { color: pc.tinta }]}>{t.simuladorUcl.campeon}</Text>
        </View>
      ) : null}
    </View>
  );
}

type Caja = { x: number; y: number; w: number; h: number };
type LlaveProps = { series: SerieResuelta[]; campeon: string; equipos: EquiposFutbol; lugar: (id: string) => number; alTocar: (clave: string, l: LadoSerie) => void };

/** La llave en árbol vertical: la mitad de arriba cae a la final, la de abajo sube. Gemela de la NFL. */
export function LlaveChampions({ series, campeon, equipos, lugar, alTocar }: LlaveProps) {
  const porClave = useMemo(() => Object.fromEntries(series.map((x) => [x.clave, x])), [series]);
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
  const medida = (ev: LayoutChangeEvent): Caja => { const { x, y, width, height } = ev.nativeEvent.layout; return { x, y, w: width, h: height }; };
  const enFila = (fila: string) => (ev: LayoutChangeEvent) => { filas.current[fila] = medida(ev); remedir(); };
  const enCaja = (clave: string, fila: string) => (ev: LayoutChangeEvent) => { cajas.current[clave] = { ...medida(ev), fila }; remedir(); };
  const enRenglon = (clave: string, id: string) => (ev: LayoutChangeEvent) => { renglones.current[`${clave}|${id}`] = medida(ev); remedir(); };

  const trazos = useMemo(() => {
    void vuelta;
    const absoluta = (clave: string): Caja | null => {
      const c = cajas.current[clave]; const f = c && filas.current[c.fila];
      return c && f ? { x: f.x + c.x, y: f.y + c.y, w: c.w, h: c.h } : null;
    };
    const salida: { d: string; color: string }[] = [];
    for (const x of series) {
      const destino = absoluta(x.clave);
      if (!destino) continue;
      for (const [id, de] of Object.entries(x.de)) {
        const a = de ? absoluta(de) : null, r = renglones.current[`${x.clave}|${id}`];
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
  }, [vuelta, series, equipos]);

  const caja = (clave: string, fila: string, corto: boolean, estilo: object) => {
    const x = porClave[clave];
    if (!x) return null;
    return (
      <View key={clave} onLayout={enCaja(clave, fila)} style={[s.cruce, x.elegida && s.cruceTuyo, estilo]}>
        {(["alto", "bajo"] as LadoSerie[]).map((l) => {
          const id = x[l], eq = equipos[id], gana = x.ganador === id, pin = pintura(eq);
          return (
            <Pressable key={l} onLayout={enRenglon(clave, id)} onPress={() => { vibrar(); alTocar(clave, l); }}
              accessibilityRole="button" accessibilityState={{ selected: gana }} accessibilityLabel={t.simulador.gana(eq?.nombre ?? id)}
              style={({ pressed }) => [s.eq, corto && s.eqCorto, gana ? { backgroundColor: pin.fondo } : s.pierde, pressed && s.apretado]}>
              <Text style={[s.n, corto && s.nCorto, gana && { color: pin.tinta }]}>{lugar(id)}</Text>
              <Jersey e={eq} tamano={corto ? 15 : 18} aro={gana && !corto} />
              <Text style={[s.eqNombre, corto && { fontSize: 11.5 }, gana && { color: pin.tinta }]} numberOfLines={1}>{corto ? eq?.abrev : eq?.corto ?? id}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  };
  const rotulo = (texto: string) => <Text style={s.rotulo}>{texto}</Text>;
  const fila = (nombre: string, hijos: ReactNode) => <View onLayout={enFila(nombre)} style={s.filaLlave}>{hijos}</View>;
  const R = t.simuladorUcl.rondas;
  const c = equipos[campeon];
  const pc = pintura(c);

  return (
    <View onLayout={(ev) => setLienzo({ w: ev.nativeEvent.layout.width, h: ev.nativeEvent.layout.height })}>
      <Svg width={lienzo.w} height={lienzo.h} style={s.lineas} pointerEvents="none">
        {trazos.map((x, i) => <Path key={i} d={x.d} stroke={x.color} strokeWidth={2.5} strokeLinejoin="round" fill="none" />)}
      </Svg>
      {rotulo(R.octavos)}{fila("o1", [0, 1, 2, 3].map((i) => caja(`octavos-${i}`, "o1", true, s.chica)))}
      {rotulo(R.cuartos)}{fila("c1", [0, 1].map((i) => caja(`cuartos-${i}`, "c1", false, s.media)))}
      {rotulo(R.semis)}{fila("s1", caja("semis-0", "s1", false, s.grande))}
      <Text style={[s.rotulo, s.rotuloFinal]}>{R.final}</Text>
      <View onLayout={enFila("f")} style={s.final}>
        {caja("final", "f", false, { flex: 1, justifyContent: "center" })}
        {c ? (
          <View style={[s.campeon, { backgroundColor: pc.fondo }]}>
            <Jersey e={c} tamano={38} aro />
            <Text style={[s.campeonNombre, { color: pc.tinta }]} numberOfLines={2}>{c.nombre}</Text>
            <Text style={[s.campeonSub, { color: pc.tinta }]}>{t.simuladorUcl.campeon}</Text>
          </View>
        ) : null}
      </View>
      {rotulo(R.semis)}{fila("s2", caja("semis-1", "s2", false, s.grande))}
      {rotulo(R.cuartos)}{fila("c2", [2, 3].map((i) => caja(`cuartos-${i}`, "c2", false, s.media)))}
      {rotulo(R.octavos)}{fila("o2", [4, 5, 6, 7].map((i) => caja(`octavos-${i}`, "o2", true, s.chica)))}
    </View>
  );
}

const s = StyleSheet.create({
  aro: { backgroundColor: "#fff", borderRadius: 99, padding: 2 },
  apretado: { transform: [{ scale: 0.98 }] },
  fila: { flexDirection: "row", gap: 6 },
  mitad: { flex: 1, minWidth: 0, minHeight: 58, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 16, borderWidth: 1.5, borderColor: color.linea, backgroundColor: "#fff" },
  mitadDer: { flexDirection: "row-reverse" },
  mitadTexto: { flex: 1, minWidth: 0 },
  tuya: { borderWidth: 2.5, borderColor: color.lima },
  nombre: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  prob: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta3, fontVariant: ["tabular-nums"] },
  e: { width: 54, alignItems: "center", justifyContent: "center", gap: 1, borderRadius: 16, borderWidth: 1.5, borderColor: color.linea, backgroundColor: "#fff" },
  eGana: { backgroundColor: color.tinta, borderColor: "transparent" },
  eLetra: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta },
  fuente: { flexDirection: "row", marginHorizontal: 6, marginTop: 3, marginBottom: 10 },
  fuenteTexto: { fontFamily: fuente.textoFuerte, fontSize: 11, color: color.tinta3 },
  fuenteQuiniela: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.limaTinta, backgroundColor: color.lima, borderRadius: radio.pildora, paddingHorizontal: 6, overflow: "hidden" },
  cabTabla: { flexDirection: "row", alignItems: "center", paddingHorizontal: 4, paddingBottom: 6 },
  cabTexto: { fontFamily: fuente.textoFuerte, fontSize: 11.5, color: color.tinta3 },
  filaTabla: { flexDirection: "row", alignItems: "center", minHeight: 32, paddingHorizontal: 4 },
  lugar: { width: 22, fontFamily: fuente.titulo, fontSize: 12, color: color.tinta3 },
  filaEquipo: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 },
  filaNombre: { flexShrink: 1, fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  porConfirmar: { fontFamily: fuente.textoFuerte, fontSize: 10.5, color: color.tinta3 },
  celda: { width: 38, textAlign: "right", fontVariant: ["tabular-nums"] },
  pts: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  dif: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  raya: { flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 5 },
  rayaLinea: { flex: 1, borderTopWidth: 2, borderStyle: "dashed", borderColor: color.magenta },
  rayaTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.magentaTinta },
  par: { gap: 6, padding: 10, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.7)", borderWidth: 1, borderColor: color.linea },
  parCab: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  parTexto: { flexShrink: 1, fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  fijo: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta3 },
  sorteo: { minHeight: 32, paddingHorizontal: 12, borderRadius: radio.pildora, backgroundColor: "#FFE1EF", justifyContent: "center" },
  sorteoCambiado: { backgroundColor: color.magenta },
  sorteoTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.magentaTinta },
  serie: { flexDirection: "row", gap: 6, padding: 3, borderRadius: 14, borderWidth: 2.5, borderColor: "transparent" },
  serieTuya: { borderColor: color.lima },
  sl: { flex: 1, minWidth: 0, minHeight: 42, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1.5, borderColor: color.linea, backgroundColor: "#fff" },
  slNombre: { flex: 1, fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta },
  pierde: { opacity: 0.55 },
  n: { width: 16, textAlign: "center", fontFamily: fuente.titulo, fontSize: 11.5, color: color.tinta3 },
  lineas: { position: "absolute", left: 0, top: 0 },
  mxRot: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10, marginTop: 6, marginHorizontal: 2 },
  mxRotTexto: { fontFamily: fuente.titulo, fontSize: 14, color: color.tinta },
  mxRotSub: { flexShrink: 1, textAlign: "right", fontFamily: fuente.textoFuerte, fontSize: 11.5, color: color.tinta3 },
  mxReorden: { marginTop: 4, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: "#FFE1EF", color: color.magentaTinta, fontFamily: fuente.textoNegro, fontSize: 13, textAlign: "center", overflow: "hidden" },
  mxCampeon: { marginTop: 6, alignItems: "center", gap: 4, paddingVertical: 18, paddingHorizontal: 12, borderRadius: 22 },
  rotulo: { fontFamily: fuente.titulo, fontSize: 13, color: color.tinta, marginTop: 14, marginBottom: 8, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.85)", borderRadius: 6, paddingRight: 8, paddingVertical: 2, overflow: "hidden" },
  rotuloFinal: { alignSelf: "center", paddingHorizontal: 8, marginTop: 18 },
  filaLlave: { flexDirection: "row", justifyContent: "center", gap: 4 },
  chica: { flexBasis: 84, flexShrink: 1, flexGrow: 0, minWidth: 0 },
  media: { flexBasis: 140, flexShrink: 1, flexGrow: 0 },
  grande: { flexBasis: 160, flexShrink: 1, flexGrow: 0 },
  cruce: { gap: 3, padding: 4, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.97)", borderWidth: 1, borderColor: color.linea },
  cruceTuyo: { borderWidth: 2.5, borderColor: color.lima },
  eq: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32, paddingHorizontal: 5, borderRadius: 10 },
  eqCorto: { gap: 2, paddingHorizontal: 2 },
  nCorto: { width: 15, fontSize: 10 },
  eqNombre: { flexShrink: 1, fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  final: { flexDirection: "row", gap: 8, padding: 10, borderRadius: 22, backgroundColor: color.tinta },
  campeon: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 16 },
  campeonNombre: { fontFamily: fuente.titulo, fontSize: 15, textAlign: "center", letterSpacing: -0.3 },
  campeonSub: { fontFamily: fuente.textoFuerte, fontSize: 11, opacity: 0.8 },
});
