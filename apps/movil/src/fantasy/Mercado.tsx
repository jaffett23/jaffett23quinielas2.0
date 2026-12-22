/**
 * El mercado, en una hoja: los jugadores de la posición que se cambia, del más caro al más
 * barato. Arriba, quién sale y hasta cuánto alcanza. Lo que no se puede elegir (no alcanza, ya
 * tienes 3 de su equipo, su partido ya empezó) se queda a la vista, apagado, con su razón para
 * el lector de pantalla.
 * La Champions (artefacto 64 · A, elegido el 14 dic 2026): cada equipo dice cuántos llevas de su
 * tope de la ronda (3, 4, 5 u 8; en rojo si ya está lleno) y los eliminados no aparecen.
 * Dejar presionado a un jugador (D8 del artefacto 90, pedido el 22 dic 2026) abre debajo de su fila su próximo
 * partido y cómo viene, antes de ficharlo; también al que no se puede elegir. Otra vez, se cierra.
 */
import { useMemo, useState, type ReactNode } from "react";
import * as Haptics from "expo-haptics";
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import type { Posicion } from "@jaffett23/reglas";
import { Hoja } from "@/grupos/Piezas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Prenda } from "@/ui/Prenda";
import type { EquipoFantasy, JugadorMercado } from "./datos";

type Orden = "precio" | "puntos";

