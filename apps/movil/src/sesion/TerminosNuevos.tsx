/**
 * Cuando hay un cambio MATERIAL de los términos (035), quien los aceptó antes ve esta pantalla
 * al entrar y no puede seguir sin aceptar. Es lo que verá toda cuenta que llegue de la v1.
 * Dice en pocas líneas qué cambió y deja leer los tres textos completos.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/datos";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";

export function TerminosNuevos() {
  const consultas = useQueryClient();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(false);
  const pendientes = useQuery({
    queryKey: ["terminos", "pendientes"], staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error: e } = await supabase.rpc("terminos_pendientes");
      if (e) throw e;
      return data === true;
    },
  });
  if (!pendientes.data) return null;

  const aceptar = async () => {
    setOcupado(true); setError(false);
    const { error: e } = await supabase.rpc("aceptar_terminos");
    setOcupado(false);
    if (e) return setError(true);
    consultas.setQueryData(["terminos", "pendientes"], false);
  };
  const leer = (c: "terminos" | "privacidad" | "reglas") => router.push(`/legal/${c}`);

  return (
    // Una capa encima de las pestañas y no un Modal: así, al abrir un texto (que vive fuera de
    // las pestañas) se ve, y al volver la capa sigue aquí hasta que se acepta.
    <View style={[StyleSheet.absoluteFill, e.pantalla, { paddingTop: margen.top + 24, paddingBottom: margen.bottom + 16 }]} testID="terminos-nuevos">
        <ScrollView contentContainerStyle={e.contenido} showsVerticalScrollIndicator={false}>
          <Text style={e.titulo}>{t.terminosNuevos.titulo}</Text>
          <Text style={e.texto}>{t.terminosNuevos.entrada}</Text>
          <View style={e.lista}>
            {t.terminosNuevos.cambios.map((c, i) => (
              <View key={i} style={e.item}><Text style={e.vineta}>•</Text><Text style={[e.texto, { flex: 1 }]}>{c}</Text></View>
            ))}
          </View>
          <View style={e.enlaces}>
            {(["terminos", "privacidad", "reglas"] as const).map((c) => (
              <Pressable key={c} onPress={() => leer(c)} style={e.chip} accessibilityRole="link" testID={`terminos-leer-${c}`}><Text style={e.chipTexto}>{t.legal[c]}</Text></Pressable>
            ))}
          </View>
        </ScrollView>
        {error ? <Text style={e.error}>{t.aviso.algoFallo}</Text> : null}
        <Boton texto={t.terminosNuevos.acepto} alPulsar={() => void aceptar()} ocupado={ocupado} testID="terminos-aceptar" />
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { backgroundColor: color.fondo, paddingHorizontal: 20, gap: 12, zIndex: 900, elevation: 900 },
  contenido: { gap: 14, paddingBottom: 12 },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.tinta, letterSpacing: -0.6 },
  texto: { fontFamily: fuente.texto, fontSize: 15, lineHeight: 22, color: color.tinta },
  lista: { gap: 8 },
  item: { flexDirection: "row", gap: 8 },
  vineta: { fontFamily: fuente.textoNegro, fontSize: 15, lineHeight: 22, color: color.magenta },
  enlaces: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 12, height: 32, borderRadius: radio.pildora, backgroundColor: color.velo, justifyContent: "center" },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  error: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.rojoTinta },
});
