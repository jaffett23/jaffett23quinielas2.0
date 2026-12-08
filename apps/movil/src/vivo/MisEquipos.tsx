/**
 * En vivo · Mis equipos (Etapa 6, artefacto 51, variante A «Vestidor» · 8 dic 2026).
 *   Carrusel  → tus favoritos, un corte, los que más marca tu país y al final «Buscar».
 *               Cada equipo es su prenda (jersey o casco) en una burbuja teñida de su color,
 *               con el nombre que usa la gente debajo. Nunca un escudo.
 *   Hoja      → arriba y de alto fijo, como el selector de país (el teclado tapaba la de
 *               abajo): busca por nombre, abreviatura y apodos, con filtro por liga.
 * El tope por liga se revisa antes de tocar la base para que la estrella no parpadee;
 * la base lo vuelve a validar (`marcar_equipo_favorito`, 054).
 */
import { buscarEquipos, cabeEnLiga } from "@jaffett23/reglas";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { asentar, color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Campo } from "@/ui/Campo";
import { Prenda } from "@/ui/Prenda";
import { type EquipoElegible, useEquipos, useMarcarEquipo } from "./datos";

const POPULARES = 12;
const ESTRELLA = "M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2 6.4 20.2l1.1-6.3L2.9 9.5l6.3-.9z";

/** El tinte de la burbuja: el color principal al 22 %; si es blanco, el segundo. */
function tinte(eq: EquipoElegible) {
  const base = (eq.color1 ?? "#B9B3C2").toLowerCase();
  const claro = /^#(f[0-9a-f]){3}$/.test(base) || base === "#ffffff";
  const hex = claro ? (eq.color2 ?? "#B9B3C2") : base;
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? `${hex}38` : color.velo;
}

function Estrella({ llena, tamano = 24 }: { llena: boolean; tamano?: number }) {
  const escala = useSharedValue(1);
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    if (llena) escala.value = withSequence(withTiming(1.28, { duration: 110 }), withSpring(1, asentar));
  }, [llena, escala]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));
  return (
    <Animated.View style={[e.estrella, { width: tamano, height: tamano, borderRadius: tamano / 2 }, llena && e.estrellaLlena, estilo]}>
      <Svg width={tamano * 0.58} height={tamano * 0.58} viewBox="0 0 24 24">
        <Path d={ESTRELLA} fill={llena ? color.limaTinta : "none"} stroke={llena ? color.limaTinta : color.tinta3} strokeWidth={1.8} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

function Lupa({ tamano = 24, tono = color.tinta2 }: { tamano?: number; tono?: string }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" fill="none">
      <Circle cx={10.5} cy={10.5} r={6.5} stroke={tono} strokeWidth={2.2} />
      <Path d="M15.5 15.5L20 20" stroke={tono} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

function Burbuja({ eq, tamano }: { eq: EquipoElegible; tamano: number }) {
  return (
    <View style={[e.burbuja, { width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: tinte(eq) }, eq.favorito && e.burbujaMia]}>
      <Prenda deporte={eq.deporte} c1={eq.color1} c2={eq.color2} patron={eq.patron} tamano={Math.round(tamano * 0.63)} />
    </View>
  );
}

/** Un equipo del carrusel. `sacudida` cambia cuando no cabe: tiembla. */
function Pieza({ eq, sacudida, alTocar }: { eq: EquipoElegible; sacudida: number; alTocar: () => void }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (sacudida) x.value = withSequence(withTiming(-6, { duration: 50 }), withTiming(6, { duration: 70 }), withTiming(-4, { duration: 60 }), withTiming(3, { duration: 60 }), withTiming(0, { duration: 50 }));
  }, [sacudida, x]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Animated.View style={estilo}>
      <Pressable onPress={alTocar} style={({ pressed }) => [e.pieza, pressed && e.apretada]} accessibilityRole="button"
        accessibilityState={{ selected: eq.favorito }} accessibilityLabel={`${eq.nombre}, ${eq.liga}`} testID={`equipo-${eq.id}`}>
        <View>
          <Burbuja eq={eq} tamano={70} />
          <View style={e.esquina}><Estrella llena={eq.favorito} /></View>
        </View>
        <Text style={e.nombre} numberOfLines={1}>{eq.nombre}</Text>
        <Text style={e.liga} numberOfLines={1}>{eq.liga}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function MisEquipos() {
  const consulta = useEquipos();
  const [aviso, setAviso] = useState<string | null>(null);
  const [sacudidas, setSacudidas] = useState<Record<number, number>>({});
  const [abierta, setAbierta] = useState(false);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (reloj.current) clearTimeout(reloj.current); }, []);

  const avisar = (texto: string) => {
    setAviso(texto);
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => setAviso(null), 2600);
  };
  const tope = consulta.data?.tope ?? 3;
  const equipos = consulta.data?.equipos ?? [];
  const nombreLiga = (clave: string) => equipos.find((x) => x.liga_clave === clave)?.liga ?? clave;
  const marcar = useMarcarEquipo((motivo) => avisar(motivo.includes("tope_favoritos") ? `${t.vivo.yaTienes} ${tope}` : t.aviso.algoFallo));

  const tocar = (eq: EquipoElegible) => {
    if (!cabeEnLiga(equipos, eq, tope)) {
      setSacudidas((s) => ({ ...s, [eq.id]: (s[eq.id] ?? 0) + 1 }));
      avisar(`${t.vivo.yaTienes} ${tope} ${t.vivo.deLiga} ${nombreLiga(eq.liga_clave)}`);
      if (Platform.OS !== "web") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    marcar.mutate({ equipo: eq.id, favorito: !eq.favorito });
  };

  if (consulta.isPending || consulta.isError || !equipos.length) return null;
  const mios = equipos.filter((x) => x.favorito);
  const otros = equipos.filter((x) => !x.favorito).slice(0, POPULARES);

  return (
    <View style={e.seccion} testID="mis-equipos">
      <View style={e.cabeza}>
        <Svg width={13} height={13} viewBox="0 0 24 24"><Path d={ESTRELLA} fill={color.tinta} /></Svg>
        <Text style={e.rotulo}>{t.vivo.misEquipos}</Text>
        {mios.length ? <Text style={e.cuenta}>{mios.length}</Text> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.carrusel} style={e.desborde}>
        {mios.map((eq) => <Pieza key={eq.id} eq={eq} sacudida={sacudidas[eq.id] ?? 0} alTocar={() => tocar(eq)} />)}
        {mios.length ? <View style={e.corte} /> : null}
        {otros.map((eq) => <Pieza key={eq.id} eq={eq} sacudida={sacudidas[eq.id] ?? 0} alTocar={() => tocar(eq)} />)}
        <Pressable onPress={() => { setAviso(null); setAbierta(true); }} style={({ pressed }) => [e.pieza, pressed && e.apretada]} accessibilityRole="button" accessibilityLabel={t.vivo.buscar} testID="equipos-buscar">
          <View style={[e.burbuja, e.burbujaBuscar]}><Lupa tamano={26} /></View>
          <Text style={e.nombre}>{t.vivo.buscar}</Text>
          <Text style={e.liga}> </Text>
        </Pressable>
      </ScrollView>
      {aviso && !abierta ? <Text style={e.aviso} accessibilityLiveRegion="polite">{aviso}</Text> : null}
      <Buscador abierta={abierta} alCerrar={() => setAbierta(false)} equipos={equipos} aviso={aviso} alTocar={tocar} />
    </View>
  );
}

