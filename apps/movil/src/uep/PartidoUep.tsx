/**
 * Un partido de la jornada en Último en pie: dos mitades que se tocan. Cada
 * mitad es un equipo con lo que importa para decidir: si es local, su posición
 * y sus últimos cinco. Un equipo ya usado o un partido que ya empezó no se puede
 * tocar, y lo dice.
 */
import * as Haptics from "expo-haptics";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { EnVivo } from "@/liga/EnVivo";
import { textoDia, textoHora } from "@/liga/fechas";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import { restante, useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import type { EquipoUep, PartidoUep } from "./datos";

type Props = {
  p: PartidoUep; deporte: string; elegido: number | null; usados: Map<number, string>; bloqueado: boolean;
  alElegir: (partido: number, equipo: number) => void;
};

function Forma({ forma }: { forma: string }) {
  return (
    <View style={e.forma}>
      {forma.split("").map((x, i) => <View key={i} style={[e.punto, { backgroundColor: x === "G" ? color.verde : x === "P" ? color.rojo : color.tinta3 }]} />)}
    </View>
  );
}

export function PartidoUep({ p, deporte, elegido, usados, bloqueado, alElegir }: Props) {
  const ahora = useAhora();
  const abierto = p.estatus === "programado" && new Date(p.inicia_en).getTime() > ahora;
  const futbol = deporte === "futbol";

  const mitad = (eq: EquipoUep, local: boolean) => {
    const mio = elegido === eq.id;
    const usado = usados.get(eq.id);
    const libre = abierto && !bloqueado && !usado;
    const lugar = local ? t.uep.local : t.uep.visita;
    const dato = futbol ? (eq.puesto ? `${eq.puesto}.º` : "") : `${eq.g}-${eq.p}${eq.e ? `-${eq.e}` : ""}`;
    return (
      <Pressable
        onPress={() => { if (!libre || mio) return; if (Platform.OS !== "web") void Haptics.selectionAsync(); alElegir(p.partido_id, eq.id); }}
        disabled={!libre && !mio}
        style={[e.mitad, mio && e.mia, !libre && !mio && e.apagada]}
        accessibilityRole="button"
        accessibilityState={{ selected: mio, disabled: !libre && !mio }}
        accessibilityLabel={`${eq.nombre}, ${lugar}${usado ? `, ${t.uep.usadoEn} ${usado}` : ""}`}
        testID={`uep-equipo-${eq.id}`}
      >
        <Prenda deporte={deporte} c1={eq.c1} c2={eq.c2} patron={eq.patron} tamano={30} />
        <Text style={e.nombre} numberOfLines={1}>{eq.nombre}</Text>
        {mio ? <Text style={[e.detalle, e.detalleMio]} numberOfLines={1}>{t.uep.tuEquipo}</Text>
          : usado ? <Text style={e.detalle} numberOfLines={1}>{t.uep.usadoEn} {usado}</Text>
          : <View style={e.dato}><Text style={e.detalle} numberOfLines={1}>{lugar}{dato ? ` · ${dato}` : ""}</Text>{eq.forma ? <Forma forma={eq.forma} /> : null}</View>}
      </Pressable>
    );
  };

  return (
    <Vidrio style={e.caja}>
      <View style={e.cab}>
        <Text style={e.cabTexto}>{textoDia(p.inicia_en)} · {textoHora(p.inicia_en)}</Text>
        {abierto ? <Text style={e.cabTexto}>{t.uep.cierraEn} {restante(new Date(p.inicia_en).getTime() - ahora)}</Text>
          : p.estatus === "en_curso" ? <View style={e.vivo}><EnVivo minuto={p.minuto} /><Text style={e.cabFuerte}>{p.goles_local}–{p.goles_visitante}</Text></View>
          : p.estatus === "final" ? <Text style={e.cabTexto}>{t.liga.final} <Text style={e.cabFuerte}>{p.goles_local}–{p.goles_visitante}</Text></Text>
          : <Text style={e.cabTexto}>{p.estatus === "pospuesto" ? t.liga.pospuesto : p.estatus === "cancelado" ? t.liga.cancelado : t.uep.empezo}</Text>}
      </View>
      <View style={e.dos}>{mitad(p.local, true)}{mitad(p.visitante, false)}</View>
    </Vidrio>
  );
}

const e = StyleSheet.create({
  caja: { padding: 8, borderRadius: 22, gap: 6 },
  cab: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 6, paddingTop: 2, minHeight: 20 },
  cabTexto: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  cabFuerte: { fontFamily: fuente.textoNegro, color: color.tinta },
  vivo: { flexDirection: "row", alignItems: "center", gap: 6 },
  dos: { flexDirection: "row", gap: 6 },
  mitad: { flex: 1, minWidth: 0, alignItems: "center", gap: 3, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.75)", borderWidth: 1.5, borderColor: "transparent" },
  mia: { borderColor: color.magenta, backgroundColor: "#FDEAF4" },
  apagada: { opacity: 0.45 },
  nombre: { fontFamily: fuente.titulo, fontSize: 14.5, color: color.tinta, letterSpacing: -0.2, maxWidth: "100%" },
  dato: { alignItems: "center", gap: 4 },
  detalle: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta2, fontVariant: ["tabular-nums"] },
  detalleMio: { fontFamily: fuente.textoNegro, color: color.magentaTinta },
  forma: { flexDirection: "row", gap: 3 },
  punto: { width: 6, height: 6, borderRadius: 3 },
});
