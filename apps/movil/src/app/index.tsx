/**
 * Home, todavía sin diseñar: solo confirma quién entró y deja salir.
 * La pantalla real es la siguiente de la Etapa 4.
 */
import { Redirect } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Luces } from "@/ui/Luces";

export default function Home() {
  const { estado, perfil, salir } = useSesion();
  if (estado === "cargando") return <View style={e.pantalla} />;
  if (estado === "sin_sesion") return <Redirect href="/acceso" />;
  if (estado === "sin_perfil") return <Redirect href="/completar" />;

  return (
    <SafeAreaView style={e.pantalla}>
      <Luces />
      <View style={e.centro}>
        <Text style={e.usuario} testID="usuario-actual">{perfil?.usuario}</Text>
        <Text style={e.pais}>{perfil?.pais_codigo}</Text>
        <View style={e.boton}><Boton papel="claro" texto={t.acceso.salir} alPulsar={() => void salir()} testID="salir" /></View>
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
});
