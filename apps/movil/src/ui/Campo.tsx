/** Campo de vidrio. La contraseña trae su ojo. */
import { type ComponentRef, type Ref, useState } from "react";
import { Pressable, StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";

export type RefCampo = ComponentRef<typeof TextInput>;
type Props = TextInputProps & { clave?: boolean; error?: boolean; centrado?: boolean; ref?: Ref<RefCampo> };

export function Campo({ clave, error, centrado, style, ref, ...resto }: Props) {
  const [oculta, setOculta] = useState(true);
  const [foco, setFoco] = useState(false);
  return (
    <View style={[e.caja, foco && e.foco, error && e.error]}>
      <TextInput
        ref={ref}
        placeholderTextColor={color.tinta3}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={resto.placeholder}
        {...resto}
        secureTextEntry={clave ? oculta : undefined}
        onFocus={(ev) => { setFoco(true); resto.onFocus?.(ev); }}
        onBlur={(ev) => { setFoco(false); resto.onBlur?.(ev); }}
        style={[e.entrada, centrado && e.centrado, style]}
      />
      {clave && (
        <Pressable onPress={() => setOculta((v) => !v)} hitSlop={8} style={e.ojo} accessibilityRole="button" accessibilityLabel={oculta ? t.acceso.mostrar : t.acceso.ocultar}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" stroke={color.tinta2} strokeWidth={1.8} strokeLinejoin="round" />
            <Circle cx={12} cy={12} r={2.8} stroke={color.tinta2} strokeWidth={1.8} />
            {!oculta && <Path d="M4 4l16 16" stroke={color.tinta2} strokeWidth={1.8} strokeLinecap="round" />}
          </Svg>
        </Pressable>
      )}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { height: 46, borderRadius: radio.campo, backgroundColor: "rgba(255,255,255,0.86)", borderWidth: 1, borderColor: color.linea, flexDirection: "row", alignItems: "center", minWidth: 0 },
  foco: { borderColor: color.azul, borderWidth: 2 },
  error: { borderColor: color.rojo, borderWidth: 2 },
  // 16 px como mínimo: por debajo, iOS amplía la página al enfocar.
  entrada: { flex: 1, minWidth: 0, height: "100%", paddingHorizontal: 14, fontFamily: fuente.texto, fontSize: 16, color: color.tinta, outlineStyle: "none" } as object,
  centrado: { textAlign: "center", paddingHorizontal: 4 },
  ojo: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