type PropsBuscador = { abierta: boolean; alCerrar: () => void; equipos: EquipoElegible[]; aviso: string | null; alTocar: (eq: EquipoElegible) => void };

function Buscador({ abierta, alCerrar, equipos, aviso, alTocar }: PropsBuscador) {
  const [busca, setBusca] = useState("");
  const [liga, setLiga] = useState<string | null>(null);
  const margen = useSafeAreaInsets();
  const pantalla = useWindowDimensions();
  const alto = Math.min(580, pantalla.height * 0.72);
  const ancho = Math.min(pantalla.width - 24, 520);
  const ligas = useMemo(() => {
    const vistas = new Map<string, string>();
    for (const x of equipos) if (!vistas.has(x.liga_clave)) vistas.set(x.liga_clave, x.liga);
    return [...vistas];
  }, [equipos]);
  const lista = useMemo(() => buscarEquipos(equipos, busca, liga), [equipos, busca, liga]);
  const cerrar = () => { alCerrar(); setBusca(""); setLiga(null); };

  return (
    <Modal visible={abierta} transparent animationType="fade" onRequestClose={cerrar}>
      <Pressable style={e.cortina} onPress={cerrar} accessibilityLabel={t.vivo.listo} />
      <View style={[e.hoja, { top: margen.top + 12, height: alto, width: ancho, left: (pantalla.width - ancho) / 2 }]} testID="equipos-hoja">
        <View style={e.hojaCabeza}>
          <View style={e.flex}><Campo placeholder={t.vivo.buscarEquipo} value={busca} onChangeText={setBusca} autoFocus returnKeyType="search" testID="equipos-busca" /></View>
          <Pressable onPress={cerrar} hitSlop={8} accessibilityRole="button" style={e.listo}><Text style={e.listoTexto}>{t.vivo.listo}</Text></Pressable>
        </View>
        {ligas.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.chips} style={e.chipsCaja} keyboardShouldPersistTaps="handled">
            {[[null, t.vivo.todas] as const, ...ligas].map(([clave, nombre]) => (
              <Pressable key={clave ?? "todas"} testID={`liga-${clave ?? "todas"}`} onPress={() => setLiga(clave)} style={[e.chip, liga === clave && e.chipSi]} accessibilityRole="button" accessibilityState={{ selected: liga === clave }}>
                <Text style={[e.chipTexto, liga === clave && e.chipTextoSi]}>{nombre}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        {aviso ? <Text style={[e.aviso, e.avisoHoja]} accessibilityLiveRegion="polite">{aviso}</Text> : null}
        <FlatList
          data={lista}
          keyExtractor={(h) => String(h.equipo.id)}
          keyboardShouldPersistTaps="handled"
          style={e.flex}
          ListEmptyComponent={<Text style={e.vacio}>{t.vivo.nadaCon} «{busca.trim()}»</Text>}
          renderItem={({ item: { equipo: eq, apodo } }) => (
            <Pressable onPress={() => alTocar(eq)} style={({ pressed }) => [e.fila, pressed && e.filaApretada]} accessibilityRole="button"
              accessibilityState={{ selected: eq.favorito }} accessibilityLabel={`${eq.nombre}, ${eq.liga}`} testID={`busca-${eq.id}`}>
              <Burbuja eq={{ ...eq, favorito: false }} tamano={42} />
              <View style={e.flex}>
                <Text style={e.filaNombre} numberOfLines={1}>{eq.nombre}</Text>
                <Text style={e.filaLiga} numberOfLines={1}>{eq.liga}{apodo ? <Text style={e.apodo}> · {apodo}</Text> : null}</Text>
              </View>
              <Estrella llena={eq.favorito} tamano={30} />
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

const e = StyleSheet.create({
  seccion: { gap: 4 },
  cabeza: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 6 },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  cuenta: { marginLeft: "auto", fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta3, fontVariant: ["tabular-nums"] },
  desborde: { marginHorizontal: -14 },
  carrusel: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, gap: 8, alignItems: "flex-start" },
  pieza: { width: 76, alignItems: "center", gap: 2 },
  apretada: { transform: [{ scale: 0.95 }] },
  burbuja: { alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.9)", shadowColor: "#281446", shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  burbujaMia: { borderWidth: 3, borderColor: color.lima },
  burbujaBuscar: { width: 70, height: 70, borderRadius: 35, backgroundColor: color.velo, borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(20,10,40,0.25)", shadowOpacity: 0, elevation: 0 },
  esquina: { position: "absolute", top: -3, right: -3 },
  estrella: { alignItems: "center", justifyContent: "center", backgroundColor: "#fff", borderWidth: 1, borderColor: color.linea, shadowColor: "#281446", shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  estrellaLlena: { backgroundColor: color.lima, borderColor: color.lima },
  nombre: { marginTop: 4, fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta, maxWidth: 76 },
  liga: { fontFamily: fuente.textoFuerte, fontSize: 10.5, color: color.tinta3, maxWidth: 76 },
  corte: { width: 1, alignSelf: "stretch", marginTop: 10, marginBottom: 30, marginHorizontal: 2, backgroundColor: color.linea },
  aviso: { alignSelf: "center", overflow: "hidden", paddingVertical: 7, paddingHorizontal: 14, borderRadius: radio.pildora, backgroundColor: color.tinta, color: "#fff", fontFamily: fuente.textoFuerte, fontSize: 13 },
  avisoHoja: { marginVertical: 4 },
  cortina: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(12,11,18,0.3)" },
  hoja: { position: "absolute", padding: 14, borderRadius: 28, backgroundColor: "#fff", gap: 8, shadowColor: "#1E0A32", shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 12 },
  hojaCabeza: { flexDirection: "row", alignItems: "center", gap: 10 },
  flex: { flex: 1 },
  listo: { paddingVertical: 10, paddingHorizontal: 2 },
  listoTexto: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.magentaTinta },
  chipsCaja: { flexGrow: 0, marginHorizontal: -14 },
  chips: { gap: 6, paddingHorizontal: 14 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: radio.pildora, backgroundColor: color.velo },
  chipSi: { backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  chipTextoSi: { color: "#fff" },
  fila: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 7, paddingHorizontal: 4, borderRadius: 14 },
  filaApretada: { backgroundColor: color.velo },
  filaNombre: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.tinta },
  filaLiga: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta3 },
  apodo: { fontFamily: fuente.textoFuerte, color: color.magentaTinta },
  vacio: { fontFamily: fuente.texto, fontSize: 14, color: color.tinta3, textAlign: "center", paddingVertical: 24 },
});
