/**
 * El menú de jornadas, el mismo en quinielas, Último en pie, Pronos, grupos y Fantasy (formato del
 * artefacto 88 · A, llevado a todos por Braulio el 22 de diciembre de 2026): las pasadas con lo que
 * hiciste en lima, la que se juega hoy con su punto magenta y la elegida en tinta. En Último en pie
 * no hay puntos: la marca es ✓ si conservaste la vida y −1 si la perdiste.
 */
import { useEffect, useRef } from "react";
import * as Haptics from "expo-haptics";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import type { JornadaCorta } from "./datos";

/** `dicho` es lo que lee el lector de pantalla. */
export type Marca = { texto: string; dicho: string; mal?: boolean };
type Props = {
  jornadas: Pick<JornadaCorta, "id" | "nombre">[]; valor: number | null; alCambiar: (id: number) => void;
  /** La que se juega hoy: lleva el punto y nunca marca. */
  activa: number | null;
  marcas?: Map<number, Marca>;
  testID?: string;
};

const ORILLA = 14, HUECO = 6;

/** «Jornada 14» → «J14», «Semana 12» → «S12»; una fase final va con su nombre. */
export const corto = (nombre: string) => { const n = nombre.match(/^(\S)\S*\s+(\d+)$/); return n ? `${n[1]}${n[2]}` : nombre; };

export function BarraJornadas({ jornadas, valor, alCambiar, activa, marcas, testID = "jornadas" }: Props) {
  const tira = useRef<ScrollViewInstance>(null);
  const ancho = useRef(0);
  const anchos = useRef(new Map<number, number>());
  const centrada = useRef(false), rodada = useRef(false);
  // Los chips miden distinto según su marca, así que el sitio sale de sumar lo medido: en la web un
  // chip que solo se mueve no avisa. Al llegar las marcas se vuelve a centrar, salvo que ya la rodaras.
  const centrar = (animated: boolean) => {
    if (!ancho.current) return;
    let x = ORILLA;
    for (const j of jornadas) {
      const w = anchos.current.get(j.id);
      if (w == null) return;
      if (j.id === valor) {
        tira.current?.scrollTo({ x: Math.max(0, x - (ancho.current - w) / 2), animated });
        centrada.current = true;
        return;
      }
      x += w + HUECO;
    }
  };
  useEffect(() => { centrar(centrada.current); }, [valor]); // eslint-disable-line react-hooks/exhaustive-deps
  const elegir = (id: number) => {
    if (id === valor) return;
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    alCambiar(id);
  };
  return (
    <ScrollView ref={tira} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.tira} style={e.marco} testID={testID}
      accessibilityRole="tablist" accessibilityLabel={t.fantasy.jornadas.titulo}
      onScrollBeginDrag={() => { rodada.current = true; }}
      onLayout={(ev) => { ancho.current = ev.nativeEvent.layout.width; centrar(false); }}>
      {jornadas.map((j) => {
        const si = j.id === valor, hoy = j.id === activa;
        const marca = hoy ? undefined : marcas?.get(j.id);
        return (
          <Pressable key={j.id} onPress={() => elegir(j.id)} style={[e.chip, si && e.chipSi]} hitSlop={{ top: 5, bottom: 5 }}
            onLayout={(ev) => { anchos.current.set(j.id, ev.nativeEvent.layout.width); if (!rodada.current) centrar(false); }}
            accessibilityRole="tab" accessibilityState={{ selected: si }} accessibilityLabel={`${j.nombre}${hoy ? `, ${t.fantasy.jornadas.hoy}` : marca ? `, ${marca.dicho}` : ""}`}
            testID={`${testID}-${j.id}`}>
            {hoy ? <View style={e.ahora} /> : null}
            <Text style={[e.texto, si && e.textoSi]} numberOfLines={1}>{corto(j.nombre)}</Text>
            {marca ? <View style={[e.marca, marca.mal && e.marcaMal]}><Text style={[e.marcaTexto, marca.mal && e.marcaTextoMal]}>{marca.texto}</Text></View> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const e = StyleSheet.create({
  marco: { marginHorizontal: -ORILLA, flexGrow: 0 },
  tira: { gap: HUECO, paddingHorizontal: ORILLA, paddingVertical: 2, alignItems: "center" },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: radio.pildora, backgroundColor: color.velo, flexDirection: "row", alignItems: "center", gap: 6 },
  chipSi: { backgroundColor: color.tinta },
  texto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  textoSi: { color: "#fff" },
  marca: { paddingHorizontal: 6, borderRadius: radio.pildora, backgroundColor: color.lima, minWidth: 22, alignItems: "center" },
  marcaMal: { backgroundColor: "#FDE7E8" },
  marcaTexto: { fontFamily: fuente.textoNegro, fontSize: 11, lineHeight: 17, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  marcaTextoMal: { color: color.rojoTinta },
  ahora: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.magenta },
});