type Props = {
  visible: boolean; alCerrar: () => void; pos: Posicion; sale: JugadorMercado | undefined; hasta: number;
  mercado: JugadorMercado[]; enPlantilla: Set<number>; porEquipo: Map<number, number>; alElegir: (j: JugadorMercado) => void;
  /** Cuántos del mismo equipo caben en la ronda (066). */
  tope: number;
  /** Su ficha antes del partido (artefacto 90 · D8), al dejarlo presionado. */
  ficha?: (j: JugadorMercado) => ReactNode;
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function Mercado({ visible, alCerrar, pos, sale, hasta, mercado, enPlantilla, porEquipo, alElegir, tope, ficha }: Props) {
  const [busca, setBusca] = useState("");
  const [equipo, setEquipo] = useState<number | null>(null);
  const [orden, setOrden] = useState<Orden>("precio");
  const [abierto, setAbierto] = useState<number | null>(null);
  const alternar = (id: number) => {
    if (!ficha) return;
    if (Platform.OS !== "web") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAbierto((x) => (x === id ? null : id));
  };
  // Los equipos que tienen jugadores de esta posición, por abreviatura.
  const equipos = useMemo(() => {
    const m = new Map<number, EquipoFantasy>();
    for (const j of mercado) if (j.posicion === pos && j.estado !== "fuera") m.set(j.equipo.id, j.equipo);
    return [...m.values()].sort((a, b) => a.abrev.localeCompare(b.abrev));
  }, [mercado, pos]);
  // De mayor a menor, por precio o por puntos de la edición (pedido de Braulio, 8 dic 2026).
  const lista = useMemo(() => {
    const q = sinAcentos(busca.trim());
    const otro: Orden = orden === "precio" ? "puntos" : "precio";
    return mercado
      .filter((j) => j.posicion === pos && j.estado !== "fuera" && !enPlantilla.has(j.id) && (equipo == null || j.equipo.id === equipo) && (!q || sinAcentos(`${j.nombre} ${j.equipo.abrev}`).includes(q)))
      .sort((a, b) => b[orden] - a[orden] || b[otro] - a[otro] || a.nombre.localeCompare(b.nombre));
  }, [mercado, pos, enPlantilla, busca, equipo, orden]);

  // El que sale libera su lugar del equipo.
  const delEquipo = (eq: number) => (porEquipo.get(eq) ?? 0) - (sale && sale.equipo.id === eq ? 1 : 0);
  function razon(j: JugadorMercado) {
    if (j.cerrado) return t.fantasy.cerrado;
    if (delEquipo(j.equipo.id) >= tope) return t.fantasy.lleno.replace("{n}", String(tope));
    if (j.precio > hasta + 1e-9) return t.fantasy.noAlcanza;
    return null;
  }
  const ordenada = useMemo(() => lista.map((j) => ({ j, no: razon(j) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lista, hasta, porEquipo, sale, tope]);

  return (
    <Hoja visible={visible} alCerrar={() => { setBusca(""); setEquipo(null); setAbierto(null); alCerrar(); }} testID="fantasy-mercado">
      <View style={e.cabeza}>
        <Text style={e.titulo} numberOfLines={1}>
          {sale ? `${t.fantasy.sale} ${sale.nombre}` : t.fantasy.elegir[pos]}
        </Text>
        <Text style={e.sub}>{t.fantasy.pos[pos]} · {t.fantasy.hasta} {fmt(hasta)}</Text>
      </View>
      <View style={e.buscar}>
        <Svg width={15} height={15} viewBox="0 0 16 16"><Circle cx={7} cy={7} r={5} stroke={color.tinta3} strokeWidth={1.8} fill="none" /><Path d="M11 11l3.5 3.5" stroke={color.tinta3} strokeWidth={1.8} strokeLinecap="round" /></Svg>
        <TextInput value={busca} onChangeText={setBusca} placeholder={t.fantasy.buscar} placeholderTextColor={color.tinta3} style={e.campo} autoCorrect={false} autoCapitalize="none" testID="fantasy-buscar" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.equipos} style={e.equiposCaja}>
        <Pressable onPress={() => setEquipo(null)} style={[e.equipo, equipo == null && e.equipoActivo]} accessibilityRole="button" accessibilityState={{ selected: equipo == null }} testID="fantasy-equipo-todos">
          <Text style={[e.equipoTexto, equipo == null && e.equipoTextoActivo]}>{t.fantasy.todos}</Text>
        </Pressable>
        {equipos.map((q) => {
          const n = delEquipo(q.id), lleno = n >= tope, activo = equipo === q.id;
          return (
            <Pressable key={q.id} onPress={() => setEquipo(activo ? null : q.id)} style={[e.equipo, lleno && e.equipoLleno, activo && e.equipoActivo]}
              accessibilityRole="button" accessibilityLabel={n > 0 ? `${q.abrev}, ${n} ${t.fantasy.de} ${tope}` : q.abrev} accessibilityState={{ selected: activo }} testID={`fantasy-equipo-${q.abrev}`}>
              <Prenda deporte="futbol" c1={q.c1} c2={q.c2} patron={q.patron} tamano={18} />
              <Text style={[e.equipoTexto, lleno && e.equipoTextoLleno, activo && e.equipoTextoActivo]}>{q.abrev}</Text>
              {n > 0 ? <Text style={[e.equipoCuenta, lleno && e.equipoTextoLleno, activo && e.equipoTextoActivo]}>{n}/{tope}</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={e.orden} accessibilityRole="tablist">
        {(["precio", "puntos"] as const).map((o) => (
          <Pressable key={o} onPress={() => setOrden(o)} style={[e.ordenOpcion, orden === o && e.ordenActiva]} accessibilityRole="tab" accessibilityState={{ selected: orden === o }} testID={`fantasy-orden-${o}`}>
            <Text style={[e.ordenTexto, orden === o && e.ordenTextoActivo]}>{o === "precio" ? t.fantasy.precio : t.fantasy.puntos} ↓</Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        style={e.lista}
        data={ordenada}
        keyExtractor={(x) => String(x.j.id)}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        extraData={abierto}
        renderItem={({ item: { j, no } }) => {
          const elegir = () => { setBusca(""); setAbierto(null); alElegir(j); };
          return (
            <View style={abierto === j.id && e.abierta}>
            <Pressable onPress={() => { if (!no) elegir(); }} onLongPress={() => alternar(j.id)} delayLongPress={350}
              style={({ pressed }) => [e.fila, pressed && e.filaPulsada, !!no && e.apagada]}
              accessibilityRole="button" accessibilityLabel={`${j.nombre}, ${j.equipo.abrev}, ${j.puntos} ${t.fantasy.pts}, ${fmt(j.precio)}`} accessibilityHint={no ?? undefined}
              accessibilityState={{ disabled: !!no, expanded: abierto === j.id }}
              accessibilityActions={ficha ? [{ name: "longpress", label: t.fantasy.antes.verFicha }] : undefined}
              onAccessibilityAction={(ev) => { if (ev.nativeEvent.actionName === "longpress") alternar(j.id); }}
              testID={`fantasy-mercado-${j.id}`}>
              <Prenda deporte="futbol" c1={j.equipo.c1} c2={j.equipo.c2} patron={j.equipo.patron} tamano={28} />
              <View style={e.medio}>
                <Text style={e.nombre} numberOfLines={1}>{j.nombre}</Text>
                <Text style={e.detalle}>{j.equipo.abrev} · {j.puntos} {t.fantasy.pts}</Text>
              </View>
              {j.cerrado ? <View style={e.candado}><Svg width={9} height={9} viewBox="0 0 10 10"><Path d="M2 4.6h6v4.6H2zM3.3 4.6V3.3a1.7 1.7 0 0 1 3.4 0v1.3" stroke="#fff" strokeWidth={1.2} fill="none" /></Svg></View> : null}
              <Text style={e.precio}>{fmt(j.precio)}</Text>
            </Pressable>
            {abierto === j.id && ficha ? (
              <View style={e.ficha} testID={`fantasy-mercado-ficha-${j.id}`}>
                {ficha(j)}
                {!no ? <Boton texto={t.fantasy.antes.fichar} alPulsar={elegir} testID="fantasy-mercado-fichar" /> : null}
              </View>
            ) : null}
            </View>
          );
        }}
      />
    </Hoja>
  );
}

const e = StyleSheet.create({
  cabeza: { gap: 2 },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.3 },
  sub: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  buscar: { flexDirection: "row", alignItems: "center", gap: 8, height: 42, paddingHorizontal: 12, borderRadius: radio.campo, backgroundColor: color.velo },
  campo: { flex: 1, fontFamily: fuente.texto, fontSize: 15, color: color.tinta, paddingVertical: 0 },
  lista: { maxHeight: 400 },
  equiposCaja: { flexGrow: 0, marginHorizontal: -18 },
  equipos: { gap: 6, paddingHorizontal: 18 },
  equipo: { flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 10, borderRadius: radio.pildora, backgroundColor: color.velo },
  equipoActivo: { backgroundColor: color.tinta },
  equipoTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta2 },
  equipoTextoActivo: { color: "#fff" },
  equipoLleno: { backgroundColor: color.rojoVelo },
  equipoTextoLleno: { color: color.rojoTinta },
  equipoCuenta: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta2, opacity: 0.75, fontVariant: ["tabular-nums"] },
  orden: { flexDirection: "row", gap: 6 },
  ordenOpcion: { paddingHorizontal: 10, height: 26, borderRadius: radio.pildora, justifyContent: "center" },
  ordenActiva: { backgroundColor: color.lima },
  ordenTexto: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  ordenTextoActivo: { fontFamily: fuente.textoNegro, color: color.limaTinta },
  fila: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 14 },
  filaPulsada: { backgroundColor: color.velo },
  apagada: { opacity: 0.38 },
  abierta: { borderRadius: 16, backgroundColor: color.canchaChica, marginVertical: 4 },
  ficha: { paddingHorizontal: 8, paddingBottom: 10, gap: 10 },
  medio: { flex: 1, minWidth: 0, gap: 1 },
  nombre: { fontFamily: fuente.textoNegro, fontSize: 14.5, color: color.tinta },
  detalle: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  candado: { width: 18, height: 18, borderRadius: 9, backgroundColor: color.tinta, alignItems: "center", justifyContent: "center" },
  precio: { minWidth: 34, textAlign: "right", fontFamily: fuente.titulo, fontSize: 17, color: color.tinta, fontVariant: ["tabular-nums"] },
});
