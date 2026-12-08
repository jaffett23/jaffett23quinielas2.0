/**
 * JAFFETT23 · En vivo
 * ---------------------------------------------------------------------------
 * Dos pestañas: Partidos y Noticias. Solo salen los partidos de las ligas que
 * juegas. Con algo en juego, el Escenario: un partido grande a la vez y una
 * tira para saltar entre ellos. Sin nada en juego, lo que sigue con su cuenta
 * atrás, lo que está por empezar y lo terminado. Tocar un partido abre la
 * ficha de siempre, en «Partido».
 */
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FichaPartido } from "@/liga/FichaPartido";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Luces } from "@/ui/Luces";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";
import { nombresFavoritos, esFavorito, subirFavoritos } from "@jaffett23/reglas";
import { useEnVivo, useEquipos, useGuardarVivo } from "@/vivo/datos";
import { MisEquipos } from "@/vivo/MisEquipos";
import { Noticias } from "@/vivo/Noticias";
import { Escenario, Fichas, FilaHoy, Siguiente } from "@/vivo/Partidos";
import { useJalar } from "@/ui/recarga";

export default function EnVivo() {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const vivo = useEnVivo();
  const equipos = useEquipos();
  const favoritos = nombresFavoritos(equipos.data?.equipos ?? []);
  const mio = (p: { local_nombre: string; visitante_nombre: string }) => esFavorito(favoritos, p.local_nombre, p.visitante_nombre);
  const guardar = useGuardarVivo();
  const [pestana, setPestana] = useState<"partidos" | "noticias">("partidos");
  const [elegido, setElegido] = useState<number | null>(null);
  const [fichaId, setFichaId] = useState<number | null>(null);

  const partidos = vivo.data?.partidos ?? [];
  const enJuego = partidos.filter((p) => p.estatus === "en_curso");
  const porEmpezar = partidos.filter((p) => p.estatus === "programado" || p.estatus === "pospuesto");
  const terminados = partidos.filter((p) => p.estatus === "final").reverse();
  // El partido del Escenario: el que se tocó, si sigue en juego; si no, el de mi equipo de Último en pie,
  // el de uno de mis equipos o el primero.
  const actual = enJuego.find((p) => p.partido_id === elegido) ?? enJuego.find((p) => p.uep) ?? enJuego.find(mio) ?? enJuego[0];
  const enFicha = partidos.find((p) => p.partido_id === fichaId) ?? null;
  // «Sigue» es siempre el más próximo; en la lista, los de tus equipos suben (D5, 8 dic 2026).
  const [siguiente, ...despues] = porEmpezar;

  const lista = (titulo: string, filas: typeof partidos) => filas.length ? (
    <View style={e.grupo}>
      <Text style={e.rotulo}>{titulo}</Text>
      <Vidrio style={e.lista}>
        {filas.map((p, i) => <View key={p.partido_id} style={i > 0 && e.linea}><FilaHoy p={p} mio={mio(p)} alAbrir={() => setFichaId(p.partido_id)} /></View>)}
      </Vidrio>
    </View>
  ) : null;

  const jalar = useJalar(() => vivo.refetch());
  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 16, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={e.columna}>
          <Text style={e.titulo}>{t.nav.vivo}</Text>
          <Segmento<"partidos" | "noticias"> opciones={[["partidos", t.vivo.partidos], ["noticias", t.vivo.noticias]]} valor={pestana} alCambiar={setPestana} />
          {pestana === "partidos" ? <MisEquipos /> : null}
          {pestana === "noticias" ? <Noticias />
            : vivo.isPending ? <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />
            : vivo.isError ? <Text style={e.vacio}>{t.aviso.sinConexion}</Text>
            : (
              <View style={e.grupo} testID={actual ? "vivo-en-juego" : "vivo-nada"}>
                {actual ? (
                  <>
                    <Fichas partidos={enJuego} elegido={actual.partido_id} alElegir={setElegido} />
                    <Escenario p={actual} grupo={vivo.data?.grupos.find((g) => g.liga_clave === actual.liga_clave)} alAbrir={() => setFichaId(actual.partido_id)} alGrupo={(id) => router.navigate(`/grupo/${id}`)} />
                    {lista(t.vivo.porEmpezar, subirFavoritos(porEmpezar, favoritos))}
                  </>
                ) : (
                  <>
                    {siguiente ? <Siguiente p={siguiente} alAbrir={() => setFichaId(siguiente.partido_id)} /> : <Text style={e.vacio}>{t.vivo.nada}</Text>}
                    {lista(t.vivo.porEmpezar, subirFavoritos(despues, favoritos))}
                  </>
                )}
                {lista(t.vivo.terminados, terminados)}
              </View>
            )}
        </View>
      </ScrollView>
      <FichaPartido partido={enFicha} deporte={enFicha?.deporte ?? "futbol"} max={enFicha?.marcador_max ?? 20} guardar={(v) => guardar.mutate(v)} alCerrar={() => setFichaId(null)}
        inicial="partido" />
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 12 },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.tinta, letterSpacing: -0.6, paddingHorizontal: 4 },
  grupo: { gap: 10 },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta, paddingHorizontal: 6 },
  lista: { borderRadius: 20, paddingVertical: 2 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
});
