/**
 * Un texto legal dentro de la app: términos, aviso de privacidad o reglas oficiales
 * (@jaffett23/legal, aprobados el 2 de diciembre de 2026). Se abre sin sesión —desde el
 * registro— y con ella, desde Yo › Ajustes. En el idioma de la app; el inglés avisa que
 * manda el español. Las reglas oficiales van por juego (artefacto 57 · B, 11 dic 2026): un selector
 * Quiniela · Último en pie · Fantasy; `?juego=fantasy` abre ya en uno (el «?» de Fantasy).
 */
import { type Bloque, type Cual, pieLegal, seccionesDe, textoLegal, trozos } from "@jaffett23/legal";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useRef } from "react";
import { Pressable, ScrollView, type StyleProp, StyleSheet, Text, type TextStyle, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { idioma, t } from "@/textos";
import { Luces } from "@/ui/Luces";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";

const CUALES: Cual[] = ["terminos", "privacidad", "reglas"];

function Rico({ texto, style }: { texto: string; style: StyleProp<TextStyle> }) {
  return <Text style={style}>{trozos(texto).map((x, i) => <Text key={i} style={x.negrita ? e.negrita : undefined}>{x.t}</Text>)}</Text>;
}

function PintaBloque({ b }: { b: Bloque }) {
  if ("p" in b) return <Rico texto={b.p} style={e.parrafo} />;
  if ("lista" in b || "numerada" in b) {
    const items = "lista" in b ? b.lista : b.numerada;
    return (
      <View style={e.lista}>
        {items.map((x, i) => (
          <View key={i} style={e.item}>
            <Text style={e.vineta}>{"numerada" in b ? `${i + 1}.` : "•"}</Text>
            <Rico texto={x} style={[e.parrafo, { flex: 1 }]} />
          </View>
        ))}
      </View>
    );
  }
  const conEncabezado = b.tabla.encabezados.some(Boolean);
  // Tablas de cifras (los puntos de Fantasy por posición): el concepto arriba y las cifras en una fila.
  if (b.tabla.encabezados.length > 3) {
    return (
      <Vidrio style={e.tabla}>
        {b.tabla.filas.map((fila, i) => (
          <View key={i} style={[e.fila, i > 0 && e.linea]}>
            <Rico texto={fila[0]!} style={e.celdaPrimera} />
            <View style={e.cifras}>
              {fila.slice(1).map((celda, j) => (
                <View key={j} style={e.cifra} accessible accessibilityLabel={`${b.tabla.encabezados[j + 1]} ${celda}`}>
                  <Text style={e.encabezado}>{b.tabla.encabezados[j + 1]}</Text>
                  <Text style={[e.cifraTexto, celda.startsWith("−") && e.cifraMenos, celda === "—" && e.cifraNada]}>{celda}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </Vidrio>
    );
  }
  return (
    <Vidrio style={e.tabla}>
      {b.tabla.filas.map((fila, i) => (
        <View key={i} style={[e.fila, i > 0 && e.linea]}>
          {fila.map((celda, j) => (
            <View key={j} style={e.celda}>
              {conEncabezado ? <Text style={e.encabezado}>{b.tabla.encabezados[j]}</Text> : null}
              <Rico texto={celda} style={j === 0 ? e.celdaPrimera : e.celdaTexto} />
            </View>
          ))}
        </View>
      ))}
    </Vidrio>
  );
}

export default function Legal() {
  const { cual: crudo, juego: juegoPedido } = useLocalSearchParams<{ cual: string; juego?: string }>();
  const cual: Cual = CUALES.includes(crudo as Cual) ? (crudo as Cual) : "terminos";
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const texto = textoLegal(cual, idioma);
  const juegos = texto.juegos ?? [];
  const juego = juegos.length ? (juegos.find((j) => j.id === juegoPedido) ?? juegos[0]!).id : null;
  const rollo = useRef<ComponentRef<typeof ScrollView>>(null);
  const cerrar = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <View style={e.pantalla} testID={`legal-${cual}`}>
      <Luces />
      <ScrollView ref={rollo} contentContainerStyle={[e.contenido, { paddingTop: margen.top + 14, paddingBottom: margen.bottom + 40 }]} showsVerticalScrollIndicator={false}>
        <View style={e.columna}>
          <View style={e.cabeza}>
            <Text style={e.titulo} accessibilityRole="header">{texto.titulo}</Text>
            <Pressable onPress={cerrar} hitSlop={12} style={e.equis} accessibilityRole="button" accessibilityLabel={t.legal.cerrar} testID="legal-cerrar">
              <Svg width={11} height={11} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
            </Pressable>
          </View>
          <View style={e.otros}>
            {CUALES.filter((c) => c !== cual).map((c) => (
              <Pressable key={c} onPress={() => router.setParams({ cual: c, juego: undefined })} style={e.chip} accessibilityRole="link" testID={`legal-ir-${c}`}>
                <Text style={e.chipTexto}>{textoLegal(c, idioma).titulo}</Text>
              </Pressable>
            ))}
          </View>
          {juegos.length && juego ? (
            <Segmento opciones={juegos.map((j) => [j.id, j.nombre] as [string, string])} valor={juego} alCambiar={(v) => { router.setParams({ juego: v }); rollo.current?.scrollTo({ y: 0, animated: false }); }} />
          ) : null}
          {texto.entrada ? <Text style={e.entrada}>{texto.entrada}</Text> : null}
          {seccionesDe(texto, juego).map((s) => (
            <View key={s.id} style={e.seccion}>
              <Text style={e.subtitulo} accessibilityRole="header">{s.titulo}</Text>
              {s.bloques.map((b, i) => <PintaBloque key={i} b={b} />)}
            </View>
          ))}
          <Text style={e.pie}>{pieLegal(idioma)}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 16, alignItems: "center" },
  columna: { width: "100%", maxWidth: 640, gap: 10 },
  cabeza: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  titulo: { flex: 1, fontFamily: fuente.titulo, fontSize: 28, color: color.tinta, letterSpacing: -0.6 },
  equis: { width: 30, height: 30, borderRadius: 15, backgroundColor: color.velo, alignItems: "center", justifyContent: "center", marginTop: 4 },
  otros: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 11, height: 28, borderRadius: radio.pildora, backgroundColor: color.velo, justifyContent: "center" },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  entrada: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, fontStyle: "italic" },
  seccion: { gap: 8, marginTop: 10 },
  subtitulo: { fontFamily: fuente.titulo, fontSize: 18, color: color.tinta, letterSpacing: -0.3 },
  parrafo: { fontFamily: fuente.texto, fontSize: 14.5, lineHeight: 21, color: color.tinta },
  negrita: { fontFamily: fuente.textoNegro },
  lista: { gap: 6 },
  item: { flexDirection: "row", gap: 8 },
  vineta: { fontFamily: fuente.textoNegro, fontSize: 14.5, lineHeight: 21, color: color.magenta, minWidth: 14 },
  tabla: { borderRadius: 16, paddingHorizontal: 12 },
  fila: { paddingVertical: 10, gap: 6 },
  linea: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.linea },
  celda: { gap: 2 },
  encabezado: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.6, textTransform: "uppercase", color: color.tinta3 },
  celdaPrimera: { fontFamily: fuente.textoNegro, fontSize: 14, lineHeight: 20, color: color.tinta },
  cifras: { flexDirection: "row", gap: 6 },
  cifra: { flex: 1, alignItems: "center", paddingVertical: 3, borderRadius: 10, backgroundColor: color.velo, gap: 1 },
  cifraTexto: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.verde, fontVariant: ["tabular-nums"] },
  cifraMenos: { color: color.rojoTinta },
  cifraNada: { color: color.tinta3 },
  celdaTexto: { fontFamily: fuente.texto, fontSize: 14, lineHeight: 20, color: color.tinta2 },
  pie: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta3, marginTop: 18 },
});
