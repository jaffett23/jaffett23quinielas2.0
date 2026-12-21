/** Una liga en Home: compacta, para que quepan las seis sin deslizar (variante B). */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Aro } from "@/ui/Aro";
import { Cierre } from "@/ui/Cierre";
import { Corazones } from "@/ui/Corazones";
import { Prenda } from "@/ui/Prenda";
import { restante, useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import { EnVivo } from "@/liga/EnVivo";
import type { LigaHome } from "./datos";

const ordinal = (n: number | null) => (n ? `${n}.º` : "—");

export function FilaQuiniela({ liga, alTocar }: { liga: LigaHome; alTocar: () => void }) {
  const ahora = useAhora();
  // «Cierra en» va en lima (pedido el 2 de diciembre): en gris se perdía.
  const cierra = liga.cierra_en ? restante(new Date(liga.cierra_en).getTime() - ahora) : null;
  // Los adelantados y aplazados de otra jornada que cierran pronto van aparte (033, A1).
  const aparte = liga.aparte_partidos && liga.aparte_cierra_en
    ? `${liga.aparte_partidos} ${liga.aparte_tipo === "aplazado" ? (liga.aparte_partidos === 1 ? t.home.aplazado : t.home.aplazados) : (liga.aparte_partidos === 1 ? t.home.adelantado : t.home.adelantados)} · ${restante(new Date(liga.aparte_cierra_en).getTime() - ahora)}`
    : null;
  return (
    <Pressable onPress={alTocar} accessibilityRole="button" testID={`liga-${liga.clave}`}>
      <Vidrio style={e.fila}>
        <Aro hechos={liga.llenos} total={liga.partidos} />
        <View style={e.medio}>
          <Text style={e.nombre} numberOfLines={1}>{liga.nombre}</Text>
          <Text style={e.detalle} numberOfLines={1}>{liga.jornada ?? t.home.sinJornada}</Text>
          {cierra || aparte ? (
            <View style={e.chips}>
              {cierra ? <View style={e.chip}><Text style={e.chipTexto} numberOfLines={1}>{t.home.cierraEn} {cierra}</Text></View> : null}
              {aparte ? <View style={[e.chip, e.chipAparte]} testID={`aparte-${liga.clave}`}><Text style={e.chipTexto} numberOfLines={1}>{aparte}</Text></View> : null}
            </View>
          ) : null}
        </View>
        <View style={e.derecha}>
          <Text style={e.puntos}>{liga.puntos ?? 0}</Text>
          <Text style={e.puesto}>{ordinal(liga.puesto)}</Text>
        </View>
      </Vidrio>
    </Pressable>
  );
}

export function FilaUltimoEnPie({ liga, alTocar }: { liga: LigaHome; alTocar: () => void }) {
  const vidas = liga.uep_vidas ?? 5;
  const fuera = vidas === 0;
  const pie = liga.uep_jugadores > 0 ? `${liga.uep_en_pie} ${t.home.de} ${liga.uep_jugadores} ${t.home.enPie}` : null;
  return (
    <Pressable onPress={alTocar} accessibilityRole="button" testID={`uep-${liga.clave}`}>
      <Vidrio style={fuera ? [e.fila, e.apagada] : e.fila}>
        <View style={e.medio}>
          <Text style={e.nombre} numberOfLines={1}>{liga.nombre}</Text>
          <Text style={e.detalle} numberOfLines={1}>{[liga.jornada ?? t.home.sinJornada, pie].filter(Boolean).join(" · ")}</Text>
          <View style={e.corazones}><Corazones vidas={vidas} compradas={liga.uep_vidas_compradas ?? 0} /></View>
        </View>
        {fuera ? (
          <Cierre texto={`${t.home.fuera} · ${ordinal(liga.uep_puesto)}`} />
        ) : liga.uep_equipo ? (
          <View style={e.elegido}>
            <Prenda deporte={liga.deporte} c1={liga.uep_color1} c2={liga.uep_color2} patron={liga.uep_patron} tamano={22} />
            <Text style={e.elegidoTexto}>{liga.uep_equipo}</Text>
          </View>
        ) : liga.uep_cierra_en ? (
          <Cierre hasta={liga.uep_cierra_en} />
        ) : null}
      </Vidrio>
    </Pressable>
  );
}

const e = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingLeft: 10, paddingRight: 14, borderRadius: 20 },
  filaFantasy: { paddingVertical: 14, paddingLeft: 14 },
  apagada: { opacity: 0.55 },
  medio: { flex: 1, minWidth: 0 },
  nombre: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, letterSpacing: -0.2 },
  detalle: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, marginTop: 2, fontVariant: ["tabular-nums"] },
  derecha: { alignItems: "flex-end" },
  puntos: { fontFamily: fuente.titulo, fontSize: 19, color: color.tinta, fontVariant: ["tabular-nums"] },
  puesto: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta2 },
  corazones: { marginTop: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 5 },
  chip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radio.pildora, backgroundColor: color.lima },
  chipAparte: { backgroundColor: "#EEF9C8" },
  chipVivo: { backgroundColor: "rgba(239, 48, 147, 0.12)" },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  elegido: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4, paddingLeft: 5, paddingRight: 10, borderRadius: radio.pildora, backgroundColor: "rgba(255,255,255,0.85)", borderWidth: 1, borderColor: color.linea },
  elegidoTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
});

/** Fantasy en Home: la liga, la edición y la jornada, con tus puntos de la edición. */
/**
 * Una liga de Fantasy en Inicio. Como en las quinielas (21 dic 2026): si está jugando, «En juego»;
 * y el contador de su próximo partido, «Empieza en» o, con otro ya en juego, «Siguiente en».
 */
export function FilaFantasy({ clave, liga, edicion, jornada, puntos, vivo, proximo, alTocar }: {
  clave: string; liga: string; edicion: string | null; jornada: string | null; puntos: number;
  vivo: boolean; proximo: string | null; alTocar: () => void;
}) {
  const ahora = useAhora();
  const falta = proximo ? Date.parse(proximo) - ahora : 0;
  const cuenta = falta > 0 ? restante(falta) : null;
  return (
    <Pressable onPress={alTocar} accessibilityRole="button" testID={`fantasy-${clave}`}>
      <Vidrio style={[e.fila, e.filaFantasy]}>
        <View style={e.medio}>
          <Text style={e.nombre} numberOfLines={1}>{liga}</Text>
          <Text style={e.detalle} numberOfLines={1}>{[edicion, jornada ?? t.home.sinJornada].filter(Boolean).join(" · ")}</Text>
          {vivo || cuenta ? (
            <View style={e.chips}>
              {vivo ? <View style={[e.chip, e.chipVivo]} testID={`fantasy-vivo-${clave}`}><EnVivo minuto={null} /></View> : null}
              {cuenta ? <View style={e.chip}><Text style={e.chipTexto} numberOfLines={1}>{vivo ? t.home.siguienteEn : t.home.empiezaEn} {cuenta}</Text></View> : null}
            </View>
          ) : null}
        </View>
        <View style={e.derecha}>
          <Text style={e.puntos}>{puntos}</Text>
          <Text style={e.puesto}>{t.home.pts}</Text>
        </View>
      </Vidrio>
    </Pressable>
  );
}
