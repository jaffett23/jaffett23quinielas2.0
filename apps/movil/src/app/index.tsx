/**
 * Pantalla de arranque del esqueleto. NO es la pantalla de acceso: enseña el
 * logo animado sobre la app real y comprueba que hay conexión con la base.
 * La sustituye el flujo de acceso de la Etapa 4.
 */
import { calificar } from "@jaffett23/reglas";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/datos";
import { Logo23, TIEMPOS_LOGO } from "@/marca/Logo23";

type Liga = { clave: string; nombre: string; por_defecto: boolean };

export default function Arranque() {
  const quieto = useReducedMotion();
  const visible = useSharedValue(quieto ? 1 : 0);
  useEffect(() => {
    if (!quieto) visible.value = withDelay(TIEMPOS_LOGO.aparece, withTiming(1, { duration: 600 }));
  }, [quieto, visible]);
  const aparece = useAnimatedStyle(() => ({ opacity: visible.value, transform: [{ translateY: (1 - visible.value) * 18 }] }));

  const ligas = useQuery({
    queryKey: ["ligas"],
    queryFn: async (): Promise<Liga[]> => {
      const { data, error } = await supabase.from("ligas").select("clave, nombre, por_defecto").eq("activa", true).order("orden");
      if (error) throw error;
      return data as Liga[];
    },
  });

  return (
    <SafeAreaView style={e.pantalla}>
      <Logo23 />
      <Animated.View style={[e.panel, aparece]} testID="panel">
        <Text style={e.titulo}>Jaffett23 · v2</Text>
        <Text style={e.linea} testID="reglas">Reglas compartidas: {calificar(2, 1, 4, 1).total} pts</Text>
        {ligas.isPending && <Text style={e.linea}>Conectando…</Text>}
        {ligas.isError && <Text style={e.error}>Sin conexión con la base</Text>}
        {ligas.data?.map((l) => (
          <Text key={l.clave} style={e.liga}>{l.nombre}{l.por_defecto ? " ·" : ""}</Text>
        ))}
      </Animated.View>
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: "#FFFFFF" },
  panel: { position: "absolute", left: 0, right: 0, top: "38%", alignItems: "center", gap: 6 },
  titulo: { fontSize: 20, fontWeight: "600", color: "#0C0B12", marginBottom: 6 },
  linea: { fontSize: 14, color: "#5F5C6B" },
  error: { fontSize: 14, color: "#C0392B" },
  liga: { fontSize: 16, color: "#0C0B12" },
});
