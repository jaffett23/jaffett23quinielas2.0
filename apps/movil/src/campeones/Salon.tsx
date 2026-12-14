/**
 * El salón de la fama (D3 · C, 14 dic 2026): dentro de cada liga, una tarjeta por temporada
 * coronada, con el podio de tu país, tu lugar y los campeones de tus grupos. La entrada vive
 * arriba de la Tabla y solo aparece cuando la liga ya tiene al menos una temporada coronada.
 */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Hoja } from "@/grupos/Piezas";
import { useNombre } from "@/persona/datos";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar } from "@/ui/Blobatar";
import { type LugarPodio, type TemporadaSalon, useSalon } from "./datos";
import { Copa } from "./Sello";

/** El primero con título; si Pronos quedó arriba, el título es de la persona siguiente (D5). */
export const campeonDe = (podio: LugarPodio[]) => podio.find((p) => p.titulo) ?? null;

export function EntradaSalon({ liga, nombreLiga }: { liga: string; nombreLiga: string }) {
  const salon = useSalon(liga);
  const [abierto, setAbierto] = useState(false);
  const nombre = useNombre();
  const ultima = salon.data?.[0];
  const campeon = ultima ? campeonDe(ultima.podio) : null;
  if (!ultima) return null;
  return (
    <>
      <Pressable onPress={() => setAbierto(true)} style={({ pressed }) => [e.entrada, pressed && e.presionada]} accessibilityRole="button"
        accessibilityLabel={`${t.campeones.salon} · ${ultima.temporada}${campeon ? ` · ${campeon.usuario}` : ""}`} testID="salon-entrada">
        <View style={e.entradaIcono}><Copa tamano={16} /></View>
        <View style={e.entradaTexto}>
          <Text style={e.entradaRotulo}>{t.campeones.salon} · {ultima.temporada}</Text>
          {campeon ? <Text style={e.entradaNombre} numberOfLines={1}>{nombre(campeon.usuario)}</Text> : null}
        </View>
        {campeon ? <Blobatar usuario={campeon.usuario} semilla={campeon.semilla} tamano={30} /> : null}
        <Text style={e.flecha}>›</Text>
      </Pressable>
      <Hoja visible={abierto} alCerrar={() => setAbierto(false)} testID="salon-hoja">
        <Text style={e.ceja}>{nombreLiga}</Text>
        <Text style={e.titulo}>{t.campeones.salon}</Text>
        <ScrollView style={e.lista} contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
          {(salon.data ?? []).map((s, i) => <TarjetaTemporada key={s.temporada_id} s={s} reciente={i === 0} />)}
        </ScrollView>
      </Hoja>
    </>
  );
}

export function TarjetaTemporada({ s, reciente }: { s: TemporadaSalon; reciente: boolean }) {
  const nombre = useNombre();
  const campeon = campeonDe(s.podio);
  const resto = s.podio.filter((p) => p !== campeon);
  return (
    <View style={[e.tarjeta, reciente && e.tarjetaReciente]} testID={`salon-${s.temporada_id}`}>
      <View style={[e.pildora, reciente && e.pildoraOro]}><Text style={[e.pildoraTexto, reciente && e.pildoraTextoOro]}>{s.temporada}</Text></View>
      {campeon ? (
        <View style={e.campeon}>
          <View style={e.halo}><Blobatar usuario={campeon.usuario} semilla={campeon.semilla} esIa={campeon.es_ia} tamano={40} /></View>
          <View style={e.campeonTexto}>
            <Text style={e.campeonNombre} numberOfLines={1}>{nombre(campeon.usuario)}</Text>
            <Text style={e.campeonRotulo}>{t.campeones.campeon}</Text>
          </View>
          <Text style={e.cifra}>{campeon.puntos}</Text>
        </View>
      ) : null}
      {resto.map((p) => (
        <View key={`${p.lugar}-${p.usuario}`} style={e.renglon}>
          <Text style={e.lugar}>{p.lugar}</Text>
          <Blobatar usuario={p.usuario} semilla={p.semilla} esIa={p.es_ia} tamano={22} />
          <Text style={e.renglonNombre} numberOfLines={1}>{nombre(p.usuario)}</Text>
          {p.es_ia ? <View style={e.ia}><Text style={e.iaTexto}>IA</Text></View> : null}
          <Text style={e.renglonCifra}>{p.puntos}</Text>
        </View>
      ))}
      {s.grupos.map((g) => (
        <View key={g.grupo_id ?? g.grupo} style={e.renglon}>
          <Copa tamano={14} tinta={color.tinta2} />
          <Text style={e.grupoNombre} numberOfLines={1}>{g.grupo}</Text>
          <Text style={e.renglonNombre} numberOfLines={1}>{nombre(g.campeon)}</Text>
          <Text style={e.renglonCifra}>{g.puntos}</Text>
        </View>
      ))}
      {s.mio ? <Text style={e.mio} testID={`salon-mio-${s.temporada_id}`}>{t.campeones.tuLugar}: {s.mio.puesto}.º · {s.mio.puntos}</Text> : null}
    </View>
  );
}

const e = StyleSheet.create({
  entrada: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 18, backgroundColor: color.campeonVelo, borderWidth: 1.5, borderColor: color.campeon },
  presionada: { transform: [{ scale: 0.98 }] },
  entradaIcono: { width: 30, height: 30, borderRadius: 10, backgroundColor: color.campeon, alignItems: "center", justifyContent: "center" },
  entradaTexto: { flex: 1, minWidth: 0 },
  entradaRotulo: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.5, textTransform: "uppercase", color: color.campeonTinta },
  entradaNombre: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, letterSpacing: -0.2 },
  flecha: { fontFamily: fuente.textoNegro, fontSize: 20, color: color.campeonTinta, marginLeft: 2 },
  ceja: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  titulo: { fontFamily: fuente.titulo, fontSize: 26, color: color.tinta, letterSpacing: -0.6, marginBottom: 6 },
  lista: { maxHeight: 520 },
  tarjeta: { gap: 8, padding: 14, borderRadius: radio.tarjeta - 4, backgroundColor: color.velo },
  tarjetaReciente: { backgroundColor: color.campeonVelo, borderWidth: 1.5, borderColor: color.campeon },
  pildora: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 3, borderRadius: radio.pildora, backgroundColor: "rgba(20, 10, 40, 0.08)" },
  pildoraOro: { backgroundColor: color.campeon },
  pildoraTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  pildoraTextoOro: { color: color.campeonTinta },
  campeon: { flexDirection: "row", alignItems: "center", gap: 10 },
  halo: { width: 50, height: 50, borderRadius: 25, borderWidth: 2.5, borderColor: color.campeon, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  campeonTexto: { flex: 1, minWidth: 0 },
  campeonNombre: { fontFamily: fuente.titulo, fontSize: 18, color: color.tinta, letterSpacing: -0.3 },
  campeonRotulo: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.5, textTransform: "uppercase", color: color.campeonTinta },
  cifra: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, fontVariant: ["tabular-nums"] },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 4 },
  lugar: { width: 14, textAlign: "center", fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta2 },
  renglonNombre: { flex: 1, minWidth: 0, fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta },
  renglonCifra: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2, fontVariant: ["tabular-nums"] },
  grupoNombre: { maxWidth: "45%", fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta2 },
  ia: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, backgroundColor: color.lima },
  iaTexto: { fontFamily: fuente.textoNegro, fontSize: 9, letterSpacing: 0.5, color: color.limaTinta },
  mio: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2, paddingTop: 2 },
});
