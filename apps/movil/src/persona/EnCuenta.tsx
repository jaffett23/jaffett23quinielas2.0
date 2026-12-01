/** Yo › Cuenta: a quién tengo bloqueado (con «Desbloquear») y lo que reporté, con su estado. */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { localeApp, t } from "@/textos";
import { Vidrio } from "@/ui/Vidrio";
import { useBloqueados, useDesbloquear, useMisReportes } from "./datos";

const fecha = (iso: string) => new Date(iso).toLocaleDateString(localeApp, { day: "numeric", month: "short" });

export function Bloqueados() {
  const lista = useBloqueados().data ?? [];
  const desbloquear = useDesbloquear();
  return (
    <View testID="cuenta-bloqueados"><Vidrio style={e.caja}>
      <Text style={e.etiqueta}>{t.persona.bloqueados}</Text>
      {lista.length === 0 ? <Text style={e.tenue}>{t.persona.sinBloqueados}</Text> : lista.map((b, i) => (
        <View key={b.usuario} style={[e.fila, i > 0 && e.linea]}>
          <View style={e.medio}><Text style={e.nombre} numberOfLines={1}>{b.usuario}</Text><Text style={e.tenue}>{t.persona.desde} {fecha(b.desde)}</Text></View>
          <Pressable onPress={() => desbloquear.mutate(b.usuario)} disabled={desbloquear.isPending} style={e.chip} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${t.persona.desbloquear} ${b.usuario}`} testID={`desbloquear-${b.usuario}`}>
            <Text style={e.chipTexto}>{t.persona.desbloquear}</Text>
          </Pressable>
        </View>
      ))}
    </Vidrio></View>
  );
}

export function MisReportes() {
  const lista = useMisReportes().data ?? [];
  return (
    <View testID="cuenta-reportes"><Vidrio style={e.caja}>
      <Text style={e.etiqueta}>{t.persona.misReportes}</Text>
      {lista.length === 0 ? <Text style={e.tenue}>{t.persona.sinReportes}</Text> : lista.map((r, i) => (
        <View key={r.id} style={[e.fila, i > 0 && e.linea]}>
          <View style={e.medio}>
            <Text style={e.nombre} numberOfLines={1}>{r.tipo === "grupo" ? `${t.persona.grupo}: ` : ""}{r.objetivo ?? t.persona.yaNoExiste}</Text>
            <Text style={e.tenue}>{t.persona.motivo[r.motivo] ?? r.motivo} · {fecha(r.fecha)}</Text>
          </View>
          <View style={[e.estado, r.atendido && e.estadoHecho]}><Text style={[e.estadoTexto, r.atendido && e.estadoHechoTexto]}>{r.atendido ? t.persona.atendido : t.persona.enRevision}</Text></View>
        </View>
      ))}
    </Vidrio></View>
  );
}

const e = StyleSheet.create({
  caja: { padding: 14, borderRadius: 20, gap: 8 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, lineHeight: 16, color: color.tinta2 },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingTop: 8 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  medio: { flex: 1, minWidth: 0, gap: 1 },
  nombre: { fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radio.pildora, backgroundColor: color.velo },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta },
  estado: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radio.pildora, backgroundColor: "#FCEFCB" },
  estadoTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: "#7A5200" },
  estadoHecho: { backgroundColor: "#DDF3E6" },
  estadoHechoTexto: { color: "#0E6B39" },
});
