/**
 * La casilla de un marcador. Abierta, es un campo numérico: punteada mientras
 * está vacía. Cerrada, enseña lo que pusiste. «real» es el marcador del partido:
 * negra al terminar, con borde magenta mientras se juega.
 */
import type { Ref } from "react";
import type { RefCampo } from "@/ui/Campo";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { color, fuente, radio } from "@/tema";

type Tamano = "chica" | "grande";
const MEDIDA = { chica: { w: 34, h: 30, f: 16 }, grande: { w: 50, h: 46, f: 24 } } as const;

type CampoProps = { ref?: Ref<RefCampo>; valor: string; alCambiar: (v: string) => void; digitos: number; etiqueta: string; tamano?: Tamano; alTerminar?: () => void; testID?: string };

export function CasillaCampo({ ref, valor, alCambiar, digitos, etiqueta, tamano = "chica", alTerminar, testID }: CampoProps) {
  const m = MEDIDA[tamano];
  return (
    <TextInput
      ref={ref}
      testID={testID}
      value={valor}
      onChangeText={(v) => alCambiar(v.replace(/\D/g, "").slice(0, digitos))}
      onSubmitEditing={alTerminar}
      keyboardType="number-pad"
      inputMode="numeric"
      maxLength={digitos}
      selectTextOnFocus
      accessibilityLabel={etiqueta}
      style={[e.base, { width: digitos > 2 ? m.w + 8 : m.w, height: m.h, fontSize: m.f }, valor === "" ? e.vacia : e.llena]}
    />
  );
}

type FijaProps = { valor: number | null; tipo: "mia" | "real" | "vivo"; tamano?: Tamano };

export function CasillaFija({ valor, tipo, tamano = "chica" }: FijaProps) {
  const m = MEDIDA[tamano];
  return (
    <View style={[e.base, e.centro, { minWidth: m.w, height: m.h }, tipo === "mia" && e.mia, tipo === "real" && e.real, tipo === "vivo" && e.vivo]}>
      <Text style={[e.cifra, { fontSize: m.f }, tipo === "real" && e.cifraReal, tipo === "vivo" && e.cifraVivo]}>{valor ?? "–"}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  base: { borderRadius: radio.casilla, fontFamily: fuente.titulo, color: color.tinta, textAlign: "center", padding: 0, fontVariant: ["tabular-nums"] },
  centro: { alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  vacia: { borderWidth: 1.5, borderStyle: "dashed", borderColor: "#BDB8C6", backgroundColor: "transparent" },
  llena: { borderWidth: 1, borderColor: color.linea, backgroundColor: "rgba(255,255,255,0.92)" },
  mia: { backgroundColor: color.velo },
  real: { backgroundColor: color.tinta },
  vivo: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: color.magenta },
  cifra: { fontFamily: fuente.titulo, color: color.tinta, fontVariant: ["tabular-nums"] },
  cifraReal: { color: "#fff" },
  cifraVivo: { color: color.magentaTinta },
});
