/** Piezas chicas de los grupos: la fila de un grupo (con su cara, en Cara.tsx), las tres puertas y la hoja flotante. */
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Corazones } from "@/ui/Corazones";
import { Vidrio } from "@/ui/Vidrio";
import { CaraGrupo } from "./Cara";
import { PastillasUep } from "./CrearUep";
import type { MiGrupo } from "./datos";

export function Marca({ texto, tono }: { texto: string; tono?: "toca" | "uep" }) {
  return <View style={[e.marca, tono === "toca" && e.marcaToca, tono === "uep" && e.marcaUep]}><Text style={[e.marcaTexto, tono === "toca" && e.marcaTocaTexto, tono === "uep" && e.marcaUepTexto]}>{texto}</Text></View>;
}

function Estrella({ llena }: { llena: boolean }) {
  return <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M12 3.6l2.5 5.2 5.7.8-4.100 4 1 5.700L12 16.600 6.900 19.300l1-5.700-4.100-4 5.700-.8z" fill={llena ? "#F5B400" : "none"} stroke={llena ? "#F5B400" : color.tinta3} strokeWidth={1.7} strokeLinejoin="round" /></Svg>;
}

export function FilaGrupo({ g, alAbrir, alFavorito }: { g: MiGrupo; alAbrir: () => void; alFavorito: () => void }) {
  const uep = g.modalidad === "ultimo_en_pie";
  const toca = g.pendientes > 0 ? (uep ? t.grupos.eligeEquipo : `${g.pendientes} ${g.pendientes === 1 ? t.grupos.porLlenar1 : t.grupos.porLlenar}`) : null;
  return (
    // La estrella va fuera de lo que abre el grupo: un botón dentro de otro no es válido en la web.
    <Vidrio style={e.fila}>
      <Pressable onPress={alAbrir} style={e.abre} accessibilityRole="button" accessibilityLabel={g.nombre} testID={`grupo-${g.id}`}>
        <CaraGrupo g={g} />
        <View style={e.medio}>
          <Text style={e.nombre} numberOfLines={1}>{g.nombre}</Text>
          <Text style={e.detalle} numberOfLines={1}>{g.liga} · {g.miembros} {g.miembros === 1 ? t.grupos.miembro : t.grupos.miembros}{g.lider && g.miembros > 1 ? ` · ${t.grupos.vaPrimero} ${g.lider}` : ""}</Text>
          <View style={e.marcas}>
            {uep && g.vidas != null ? <Corazones vidas={g.vidas} base={g.uep_vidas ?? 5} tamano={12} /> : null}
            {toca ? <Marca texto={toca} tono="toca" /> : null}
            {uep ? <Marca texto={t.home.ultimoEnPie} tono="uep" /> : null}
            {uep ? <PastillasUep eleccion={g.uep_eleccion} dificultad={g.uep_dificultad} temporada={g.temporada} enEspera={g.en_espera} vidas={g.uep_vidas} /> : null}
            {g.publico ? <Marca texto={t.grupos.publico} /> : null}
          </View>
        </View>
      </Pressable>
      <View style={e.derecha}>
          {!uep ? <Text style={e.cifra}>{g.puntos ?? 0}</Text> : null}
          <Text style={e.detalle}>{g.puesto ? `${g.puesto}.º` : ""}</Text>
          <Pressable onPress={alFavorito} hitSlop={10} accessibilityRole="button" accessibilityState={{ selected: g.favorito }} accessibilityLabel={`${t.grupos.favorito}: ${g.nombre}`} testID={`favorito-${g.id}`}>
            <Estrella llena={g.favorito} />
          </Pressable>
      </View>
    </Vidrio>
  );
}

const ICONO = {
  crear: <Path d="M12 5v14M5 12h14" stroke={color.tinta} strokeWidth={2} strokeLinecap="round" />,
  codigo: <Path d="M9 4L7 20M17 4l-2 16M4.500 9h16M3.500 15h16" stroke={color.tinta} strokeWidth={1.8} strokeLinecap="round" />,
};

