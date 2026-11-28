/** Una pestaña que aún no se construye: solo su nombre, sobre la luz de la app. */
import { StyleSheet, Text, View } from "react-native";
import { color, fuente } from "@/tema";
import { Luces } from "./Luces";

export function PantallaPendiente({ titulo }: { titulo: string }) {
  return (
    <View style={e.pantalla}>
      <Luces />
      <Text style={e.titulo} accessibilityRole="header">{titulo}</Text>
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo, alignItems: "center", justifyContent: "center" },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.tinta },
});
