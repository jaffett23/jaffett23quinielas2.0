/** El recuadro de la liga: anillo de avance, cierre del siguiente que te falta, puntos y la X que vuelve a Home. */
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Aro } from "@/ui/Aro";
import { Cierre } from "@/ui/Cierre";
import { Vidrio } from "@/ui/Vidrio";

type Props = { nombre: string; llenos: number; total: number; cierraEn: string | null; puntos: number; puesto: number | null; alCerrar: () => void };

export function CabeceraLiga({ nombre, llenos, total, cierraEn, puntos, puesto, alCerrar }: Props) {
  return (
    <Vidrio style={e.caja}>
      <Aro hechos={llenos} total={total} tamano={62} />
      <View style={e.medio}>
        <Text style={e.nombre} numberOfLines={1}>{nombre}</Text>
        <View style={e.pie}>
          {cierraEn ? <Cierre hasta={cierraEn} /> : null}
          <Text style={e.detalle}><Text style={e.cifra}>{puntos}</Text> {t.home.pts}{puesto ? ` · ${puesto}.º` : ""}</Text>
        </View>
      </View>
      <Pressable onPress={alCerrar} hitSlop={12} style={e.equis} accessibilityRole="button" accessibilityLabel={t.liga.volver} testID="liga-cerrar">
        <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
      </Pressable>
    </Vidrio>
  );
}

const e = StyleSheet.create({
  caja: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingLeft: 12, paddingRight: 38, borderRadius: radio.tarjeta },
  medio: { flex: 1, minWidth: 0 },
  nombre: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, letterSpacing: -0.4 },
  pie: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 6, marginTop: 7 },
  detalle: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  cifra: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta },
  equis: { position: "absolute", top: 9, right: 9, width: 26, height: 26, borderRadius: 13, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
});
