/**
 * Yo, todavía sin diseñar: quién entró y la salida.
 */
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Medidor } from "@/admin/Medidor";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Luces } from "@/ui/Luces";

export default function Yo() {
  const { perfil, salir } = useSesion();
  return (
    <SafeAreaView style={e.pantalla}>
      <Luces />
      <View style={e.centro}>
        <Text style={e.usuario} testID="usuario-actual">{perfil?.usuario}</Text>
        <Text style={e.pais}>{perfil?.pais_codigo}</Text>
        <View style={e.boton}><Boton papel="claro" texto={t.acceso.salir} alPulsar={() => void salir()} testID="salir" /></View>
        {/* Solo aparece para quien administra: la base no le contesta a nadie más. */}
        <View style={e.medidor}><Medidor /></View>
      </View>
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  centro: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6 },
  usuario: { fontFamily: fuente.titulo, fontSize: 32, color: color.tinta },
  pais: { fontFamily: fuente.texto, fontSize: 15, color: color.tinta2 },
  boton: { marginTop: 18, minWidth: 180 },
  medidor: { marginTop: 28, width: "100%", maxWidth: 420, paddingHorizontal: 16 },
});
