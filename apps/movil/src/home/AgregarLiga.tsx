/** La tarjeta punteada y la hoja con las ligas que aún no juegas. */
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { useAgregarLiga, useCatalogoLigas } from "./datos";

export function AgregarLiga({ usuarioId, juego }: { usuarioId?: string; juego: number[] }) {
  const [abierta, setAbierta] = useState(false);
  const margen = useSafeAreaInsets();
  const catalogo = useCatalogoLigas();
  const agregar = useAgregarLiga(usuarioId);
  const faltan = (catalogo.data ?? []).filter((l) => !juego.includes(l.id));

  return (
    <>
      <Pressable style={e.punteada} onPress={() => setAbierta(true)} accessibilityRole="button" testID="agregar-liga">
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none"><Path d="M12 5v14M5 12h14" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
        <Text style={e.punteadaTexto}>{t.home.agregarLiga}</Text>
      </Pressable>
      <Modal visible={abierta} transparent animationType="fade" onRequestClose={() => setAbierta(false)}>
        <Pressable style={e.cortina} onPress={() => setAbierta(false)} />
        <View style={[e.hoja, { marginBottom: 12 + margen.bottom }]}>
          <Text style={e.titulo}>{t.home.agregarLiga}</Text>
          {faltan.length === 0 && !catalogo.isPending && <Text style={e.nada}>{t.home.yaJuegas}</Text>}
          {faltan.map((l) => (
            <View key={l.id} style={e.opcion}>
              <View>
                <Text style={e.nombre}>{l.nombre}</Text>
                <Text style={e.deporte}>{l.deporte === "americano" ? t.home.americano : t.home.futbol}</Text>
              </View>
              <Pressable style={e.boton} onPress={() => agregar.mutate(l.id, { onSuccess: () => setAbierta(false) })} accessibilityRole="button" testID={`agregar-${l.id}`}>
                <Text style={e.botonTexto}>{t.home.agregar}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </Modal>
    </>
  );
}

const e = StyleSheet.create({
  punteada: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderRadius: radio.tarjeta, borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(20,10,40,0.22)" },
  punteadaTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  cortina: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(12,11,18,0.3)" },
  hoja: { position: "absolute", left: 12, right: 12, bottom: 0, maxWidth: 520, alignSelf: "center", padding: 18, borderRadius: 28, backgroundColor: "#fff", gap: 4, shadowColor: "#1E0A32", shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 12 },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, marginBottom: 8 },
  nada: { fontFamily: fuente.texto, fontSize: 14, color: color.tinta2, paddingVertical: 8 },
  opcion: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.linea },
  nombre: { fontFamily: fuente.textoFuerte, fontSize: 15, color: color.tinta },
  deporte: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  boton: { paddingHorizontal: 14, height: 34, borderRadius: radio.boton, backgroundColor: color.magenta, justifyContent: "center" },
  botonTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: "#fff" },
});
