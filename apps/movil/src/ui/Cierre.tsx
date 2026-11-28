/** La cuenta atrás: lima cuando falta menos de un día, gris cuando no urge. */
import { StyleSheet, Text, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { restante, useAhora } from "./reloj";

const UN_DIA = 86_400_000;

export function Cierre({ hasta, texto }: { hasta?: string | null; texto?: string }) {
  const ahora = useAhora();
  const ms = hasta ? new Date(hasta).getTime() - ahora : Infinity;
  const urge = ms < UN_DIA;
  return (
    <View style={[e.chip, urge ? e.urge : e.calma]}>
      <View style={[e.punto, { backgroundColor: urge ? color.limaTinta : color.tinta2 }]} />
      <Text style={[e.texto, { color: urge ? color.limaTinta : color.tinta2 }]}>{texto ?? restante(ms)}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radio.pildora, alignSelf: "flex-start" },
  urge: { backgroundColor: color.lima },
  calma: { backgroundColor: color.velo },
  punto: { width: 6, height: 6, borderRadius: 3 },
  texto: { fontFamily: fuente.textoFuerte, fontSize: 12, fontVariant: ["tabular-nums"] },
});
