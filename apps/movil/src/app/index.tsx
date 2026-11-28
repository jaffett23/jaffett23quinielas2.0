/**
 * Pantalla de arranque del esqueleto. NO es diseño: comprueba que la app
 * habla con la base nueva y que el paquete de reglas se comparte. La
 * sustituye el flujo de acceso de la Etapa 4.
 */
import { calificar } from "@jaffett23/reglas";
import { useQuery } from "@tanstack/react-query";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/datos";

type Liga = { clave: string; nombre: string; por_defecto: boolean };

export default function Arranque() {
  const ligas = useQuery({
    queryKey: ["ligas"],
    queryFn: async (): Promise<Liga[]> => {
      const { data, error } = await supabase
        .from("ligas")
        .select("clave, nombre, por_defecto")
        .eq("activa", true)
        .order("orden");
      if (error) throw error;
      return data as Liga[];
    },
  });
  const ejemplo = calificar(2, 1, 4, 1).total;

  return (
    <SafeAreaView style={e.pantalla}>
      <Text style={e.marca}>23</Text>
      <Text style={e.titulo}>Jaffett23 · v2</Text>
      <Text style={e.linea} testID="reglas">Reglas compartidas: {ejemplo} pts</Text>
      <View style={e.lista} testID="ligas">
        {ligas.isPending && <Text style={e.linea}>Conectando…</Text>}
        {ligas.isError && <Text style={e.error}>Sin conexión con la base</Text>}
        {ligas.data?.map((l) => (
          <Text key={l.clave} style={e.liga}>
            {l.nombre}{l.por_defecto ? " ·" : ""}
          </Text>
        ))}
      </View>
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", gap: 8 },
  marca: { fontSize: 72, fontWeight: "900", color: "#E6007E" },
  titulo: { fontSize: 20, fontWeight: "600", color: "#111111" },
  linea: { fontSize: 14, color: "#555555" },
  error: { fontSize: 14, color: "#C0392B" },
  lista: { marginTop: 16, alignItems: "center", gap: 4 },
  liga: { fontSize: 16, color: "#111111" },
});