export function Puertas({ alCrear, alCodigo, alExplorar, llena }: { alCrear: () => void; alCodigo: () => void; alExplorar: () => void; llena?: boolean }) {
  const puerta = (rotulo: string, icono: ReactNode, alTocar: () => void, id: string, principal?: boolean) => (
    <Pressable onPress={alTocar} style={[e.puerta, principal && e.puertaLlena]} accessibilityRole="button" testID={`puerta-${id}`}>
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">{icono}</Svg>
      <Text style={[e.puertaTexto, principal && e.puertaTextoLlena]} numberOfLines={1}>{rotulo}</Text>
    </Pressable>
  );
  return (
    <View style={e.puertas}>
      {puerta(t.grupos.crear, llena ? <Path d="M12 5v14M5 12h14" stroke="#fff" strokeWidth={2} strokeLinecap="round" /> : ICONO.crear, alCrear, "crear", llena)}
      {puerta(t.grupos.codigo, ICONO.codigo, alCodigo, "codigo")}
      {puerta(t.grupos.explorar, <><Circle cx={11} cy={11} r={6} stroke={color.tinta} strokeWidth={1.8} /><Path d="M16 16l4 4" stroke={color.tinta} strokeWidth={1.8} strokeLinecap="round" /></>, alExplorar, "explorar")}
    </View>
  );
}

/** La hoja flotante de la casa, para crear, entrar con código y explorar. */
/** `alTerminarDeCerrar`: cuando la hoja ya se fue de la pantalla (solo iOS lo avisa). Hace falta para
 *  abrir otra pantalla del sistema justo después, como la galería: iOS no presenta nada mientras un
 *  modal se está retirando, y lo ignora sin error. */
export function Hoja({ visible, alCerrar, alTerminarDeCerrar, children, testID }: { visible: boolean; alCerrar: () => void; alTerminarDeCerrar?: () => void; children: ReactNode; testID?: string }) {
  const margen = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={alCerrar} onDismiss={alTerminarDeCerrar} statusBarTranslucent>
      <KeyboardAvoidingView style={e.fondo} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={alCerrar} accessibilityRole="button" accessibilityLabel={t.grupos.cerrar} />
        <View style={[e.hoja, { marginBottom: margen.bottom + 12 }]} testID={testID}>
          <View style={e.asa} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const e = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 20 },
  abre: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12 },
  medio: { flex: 1, minWidth: 0, gap: 2 },
  nombre: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, letterSpacing: -0.2 },
  detalle: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  marcas: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5, marginTop: 4 },
  marca: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: radio.pildora, backgroundColor: color.velo },
  marcaTexto: { fontFamily: fuente.textoNegro, fontSize: 10, color: color.tinta2 },
  marcaToca: { backgroundColor: color.lima }, marcaTocaTexto: { color: color.limaTinta },
  marcaUep: { backgroundColor: "#FDE7E8" }, marcaUepTexto: { color: color.rojoTinta },
  derecha: { alignItems: "flex-end", gap: 2 },
  cifra: { fontFamily: fuente.titulo, fontSize: 19, color: color.tinta, fontVariant: ["tabular-nums"] },
  puertas: { flexDirection: "row", gap: 8 },
  puerta: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 44, paddingHorizontal: 8, borderRadius: radio.boton, backgroundColor: "rgba(255,255,255,0.86)", borderWidth: 1, borderColor: color.linea },
  puertaLlena: { backgroundColor: color.magenta, borderColor: color.magenta },
  puertaTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta, flexShrink: 1 },
  puertaTextoLlena: { color: "#fff" },
  fondo: { flex: 1, backgroundColor: "rgba(12,11,18,0.32)", justifyContent: "flex-end", alignItems: "center", paddingHorizontal: 10 },
  hoja: { width: "100%", maxWidth: 500, maxHeight: "86%", borderRadius: radio.hoja, backgroundColor: "#fff", paddingTop: 10, paddingHorizontal: 18, paddingBottom: 18, gap: 12, shadowColor: "#140A28", shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 24 },
  asa: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: color.linea },
});
