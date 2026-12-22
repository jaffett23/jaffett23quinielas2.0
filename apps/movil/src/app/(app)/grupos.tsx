/**
 * JAFFETT23 · Grupos · lista con las puertas arriba
 * ---------------------------------------------------------------------------
 * Arriba, las tres puertas: crear, entrar con código y explorar. Debajo, tus
 * grupos en filas (los favoritos primero). Sin grupos, los públicos de tus
 * ligas para entrar con un toque.
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Invitaciones } from "@/amigos/EnGrupos";
import { useFavorito, useMisGrupos } from "@/grupos/datos";
import { CrearGrupo, EntrarConCodigo, Explorar, ListaPublicos } from "@/grupos/Hojas";
import { FilaGrupo, Puertas } from "@/grupos/Piezas";
import { AvisosExpulsion } from "@/grupos/Sacar";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Luces } from "@/ui/Luces";
import { useJalar } from "@/ui/recarga";

export default function Grupos() {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const grupos = useMisGrupos();
  const favorito = useFavorito();
  const [hoja, setHoja] = useState<"crear" | "codigo" | "explorar" | null>(null);
  // El enlace de un grupo (app/g/[codigo].tsx) llega aquí con su código: la hoja sale ya llena.
  const { codigo: delEnlace, hoja: pedida } = useLocalSearchParams<{ codigo?: string; hoja?: string }>();
  const [codigoInicial, setCodigoInicial] = useState<string | null>(null);
  useEffect(() => {
    if (!delEnlace) return;
    setCodigoInicial(delEnlace); setHoja("codigo");
    router.setParams({ codigo: undefined });
  }, [delEnlace, router]);
  // El paso «¿Quién más le entra?» de quien llega (ritmo/Pasos.tsx) abre una de las dos puertas.
  useEffect(() => {
    if (pedida !== "crear" && pedida !== "codigo") return;
    setHoja(pedida);
    router.setParams({ hoja: undefined });
  }, [pedida, router]);
  const lista = grupos.data ?? [];
  const vacio = !grupos.isPending && lista.length === 0;
  const abrir = (id: string) => router.navigate(`/grupo/${id}`);

  const jalar = useJalar(() => grupos.refetch());
  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 16, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={e.columna}>
          <Text style={e.titulo}>{t.nav.grupos}</Text>
          <AvisosExpulsion />
          <Invitaciones alEntrar={(g) => router.navigate(`/grupo/${g}`)} />
          <Puertas alCrear={() => setHoja("crear")} alCodigo={() => setHoja("codigo")} alExplorar={() => setHoja("explorar")} llena={vacio} />
          {grupos.isPending ? <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />
            : vacio ? (
              <View style={e.grupo} testID="grupos-vacio">
                <View style={e.rotulo}><Text style={e.rotuloTexto}>{t.grupos.publicosDeTusLigas}</Text><Text style={e.tenue}>{t.grupos.entraConUnToque}</Text></View>
                <ListaPublicos activa alAbrirGrupo={abrir} />
              </View>
            ) : lista.map((g) => <FilaGrupo key={g.id} g={g} alAbrir={() => abrir(g.id)} alFavorito={() => favorito.mutate({ grupo: g.id, favorito: !g.favorito })} />)}
        </View>
      </ScrollView>
      <CrearGrupo visible={hoja === "crear"} alCerrar={() => setHoja(null)} alAbrirGrupo={abrir} />
      <EntrarConCodigo visible={hoja === "codigo"} codigoInicial={codigoInicial} alCerrar={() => { setHoja(null); setCodigoInicial(null); }} alAbrirGrupo={abrir} />
      <Explorar visible={hoja === "explorar"} alCerrar={() => setHoja(null)} alAbrirGrupo={abrir} />
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 10 },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.tinta, letterSpacing: -0.6, paddingHorizontal: 4 },
  grupo: { gap: 8, marginTop: 4 },
  rotulo: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 6 },
  rotuloTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
});
