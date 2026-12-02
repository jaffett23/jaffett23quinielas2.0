/** La barra de jornadas: todas en una tira, la elegida en lima (pedido el 2 de diciembre) y con su nombre completo. */
import { type ComponentRef, useEffect, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { color, fuente, radio } from "@/tema";
import type { JornadaCorta } from "./datos";

const ANCHO = 46, HUECO = 4;
/** «Jornada 14» → «J14», «Semana 12» → «S12»; una fase final se queda con sus tres primeras letras. */
const corto = (j: JornadaCorta) => { const n = j.nombre.match(/^(\S)\S*\s+(\d+)$/); return n ? `${n[1]}${n[2]}` : j.nombre.slice(0, 3); };

export function BarraJornadas({ jornadas, valor, alCambiar }: { jornadas: JornadaCorta[]; valor: number | null; alCambiar: (id: number) => void }) {
  const tira = useRef<ComponentRef<typeof ScrollView>>(null);
  const indice = jornadas.findIndex((j) => j.id === valor);
  useEffect(() => {
    if (indice >= 0) tira.current?.scrollTo({ x: Math.max(0, (indice - 2) * (ANCHO + HUECO)), animated: true });
  }, [indice]);
  return (
    <ScrollView ref={tira} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.tira} style={e.marco} testID="jornadas">
      {jornadas.map((j) => {
        const activa = j.id === valor;
        return (
          <Pressable key={j.id} onPress={() => alCambiar(j.id)} style={[e.chip, activa && e.activa]} accessibilityRole="tab" accessibilityState={{ selected: activa }} accessibilityLabel={j.nombre}>
            <Text style={[e.texto, activa && e.textoActivo]} numberOfLines={1}>{activa ? j.nombre : corto(j)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const e = StyleSheet.create({
  marco: { marginHorizontal: -14, flexGrow: 0 },
  tira: { gap: HUECO, paddingHorizontal: 14, alignItems: "center" },
  chip: { minWidth: ANCHO, height: 30, paddingHorizontal: 6, borderRadius: radio.pildora, alignItems: "center", justifyContent: "center" },
  activa: { backgroundColor: color.lima, paddingHorizontal: 13 },
  texto: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta3, fontVariant: ["tabular-nums"] },
  textoActivo: { color: color.limaTinta, fontFamily: fuente.textoNegro },
});
