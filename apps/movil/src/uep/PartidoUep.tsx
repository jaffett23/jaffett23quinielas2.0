/**
 * Un partido de la jornada en Último en pie: dos mitades que se tocan. Cada
 * mitad es un equipo con lo que importa para decidir: si es local, su posición
 * y sus últimos cinco. Un equipo ya usado o un partido que ya empezó no se puede
 * tocar, y lo dice.
 *
 * «De visita» (variante B del artefacto 42, 7 dic 2026): cada visitante que aún puedes
 * elegir lleva su «+15» y un tinte lima; si eliges a un local, desaparecen. Si cobró, la ficha
 * de tu equipo se pone verde con la Chispa. Lo decide `fichaDeVisita` (packages/reglas).
 */
import { fichaDeVisita, type EstadoReto } from "@jaffett23/reglas";
import * as Haptics from "expo-haptics";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { EnVivo } from "@/liga/EnVivo";
import { textoDia, textoHora } from "@/liga/fechas";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Chispa } from "@/ui/Chispa";
import { Prenda } from "@/ui/Prenda";
import { restante, useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import type { EquipoUep, PartidoUep } from "./datos";

type Props = {
  p: PartidoUep; deporte: string; elegido: number | null; usados: Map<number, string>; bloqueado: boolean;
  alElegir: (partido: number, equipo: number) => void;
  /** «De visita» en esta jornada; null si no aplica. */
  reto?: { monedas: number; estado: EstadoReto } | null;
  /** Tu elección de la jornada es un local: el reto ya no se puede cumplir con ella. */
  eligioLocal?: boolean;
  /** Difícil (057): el favorito disponible vetado esta jornada por repetir. Candado y no se toca. */
  vetado?: number | null;
  /** Una jornada ya jugada: solo se mira, sin apagar a nadie ni la tabla de hoy. */
  pasada?: boolean;
};

function Forma({ forma }: { forma: string }) {
  return (
    <View style={e.forma}>
      {forma.split("").map((x, i) => <View key={i} style={[e.punto, { backgroundColor: x === "G" ? color.verde : x === "P" ? color.rojo : color.tinta3 }]} />)}
    </View>
  );
}

export function PartidoUep({ p, deporte, elegido, usados, bloqueado, alElegir, reto = null, eligioLocal = false, vetado = null, pasada = false }: Props) {
  const ahora = useAhora();
  const abierto = !pasada && p.estatus === "programado" && new Date(p.inicia_en).getTime() > ahora;
  const futbol = deporte === "futbol";

  const mitad = (eq: EquipoUep, local: boolean) => {
    const mio = elegido === eq.id;
    const usado = usados.get(eq.id);
    const esVeto = vetado === eq.id;
    const libre = abierto && !bloqueado && !usado && !esVeto;
    const lugar = local ? t.uep.local : t.uep.visita;
    const dato = pasada ? "" : futbol ? (eq.puesto ? `${eq.puesto}.º` : "") : `${eq.g}-${eq.p}${eq.e ? `-${eq.e}` : ""}`;
    const ficha = fichaDeVisita({ estado: reto?.estado ?? null, esVisitante: !local, esMio: mio, libre, eligioLocal });
    return (
      <Pressable
        onPress={() => { if (!libre || mio) return; if (Platform.OS !== "web") void Haptics.selectionAsync(); alElegir(p.partido_id, eq.id); }}
        disabled={!libre && !mio}
        style={[e.mitad, ficha === "mas" && !mio && e.conReto, mio && e.mia, esVeto && !mio ? e.vetada : !libre && !mio && !pasada && e.apagada]}
        accessibilityRole="button"
        accessibilityState={{ selected: mio, disabled: !libre && !mio }}
        accessibilityLabel={`${eq.nombre}, ${lugar}${usado ? `, ${t.uep.usadoEn} ${usado}` : ""}${esVeto ? `, ${t.gruposUep.vetado}` : ""}${ficha && reto ? `, ${t.pronos.reto.de_visita.titulo} ${reto.monedas} ${t.pronos.chispas}` : ""}`}
        testID={`uep-equipo-${eq.id}`}
      >
        {esVeto && !mio ? (
          <View style={e.marcaVeto} testID={`uep-vetado-${eq.id}`}>
            <Svg width={9} height={9} viewBox="0 0 24 24"><Rect x={4} y={10} width={16} height={11} rx={3} fill="#fff" /><Path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#fff" strokeWidth={2.4} /></Svg>
            <Text style={e.marcaVetoTexto}>{t.gruposUep.vetado}</Text>
          </View>
        ) : null}
        {ficha && reto ? (
          <View style={[e.ficha, ficha === "cobrado" && e.fichaCobrada]} testID={`uep-reto-${eq.id}`}>
            {ficha === "cobrado" ? <Chispa tono="#fff" tamano={9} /> : <Text style={e.fichaTexto}>+</Text>}
            <Text style={[e.fichaTexto, ficha === "cobrado" && { color: "#fff" }]}>{reto.monedas}</Text>
          </View>
        ) : null}
        <Prenda deporte={deporte} c1={eq.c1} c2={eq.c2} patron={eq.patron} tamano={30} />
        <Text style={e.nombre} numberOfLines={1}>{eq.nombre}</Text>
        {mio ? <Text style={[e.detalle, e.detalleMio]} numberOfLines={1}>{t.uep.tuEquipo}</Text>
          : esVeto ? <Text style={e.detalle} numberOfLines={1}>{t.gruposUep.favoritoDisponible}</Text>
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
  // El tinte de «De visita»; el tuyo se queda en rosa.
  conReto: { backgroundColor: color.limaVelo },
  ficha: { position: "absolute", top: 5, right: 5, flexDirection: "row", alignItems: "center", gap: 1, height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: color.lima },
  fichaCobrada: { backgroundColor: color.verde, gap: 2 },
  fichaTexto: { fontFamily: fuente.titulo, fontSize: 10.5, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  apagada: { opacity: 0.45 },
  // El vetado de Difícil: rayado y con su candado, distinto de un partido que ya empezó.
  vetada: { backgroundColor: "rgba(20,10,40,0.08)", borderStyle: "dashed", borderColor: "rgba(20,10,40,0.25)" },
  marcaVeto: { position: "absolute", top: 5, left: 5, flexDirection: "row", alignItems: "center", gap: 3, height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: "#1B1530", zIndex: 1 },
  marcaVetoTexto: { fontFamily: fuente.textoNegro, fontSize: 9.5, color: "#fff" },
  nombre: { fontFamily: fuente.titulo, fontSize: 14.5, color: color.tinta, letterSpacing: -0.2, maxWidth: "100%" },
  dato: { alignItems: "center", gap: 4 },
  detalle: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta2, fontVariant: ["tabular-nums"] },
  detalleMio: { fontFamily: fuente.textoNegro, color: color.magentaTinta },
  forma: { flexDirection: "row", gap: 3 },
  punto: { width: 6, height: 6, borderRadius: 3 },
});
