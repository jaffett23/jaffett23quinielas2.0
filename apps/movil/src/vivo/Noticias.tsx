/**
 * En vivo · las noticias de mis ligas. La primera va grande y el resto en filas
 * con miniatura. La imagen es la que manda la fuente, pintada desde SU servidor
 * (aquí no se guarda copia), con el crédito a la vista. Si la imagen no carga o
 * la nota no trae, queda el titular solo. Tocar abre la nota en la fuente.
 */
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import { hace, type Noticia, useNoticias } from "./datos";

const abrir = (url: string) => { void WebBrowser.openBrowserAsync(url).catch(() => {}); };

function Foto({ n, estilo }: { n: Noticia; estilo: object }) {
  const [fallo, setFallo] = useState(false);
  if (!n.imagen_url || fallo) return null;
  return <Image source={{ uri: n.imagen_url }} style={estilo} resizeMode="cover" onError={() => setFallo(true)} accessibilityIgnoresInvertColors accessible={false} />;
}

export function Noticias() {
  const [liga, setLiga] = useState<string | null>(null);
  // Se piden todas una vez; el filtro es de pantalla y sus fichas salen de las ligas que traen notas.
  const noticias = useNoticias(null, true);
  const ahora = useAhora();
  const edad = (iso: string) => `${t.vivo.hace} ${hace(iso, ahora, { min: t.vivo.haceMin, h: t.vivo.haceH, d: t.vivo.haceD, ahora: t.vivo.ahora })}`.trim();
  const todas = noticias.data ?? [];
  const ligas = [...new Map(todas.map((n) => [n.liga_clave, { clave: n.liga_clave, nombre: n.liga }])).values()];
  const lista = liga ? todas.filter((n) => n.liga_clave === liga) : todas;
  const [primera, ...resto] = lista;
  const pie = (n: Noticia) => `${n.fuente} · ${edad(n.publicada_en)}`;
  const credito = (n: Noticia) => `${t.vivo.foto} ${n.credito ?? n.fuente}`;
  return (
    <View style={e.caja} testID="vivo-noticias">
      {ligas.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.filtros} accessibilityRole="tablist">
          {[{ clave: null as string | null, nombre: t.vivo.todas }, ...ligas].map((l) => {
            const si = liga === l.clave;
            return (
              <Pressable key={l.clave ?? "todas"} onPress={() => setLiga(l.clave)} style={[e.filtro, si && e.filtroSi]} accessibilityRole="tab" accessibilityState={{ selected: si }} testID={`noticias-${l.clave ?? "todas"}`}>
                <Text style={[e.filtroTexto, si && e.filtroTextoSi]}>{l.nombre}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      {noticias.isPending ? <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />
        : noticias.isError ? <Text style={e.vacio}>{t.aviso.sinConexion}</Text>
        : !primera ? <Text style={e.vacio}>{t.vivo.sinNoticias}</Text>
        : (
          <>
            <Vidrio style={e.grande}>
              <Pressable onPress={() => abrir(primera.url)} accessibilityRole="link" accessibilityLabel={`${primera.titular}. ${t.vivo.abrir} ${primera.fuente}`} testID="noticia-grande">
                {primera.imagen_url ? (
                  <View>
                    <Foto n={primera} estilo={e.fotoGrande} />
                    <View style={e.credito}><Text style={e.creditoTexto} numberOfLines={1}>{credito(primera)}</Text></View>
                  </View>
                ) : null}
                <View style={e.grandeTexto}>
                  <Text style={e.liga}>{primera.liga}</Text>
                  <Text style={e.titularGrande}>{primera.titular}</Text>
                  <Text style={e.tenue}>{pie(primera)}</Text>
                </View>
              </Pressable>
            </Vidrio>
            <Vidrio style={e.lista}>
              {resto.map((n, i) => (
                <Pressable key={n.id} onPress={() => abrir(n.url)} style={[e.fila, i > 0 && e.linea]} accessibilityRole="link" accessibilityLabel={`${n.titular}. ${t.vivo.abrir} ${n.fuente}`} testID={`noticia-${n.id}`}>
                  <View style={e.filaTexto}>
                    <Text style={e.liga}>{n.liga}</Text>
                    <Text style={e.titular} numberOfLines={3}>{n.titular}</Text>
                    <Text style={e.tenue} numberOfLines={1}>{pie(n)}{n.imagen_url ? ` · ${credito(n)}` : ""}</Text>
                  </View>
                  <Foto n={n} estilo={e.miniatura} />
                </Pressable>
              ))}
            </Vidrio>
          </>
        )}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { gap: 10 },
  filtros: { gap: 6, paddingHorizontal: 2 },
  filtro: { paddingHorizontal: 13, minHeight: 36, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.velo },
  filtroSi: { backgroundColor: color.tinta },
  filtroTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  filtroTextoSi: { color: "#fff" },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
  grande: { borderRadius: 24, overflow: "hidden" },
  fotoGrande: { width: "100%", aspectRatio: 16 / 9, backgroundColor: color.velo },
  credito: { position: "absolute", left: 8, bottom: 8, maxWidth: "90%", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7, backgroundColor: "rgba(12,11,18,0.72)" },
  creditoTexto: { fontFamily: fuente.textoFuerte, fontSize: 10, color: "#fff" },
  grandeTexto: { padding: 14, gap: 5 },
  liga: { fontFamily: fuente.textoNegro, fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase", color: color.magentaTinta },
  titularGrande: { fontFamily: fuente.titulo, fontSize: 19, lineHeight: 23, color: color.tinta, letterSpacing: -0.3 },
  titular: { fontFamily: fuente.textoNegro, fontSize: 14, lineHeight: 18, color: color.tinta },
  tenue: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta2 },
  lista: { borderRadius: 20, paddingHorizontal: 4 },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 8 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  filaTexto: { flex: 1, minWidth: 0, gap: 3 },
  miniatura: { width: 84, height: 60, borderRadius: 12, backgroundColor: color.velo },
});
