/** Los partidos que cierran en menos de 30 minutos y aún no llenas. Sin ninguno, no aparece. */
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { color, fuente } from "@/tema";
import { Cierre } from "@/ui/Cierre";
import { Prenda } from "@/ui/Prenda";
import { Vidrio } from "@/ui/Vidrio";
import type { Urgente } from "./datos";

export function TiraUrgente({ partidos }: { partidos: Urgente[] }) {
  if (partidos.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.tira} style={e.marco} testID="urgentes">
      {partidos.map((p) => (
        <Vidrio key={p.partido_id} style={e.tarjeta}>
          <View style={e.equipos}>
            <Prenda deporte={p.deporte} c1={p.local_color1} c2={p.local_color2} patron={p.local_patron} tamano={18} />
            <Text style={e.texto}>{p.local} · {p.visitante}</Text>
          </View>
          <Cierre hasta={p.inicia_en} />
        </Vidrio>
      ))}
    </ScrollView>
  );
}

const e = StyleSheet.create({
  marco: { marginHorizontal: -14, flexGrow: 0 },
  tira: { gap: 8, paddingHorizontal: 14 },
  tarjeta: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 18, gap: 4 },
  equipos: { flexDirection: "row", alignItems: "center", gap: 6 },
  texto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
});
