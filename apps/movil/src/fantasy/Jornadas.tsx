/**
 * Tus jornadas pasadas sobre la cancha (artefacto 88 · A «La cancha recuerda», elegido por Braulio el
 * 22 de diciembre de 2026). Arriba de la cancha, una fila de jornadas: las cerradas con sus puntos en
 * lima y al final la de hoy, con su punto magenta. Al elegir una pasada, la cancha enseña el once que
 * contó; debajo de la fila, los cuatro retos de esa jornada (logrados en lima, perdidos tachados) y lo
 * que subió el presupuesto. Una jornada ajustada a mano no sale (D7: la base la esconde, 086).
 */
import { useEffect, useRef } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import * as Haptics from "expo-haptics";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import type { JornadaPasada } from "./datos";

const J = t.fantasy.jornadas;

type PropsChips = {
  pasadas: JornadaPasada[];
  /** La jornada de hoy (abierta o en juego): siempre al final. */
  hoy: { numero: number } | null;
  /** null: la de hoy. */
  elegida: number | null;
  alElegir: (id: number | null) => void;
};

export function ChipsJornadas({ pasadas, hoy, elegida, alElegir }: PropsChips) {
  const rollo = useRef<ScrollViewInstance>(null);
  // Abre pegada a la derecha: la de hoy y las más recientes quedan a la vista.
  useEffect(() => { rollo.current?.scrollToEnd({ animated: false }); }, [pasadas.length]);
  const elegir = (id: number | null) => {
    if (id === elegida) return;
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    alElegir(id);
  };
  return (
    <ScrollView ref={rollo} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.fila}
      accessibilityRole="tablist" accessibilityLabel={J.titulo} testID="fantasy-jornadas">
      {pasadas.map((p) => {
        const si = elegida === p.id;
        return (
          <Pressable key={p.id} onPress={() => elegir(p.id)} style={[e.chip, si && e.chipSi]}
            accessibilityRole="tab" accessibilityState={{ selected: si }}
            accessibilityLabel={`${p.nombre}, ${p.puntos} ${t.fantasy.pts}`} testID={`fantasy-jornada-${p.numero}`}>
            <Text style={[e.chipTexto, si && e.chipTextoSi]}>{t.fantasy.cuadro.jornada.replace("{n}", String(p.numero))}</Text>
            <View style={e.pts}><Text style={e.ptsTexto}>{p.puntos}</Text></View>
          </Pressable>
        );
      })}
      {hoy ? (
        <Pressable onPress={() => elegir(null)} style={[e.chip, elegida == null && e.chipSi]}
          accessibilityRole="tab" accessibilityState={{ selected: elegida == null }}
          accessibilityLabel={`${t.fantasy.cuadro.jornada.replace("{n}", String(hoy.numero))}, ${J.hoy}`} testID="fantasy-jornada-hoy">
          <View style={e.ahora} />
          <Text style={[e.chipTexto, elegida == null && e.chipTextoSi]}>{t.fantasy.cuadro.jornada.replace("{n}", String(hoy.numero))}</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

type Clave = "seis_titulares" | "mas_de_25" | "muro_o_goleada" | "juego_limpio";
const RETOS: [Clave, "seis" | "mas25" | "muro" | "limpio"][] = [
  ["seis_titulares", "seis"], ["mas_de_25", "mas25"], ["muro_o_goleada", "muro"], ["juego_limpio", "limpio"],
];

/** Los cuatro retos como se pagaron y lo que subió el presupuesto (D6). */
export function LogrosJornada({ j }: { j: JornadaPasada }) {
  const umbral = j.retos.umbral ?? 25;
  return (
    <View style={e.logros} testID="fantasy-jornada-retos">
      {RETOS.map(([clave, nombre]) => {
        const si = (j.retos[clave] ?? 0) > 0;
        const texto = t.fantasy.retos.nombre[nombre].replace("{n}", String(umbral));
        return (
          <View key={clave} style={[e.logro, !si && e.logroNo]} accessible
            accessibilityLabel={`${texto}, ${t.fantasy.retos.estado[si ? "logrado" : "perdido"]}`}>
            <Text style={[e.logroTexto, !si && e.logroTextoNo]}>{texto}</Text>
          </View>
        );
      })}
      {j.sube > 0 ? (
        <View style={[e.logro, e.sube]} accessible accessibilityLabel={`${t.fantasy.retos.sumado}: +${j.sube}`}>
          <Text style={[e.logroTexto, e.subeTexto]}>+{j.sube}</Text>
        </View>
      ) : null}
    </View>
  );
}

const e = StyleSheet.create({
  fila: { gap: 6, paddingVertical: 2, paddingHorizontal: 2 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: radio.pildora, backgroundColor: color.velo, flexDirection: "row", alignItems: "center", gap: 6 },
  chipSi: { backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta2 },
  chipTextoSi: { color: "#fff" },
  pts: { paddingHorizontal: 6, borderRadius: radio.pildora, backgroundColor: color.lima, minWidth: 22, alignItems: "center" },
  ptsTexto: { fontFamily: fuente.textoNegro, fontSize: 11, lineHeight: 17, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  ahora: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.magenta },
  logros: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  logro: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radio.pildora, backgroundColor: color.limaVelo },
  logroNo: { backgroundColor: color.velo },
  logroTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.limaTinta },
  logroTextoNo: { color: color.tinta3, textDecorationLine: "line-through" },
  sube: { backgroundColor: color.tinta },
  subeTexto: { color: color.lima, fontVariant: ["tabular-nums"] },
});
