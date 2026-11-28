/**
 * El país se elige escribiendo: una hoja flotante con buscador, sin acentos.
 * La hoja va ARRIBA y con alto fijo: abajo la tapaba el teclado del teléfono, y
 * con alto variable se encogía al filtrar, que se leía como si la lista se fuera.
 */
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { supabase } from "@/datos";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Campo } from "./Campo";

export type Pais = { codigo: string; nombre: string };
type Props = { valor: Pais | null; alCambiar: (p: Pais) => void; error?: boolean };

const llano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function SelectorPais({ valor, alCambiar, error }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState("");
  const margen = useSafeAreaInsets();
  const pantalla = useWindowDimensions();
  const altoHoja = Math.min(440, pantalla.height * 0.5);
  const anchoHoja = Math.min(pantalla.width - 24, 520);
  const paises = useQuery({
    queryKey: ["paises"],
    staleTime: Infinity,
    queryFn: async (): Promise<Pais[]> => {
      const { data, error: fallo } = await supabase.from("paises").select("codigo, nombre").eq("activo", true).order("nombre");
      if (fallo) throw fallo;
      return data as Pais[];
    },
  });
  const lista = useMemo(() => {
    const q = llano(busca.trim());
    return (paises.data ?? []).filter((p) => !q || llano(p.nombre).includes(q) || p.codigo.toLowerCase() === q);
  }, [paises.data, busca]);

  return (
    <>
      <Pressable style={[e.caja, error && e.error]} onPress={() => setAbierto(true)} accessibilityRole="button" accessibilityLabel={t.acceso.pais} testID="pais">
        <Text style={[e.texto, !valor && e.vacio]}>{valor?.nombre ?? t.acceso.pais}</Text>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none"><Path d="M6 9l6 6 6-6" stroke={color.tinta2} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>
      </Pressable>
      <Modal visible={abierto} transparent animationType="fade" onRequestClose={() => setAbierto(false)}>
        <Pressable style={e.cortina} onPress={() => setAbierto(false)} accessibilityLabel={t.acceso.pais} />
        <View style={[e.hoja, { top: margen.top + 12, height: altoHoja, width: anchoHoja, left: (pantalla.width - anchoHoja) / 2 }]}>
          <Campo placeholder={t.acceso.buscarPais} value={busca} onChangeText={setBusca} autoFocus testID="pais-busca" />
          <FlatList
            data={lista}
            keyExtractor={(p) => p.codigo}
            keyboardShouldPersistTaps="handled"
            style={e.lista}
            ListEmptyComponent={paises.isPending ? undefined : <Text style={e.vacioLista}>—</Text>}
            renderItem={({ item }) => (
              <Pressable style={e.opcion} testID={`pais-${item.codigo}`} onPress={() => { alCambiar(item); setAbierto(false); setBusca(""); }}>
                <Text style={[e.texto, item.codigo === valor?.codigo && e.elegido]}>{item.nombre}</Text>
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </>
  );
}

const e = StyleSheet.create({
  caja: { height: 46, borderRadius: radio.campo, backgroundColor: "rgba(255,255,255,0.86)", borderWidth: 1, borderColor: color.linea, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 14, paddingRight: 12 },
  error: { borderColor: color.rojo, borderWidth: 2 },
  texto: { fontFamily: fuente.texto, fontSize: 16, color: color.tinta },
  vacio: { color: color.tinta3 },
  elegido: { fontFamily: fuente.textoNegro, color: color.magentaTinta },
  cortina: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(12,11,18,0.3)" },
  hoja: { position: "absolute", padding: 14, borderRadius: 28, backgroundColor: "#fff", gap: 8, shadowColor: "#1E0A32", shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 12 },
  lista: { flex: 1 },
  vacioLista: { fontFamily: fuente.texto, fontSize: 16, color: "#8E8B99", textAlign: "center", paddingVertical: 16 },
  opcion: { paddingVertical: 12, paddingHorizontal: 6 },
});
