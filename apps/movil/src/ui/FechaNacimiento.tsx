/** Día, mes y año en tres casillas: se escribe, no se navega. El foco salta solo. */
import { useRef } from "react";
import { StyleSheet, View } from "react-native";
import type { PartesFecha } from "@jaffett23/reglas";
import { t } from "@/textos";
import { Campo, type RefCampo } from "./Campo";

type Props = { valor: PartesFecha; alCambiar: (v: PartesFecha) => void; error?: boolean };

export function FechaNacimiento({ valor, alCambiar, error }: Props) {
  const mes = useRef<RefCampo>(null);
  const anio = useRef<RefCampo>(null);
  const solo = (texto: string, tope: number) => texto.replace(/\D/g, "").slice(0, tope);

  return (
    <View style={e.fila}>
      <View style={e.corta}>
        <Campo centrado error={error} placeholder={t.acceso.dia} keyboardType="number-pad" maxLength={2} value={valor.dia} testID="fecha-dia"
          onChangeText={(x) => { const dia = solo(x, 2); alCambiar({ ...valor, dia }); if (dia.length === 2) mes.current?.focus(); }} />
      </View>
      <View style={e.corta}>
        <Campo ref={mes} centrado error={error} placeholder={t.acceso.mes} keyboardType="number-pad" maxLength={2} value={valor.mes} testID="fecha-mes"
          onChangeText={(x) => { const m = solo(x, 2); alCambiar({ ...valor, mes: m }); if (m.length === 2) anio.current?.focus(); }} />
      </View>
      <View style={e.larga}>
        <Campo ref={anio} centrado error={error} placeholder={t.acceso.anio} keyboardType="number-pad" maxLength={4} value={valor.anio} testID="fecha-anio"
          onChangeText={(x) => alCambiar({ ...valor, anio: solo(x, 4) })} />
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  fila: { flexDirection: "row", gap: 6 },
  corta: { flex: 1, minWidth: 0 },
  larga: { flex: 1.4, minWidth: 0 },
});
