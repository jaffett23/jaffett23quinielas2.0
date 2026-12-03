/**
 * JAFFETT23 · Pronos, el rival de IA · variante A (el duelo)
 * ---------------------------------------------------------------------------
 * Arriba, la temporada: tus puntos contra los suyos. Debajo, la jornada partido
 * a partido: tu marcador, el real y el de Pronos, que se abre cuando el partido
 * empieza. Al final, los retos y su resumen de la jornada. Tocar un partido
 * abre la ficha de siempre.
 */
import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BarraJornadas } from "@/liga/BarraJornadas";
import { FichaPartido } from "@/liga/FichaPartido";
import { useGuardarPronos, usePronos } from "@/pronos/datos";
import { CintaJornada, Duelo, FilaPartido, Resumen, Retos } from "@/pronos/Piezas";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Luces } from "@/ui/Luces";
import { Vidrio } from "@/ui/Vidrio";
import { useJalar } from "@/ui/recarga";

export default function PestanaPronos() {
  const margen = useSafeAreaInsets();
  const { perfil } = useSesion();
  const [liga, setLiga] = useState<string | null>(null);
  const [jornada, setJornada] = useState<number | null>(null);
  const [fichaId, setFichaId] = useState<number | null>(null);
  const pronos = usePronos(liga, jornada);
  const guardar = useGuardarPronos(liga, jornada);
  const d = pronos.data;
  const enFicha = d?.partidos.find((p) => p.partido_id === fichaId) ?? null;

  const jalar = useJalar(() => pronos.refetch());
  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 16, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={e.columna}>
          <Text style={e.titulo}>{t.nav.pronos}</Text>
          {pronos.isPending ? <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />
            : pronos.isError ? <Text style={e.vacio}>{t.aviso.sinConexion}</Text>
            : !d ? <Text style={e.vacio}>{t.pronos.sinLigas}</Text>
            : (
              <>
                {d.ligas.length > 1 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.ligas} accessibilityRole="tablist">
                    {d.ligas.map((l) => {
                      const si = l.clave === d.liga.clave;
                      return (
                        <Pressable key={l.clave} onPress={() => { setLiga(l.clave); setJornada(null); }} style={[e.ligaChip, si && e.ligaSi]} accessibilityRole="tab" accessibilityState={{ selected: si }} testID={`pronos-liga-${l.clave}`}>
                          <Text style={[e.ligaTexto, si && e.ligaTextoSi]}>{l.nombre}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}
                <Duelo d={d} yo={perfil?.usuario ?? ""} />
                <BarraJornadas jornadas={d.jornadas} valor={d.jornada?.id ?? null} alCambiar={setJornada} />
                <CintaJornada d={d} />
                {d.partidos.length ? (
                  <Vidrio style={e.lista}>
                    <View testID="pronos-partidos">
                      {d.partidos.filter((p) => p.estatus !== "cancelado").map((p, i) => (
                        <View key={p.partido_id} style={i > 0 && e.linea}><FilaPartido p={p} deporte={d.liga.deporte} alAbrir={() => setFichaId(p.partido_id)} /></View>
                      ))}
                    </View>
                  </Vidrio>
                ) : <Text style={e.vacio}>{t.pronos.sinPartidos}</Text>}
                {d.resumen ? <Resumen r={d.resumen} /> : null}
                <Retos retos={d.retos} />
              </>
            )}
        </View>
      </ScrollView>
      <FichaPartido partido={enFicha} deporte={d?.liga.deporte ?? "futbol"} max={d?.liga.marcador_max ?? 20} guardar={(v) => guardar.mutate(v)} alCerrar={() => setFichaId(null)} />
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 12 },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.tinta, letterSpacing: -0.6, paddingHorizontal: 4 },
  ligas: { gap: 6, paddingHorizontal: 2 },
  ligaChip: { paddingHorizontal: 13, minHeight: 36, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.velo },
  ligaSi: { backgroundColor: color.tinta },
  ligaTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  ligaTextoSi: { color: "#fff" },
  lista: { borderRadius: 20, paddingVertical: 2 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
});
