/**
 * El mercado, en una hoja: los jugadores de la posición que se cambia, del más caro al más
 * barato. Arriba, quién sale y hasta cuánto alcanza. Lo que no se puede elegir (no alcanza, ya
 * tienes 3 de su equipo, su partido ya empezó) se queda a la vista, apagado, con su razón para
 * el lector de pantalla.
 */
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { FANTASY, type Posicion } from "@jaffett23/reglas";
import { Hoja } from "@/grupos/Piezas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import type { JugadorMercado } from "./datos";

type Props = {
  visible: boolean; alCerrar: () => void; pos: Posicion; sale: JugadorMercado | undefined; hasta: number;
  mercado: JugadorMercado[]; enPlantilla: Set<number>; porEquipo: Map<number, number>; alElegir: (j: JugadorMercado) => void;
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function Mercado({ visible, alCerrar, pos, sale, hasta, mercado, enPlantilla, porEquipo, alElegir }: Props) {
  const [busca, setBusca] = useState("");
  const lista = useMemo(() => {
    const q = sinAcentos(busca.trim());
    return mercado.filter((j) => j.posicion === pos && !enPlantilla.has(j.id) && (!q || sinAcentos(`${j.nombre} ${j.equipo.abrev}`).includes(q)));
  }, [mercado, pos, enPlantilla, busca]);

  function razon(j: JugadorMercado) {
    if (j.cerrado) return t.fantasy.cerrado;
    // El que sale libera su lugar del equipo.
    const delEquipo = (porEquipo.get(j.equipo.id) ?? 0) - (sale && sale.equipo.id === j.equipo.id ? 1 : 0);
    if (delEquipo >= FANTASY.porEquipo) return t.fantasy.lleno;
    if (j.precio > hasta + 1e-9) return t.fantasy.noAlcanza;
    return null;
  }
  // Primero lo que se puede elegir (del más caro al más barato); lo apagado, al final.
  const ordenada = useMemo(() => lista.map((j) => ({ j, no: razon(j) })).sort((a, b) => Number(!!a.no) - Number(!!b.no)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lista, hasta, porEquipo, sale]);

  return (
    <Hoja visible={visible} alCerrar={() => { setBusca(""); alCerrar(); }} testID="fantasy-mercado">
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
      <FlatList
        style={e.lista}
        data={ordenada}
        keyExtractor={(x) => String(x.j.id)}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        renderItem={({ item: { j, no } }) => {
          return (
            <Pressable disabled={!!no} onPress={() => { setBusca(""); alElegir(j); }} style={({ pressed }) => [e.fila, pressed && e.filaPulsada, !!no && e.apagada]}
              accessibilityRole="button" accessibilityLabel={`${j.nombre}, ${j.equipo.abrev}, ${j.puntos} ${t.fantasy.pts}, ${fmt(j.precio)}`} accessibilityHint={no ?? undefined}
              accessibilityState={{ disabled: !!no }} testID={`fantasy-mercado-${j.id}`}>
              <Prenda deporte="futbol" c1={j.equipo.c1} c2={j.equipo.c2} patron={j.equipo.patron} tamano={28} />
              <View style={e.medio}>
                <Text style={e.nombre} numberOfLines={1}>{j.nombre}</Text>
                <Text style={e.detalle}>{j.equipo.abrev} · {j.puntos} {t.fantasy.pts}</Text>
              </View>
              {j.cerrado ? <View style={e.candado}><Svg width={9} height={9} viewBox="0 0 10 10"><Path d="M2 4.6h6v4.6H2zM3.3 4.6V3.3a1.7 1.7 0 0 1 3.4 0v1.3" stroke="#fff" strokeWidth={1.2} fill="none" /></Svg></View> : null}
              <Text style={e.precio}>{fmt(j.precio)}</Text>
            </Pressable>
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
  lista: { maxHeight: 440 },
  fila: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 14 },
  filaPulsada: { backgroundColor: color.velo },
  apagada: { opacity: 0.38 },
  medio: { flex: 1, minWidth: 0, gap: 1 },
  nombre: { fontFamily: fuente.textoNegro, fontSize: 14.5, color: color.tinta },
  detalle: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  candado: { width: 18, height: 18, borderRadius: 9, backgroundColor: color.tinta, alignItems: "center", justifyContent: "center" },
  precio: { minWidth: 34, textAlign: "right", fontFamily: fuente.titulo, fontSize: 17, color: color.tinta, fontVariant: ["tabular-nums"] },
});
