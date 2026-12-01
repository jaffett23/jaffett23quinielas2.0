/**
 * JAFFETT23 · Dentro de un grupo · pestañas Tabla · Jornada · Miembros
 * ---------------------------------------------------------------------------
 * Arriba, el grupo con su código para copiar. Con partidos en juego abre en
 * «Jornada». En un grupo de Último en pie, «Tabla» son las vidas contadas desde
 * que arrancó el grupo y «Jornada», lo que eligió cada quien.
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { compartir, useFavorito, useGrupo, useGrupoJornada, useGrupoTabla, useGrupoUep, useUnirse } from "@/grupos/datos";
import { Miembros, TablaJornada, TablaTemporada } from "@/grupos/Interior";
import { Marca, Sigla } from "@/grupos/Piezas";
import { BarraJornadas } from "@/liga/BarraJornadas";
import { Ambito } from "@/persona/Persona";
import { ReportarGrupo } from "@/persona/ReportarGrupo";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { EnPie } from "@/uep/EnPie";
import { Boton } from "@/ui/Boton";
import { Luces } from "@/ui/Luces";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";

type Pestana = "tabla" | "jornada" | "miembros";

export default function GrupoPantalla() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Pantalla key={id} id={id} />;
}

function Pantalla({ id }: { id: string }) {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const grupo = useGrupo(id);
  const g = grupo.data;
  const [elegida, setElegida] = useState<Pestana | null>(null);
  const [jornadaElegida, setJornadaElegida] = useState<number | null>(null);
  const [copiado, setCopiado] = useState(false);
  const uep = g?.modalidad === "ultimo_en_pie";
  const jornadaId = jornadaElegida ?? g?.en_curso ?? null;
  const tabla = useGrupoTabla(id, !!g && !uep);
  const jornada = useGrupoJornada(id, jornadaId, !!g && !uep);
  const enPie = useGrupoUep(id, null, !!g && uep);
  const enPieJornada = useGrupoUep(id, jornadaId, !!g && uep && jornadaId != null);
  const unirse = useUnirse();
  const favorito = useFavorito();
  // Con algo en juego, lo que se viene a ver es la jornada.
  const enJuego = !!jornada.data?.partidos.some((p) => p.estatus === "en_curso");
  const pestana: Pestana = elegida ?? (enJuego ? "jornada" : "tabla");
  const recargar = () => { void grupo.refetch(); void tabla.refetch(); void jornada.refetch(); void enPie.refetch(); void enPieJornada.refetch(); };
  const volver = () => router.navigate("/grupos");

  if (grupo.isPending) return <View style={e.pantalla}><Luces /><ActivityIndicator color={color.magenta} style={{ marginTop: margen.top + 80 }} /></View>;
  if (!g) return (
    <View style={e.pantalla}><Luces />
      <View style={[e.sinGrupo, { marginTop: margen.top + 80 }]}><Text style={e.vacio}>{grupo.isError ? t.aviso.sinConexion : t.grupos.noExiste}</Text><Boton papel="claro" texto={t.nav.grupos} alPulsar={volver} /></View>
    </View>
  );

  const humanos = g.miembros.filter((m) => !m.es_ia).length;
  return (
    <Ambito liga={g.liga_clave} grupo={g.id}>
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl refreshing={grupo.isRefetching} onRefresh={recargar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      >
        <View style={e.columna}>
          <Vidrio style={e.cabeza}>
            <Sigla nombre={g.nombre} tamano={48} />
            <View style={e.cabezaTexto}>
              <Text style={e.nombre} numberOfLines={1}>{g.nombre}</Text>
              <Text style={e.sub} numberOfLines={2}>{g.liga} · {uep ? t.home.ultimoEnPie : t.grupos.quiniela}{uep && g.arranca ? ` · ${t.grupos.arranco} ${g.arranca.nombre}` : ""} · {humanos} {humanos === 1 ? t.grupos.miembro : t.grupos.miembros} · {g.publico ? t.grupos.publico.toLowerCase() : t.grupos.privado.toLowerCase()}</Text>
              <View style={e.cabezaPie}>
                {g.codigo ? (
                  <Pressable style={e.codigo} onPress={() => void compartir(`${t.grupos.mensajeInvita} ${g.nombre}: ${g.codigo}`).then(setCopiado)} accessibilityRole="button" accessibilityLabel={`${t.grupos.compartirCodigo} ${g.codigo}`} testID="grupo-codigo">
                    <Text style={e.codigoTexto}>{g.codigo}</Text>
                    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none"><Path d="M9 9h10v11H9zM5 15V4h10" stroke={color.tinta2} strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" /></Svg>
                  </Pressable>
                ) : null}
                {copiado ? <Text style={e.sub}>{t.grupos.copiado}</Text> : null}
                {g.soy_miembro ? (
                  <Pressable onPress={() => favorito.mutate({ grupo: g.id, favorito: !g.favorito })} hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: g.favorito }} accessibilityLabel={t.grupos.favorito}>
                    <Marca texto={g.favorito ? `★ ${t.grupos.favorito}` : `☆ ${t.grupos.favorito}`} tono={g.favorito ? "toca" : undefined} />
                  </Pressable>
                ) : null}
              </View>
            </View>
            <View style={e.mas}><ReportarGrupo grupo={g.id} nombre={g.nombre} /></View>
            <Pressable onPress={volver} hitSlop={12} style={e.equis} accessibilityRole="button" accessibilityLabel={t.grupos.volver} testID="grupo-cerrar">
              <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
            </Pressable>
          </Vidrio>

          {!g.soy_miembro ? <Boton texto={t.grupos.entrarAlGrupo} alPulsar={() => unirse.mutate({ grupo: g.id })} ocupado={unirse.isPending} testID="grupo-entrar" /> : null}
          {g.soy_miembro ? (
            <Boton papel="claro" texto={uep ? t.grupos.irAElegir : t.grupos.irALlenar} alPulsar={() => router.navigate(uep ? `/uep/${g.liga_clave}` : `/liga/${g.liga_clave}`)} testID="grupo-jugar" />
          ) : null}

          <Segmento<Pestana> opciones={[["tabla", t.liga.tabla], ["jornada", t.grupos.jornada], ["miembros", t.grupos.miembrosTitulo]]} valor={pestana} alCambiar={setElegida} />

          {pestana === "miembros" ? <Miembros g={g} alSalir={volver} />
            : uep ? (
              pestana === "tabla"
                ? <EnPie filas={enPie.data?.filas} cargando={enPie.isPending} deporte={g.deporte} />
                : <><BarraJornadas jornadas={g.jornadas} valor={jornadaId} alCambiar={setJornadaElegida} /><EnPie filas={enPieJornada.data?.filas} cargando={enPieJornada.isPending} deporte={g.deporte} /></>
            ) : pestana === "tabla" ? <TablaTemporada tabla={tabla.data} cargando={tabla.isPending} />
            : <><BarraJornadas jornadas={g.jornadas} valor={jornadaId} alCambiar={setJornadaElegida} /><TablaJornada jornada={jornada.data} tabla={tabla.data} jornadaId={jornadaId} cargando={jornada.isPending} /></>}
        </View>
      </ScrollView>
    </View>
    </Ambito>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 10 },
  cabeza: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14, paddingRight: 40, borderRadius: radio.tarjeta },
  cabezaTexto: { flex: 1, minWidth: 0, gap: 3 },
  nombre: { fontFamily: fuente.titulo, fontSize: 21, color: color.tinta, letterSpacing: -0.4 },
  sub: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  cabezaPie: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 5 },
  codigo: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, height: 28, borderRadius: radio.pildora, backgroundColor: color.velo },
  codigoTexto: { fontFamily: fuente.titulo, fontSize: 13, letterSpacing: 1.5, color: color.tinta },
  mas: { position: "absolute", top: 6, right: 42 },
  equis: { position: "absolute", top: 9, right: 9, width: 26, height: 26, borderRadius: 13, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center" },
  sinGrupo: { paddingHorizontal: 30, gap: 14 },
});
