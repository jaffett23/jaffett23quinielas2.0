/**
 * JAFFETT23 · Juegos: los minijuegos arriba y Pronos, el rival de IA, abajo
 * (artefacto 93, variante A · 26 dic 2026). La ruta sigue siendo `pronos`.
 * ---------------------------------------------------------------------------
 * Pronos · variante A (el duelo)
 * ---------------------------------------------------------------------------
 * Arriba, la temporada: tus puntos contra los suyos. Debajo, la jornada partido
 * a partido, de dos en dos (7 dic 2026, para que los retos queden cerca): tu
 * marcador, el real y el de Pronos, que se abre cuando el partido empieza. Al
 * final, los retos y su resumen de la jornada. Tocar un partido abre la ficha
 * de siempre, con la razón de Pronos.
 */
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BarraJornadas } from "@/liga/BarraJornadas";
import { useLiga, useMisPuntos } from "@/liga/datos";
import { FichaPartido } from "@/liga/FichaPartido";
import { TarjetaHilo } from "@/juegos/Tarjeta";
import { useGuardarPronos, usePronos } from "@/pronos/datos";
import { CintaJornada, Duelo, RejillaPartidos, Resumen, Retos } from "@/pronos/Piezas";
import { useSesion } from "@/sesion/Sesion";
import { useRetoUep } from "@/uep/datos";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { useFuncion } from "@/ui/funciones";
import { Luces } from "@/ui/Luces";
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
  const router = useRouter();
  const minijuegos = useFuncion("minijuegos").activa;
  // Al bajar a Pronos, la partida de muestra se detiene.
  const [arriba, setArriba] = useState(true);
  // `pronos_abierto` solo dice la jornada que se mira; la que se juega la dice la liga.
  const enCurso = useLiga(d?.liga.clave).data?.en_curso ?? null;
  const misPuntos = useMisPuntos(d?.jornadas, enCurso);
  // «De visita» de esta liga y esta jornada (048); null si no tiene Último en pie.
  const retoUep = useRetoUep(d?.liga.clave, d?.jornada?.id);
  const enFicha = d?.partidos.find((p) => p.partido_id === fichaId) ?? null;

  const jalar = useJalar(async () => { await Promise.all([pronos.refetch(), misPuntos.refetch(), retoUep.refetch()]); });
  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 16, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={100}
        onScroll={(ev) => setArriba(ev.nativeEvent.contentOffset.y < 240)}
      >
        <View style={e.columna}>
          {minijuegos ? (
            <>
              <Text style={e.titulo} accessibilityRole="header">{t.hilo.minijuegos}</Text>
              <TarjetaHilo alAbrir={() => router.navigate("/juegos/ultimo-hilo")} aLaVista={arriba} />
            </>
          ) : null}
          <Text style={[e.titulo, minijuegos && e.segundo]} accessibilityRole="header">{t.nav.pronos}</Text>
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
                <BarraJornadas jornadas={d.jornadas} valor={d.jornada?.id ?? null} alCambiar={setJornada} activa={enCurso} marcas={misPuntos.marcas} />
                <CintaJornada d={d} />
                {d.partidos.length ? (
                  <RejillaPartidos partidos={d.partidos.filter((p) => p.estatus !== "cancelado")} deporte={d.liga.deporte} alAbrir={setFichaId} />
                ) : <Text style={e.vacio}>{t.pronos.sinPartidos}</Text>}
                {d.resumen ? <Resumen r={d.resumen} /> : null}
                <Retos retos={d.retos} uep={retoUep.data} deporte={d.liga.deporte} alAbrirUep={(liga) => router.navigate(`/uep/${liga}`)} />
              </>
            )}
        </View>
      </ScrollView>
      <FichaPartido partido={enFicha} deporte={d?.liga.deporte ?? "futbol"} max={d?.liga.marcador_max ?? 20} guardar={(v) => guardar.mutate(v)} alCerrar={() => setFichaId(null)} razonPronos={enFicha?.pronos?.razon ?? null} />
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 12 },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.tinta, letterSpacing: -0.6, paddingHorizontal: 4 },
  segundo: { marginTop: 12 },
  ligas: { gap: 6, paddingHorizontal: 2 },
  ligaChip: { paddingHorizontal: 13, minHeight: 36, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.velo },
  ligaSi: { backgroundColor: color.tinta },
  ligaTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  ligaTextoSi: { color: "#fff" },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
});
