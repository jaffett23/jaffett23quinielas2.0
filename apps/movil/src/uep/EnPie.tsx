/**
 * Quién sigue en pie en tu país, y tu temporada jornada por jornada. La
 * elección ajena solo aparece cuando su partido ya empezó: antes, un candado
 * con el día en que juega.
 */
import { marchaEleccion } from "@jaffett23/reglas";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { textoDiaCorto, textoHora } from "@/liga/fechas";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { useNombre } from "@/persona/datos";
import { Cara } from "@/persona/Persona";
import { Blobatar } from "@/ui/Blobatar";
import { Corazones } from "@/ui/Corazones";
import { Prenda } from "@/ui/Prenda";
import { Vidrio } from "@/ui/Vidrio";
import type { FilaEnPie, PasoHistorial } from "./datos";

/** «Jornada 14» → «J14», «Semana 12» → «S12». */
const corta = (nombre: string) => nombre.match(/^(\S)\S*\s+(\d+)$/)?.slice(1).join("") ?? nombre.slice(0, 3);

const TONO_MARCHA = { va_ganando: color.verde, gano: color.verde, en_riesgo: color.rojo, fallo: color.rojo, por_jugar: color.tinta3, anulada: color.tinta3 } as const;

function Candado() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
      <Rect x={5} y={11} width={14} height={9} rx={3} stroke={color.tinta3} strokeWidth={2} />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3" stroke={color.tinta3} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function Eleccion({ f, deporte }: { f: FilaEnPie; deporte: string }) {
  if (f.vidas === 0) return <Text style={e.oculta}>{t.uep.fuera}</Text>;
  if (!f.eligio) return <Text style={e.oculta}>{t.uep.sinElegir}</Text>;
  if (!f.equipo) return <View style={e.eleccion}><Candado /><Text style={e.oculta}>{f.juega_en ? textoDiaCorto(f.juega_en) : ""}</Text></View>;
  const marcha = marchaEleccion({ estatus: f.estatus ?? "programado", mios: f.mios, suyos: f.suyos });
  return (
    <View style={e.eleccion}>
      <Prenda deporte={deporte} c1={f.equipo_c1} c2={f.equipo_c2} patron={f.equipo_patron} tamano={16} />
      <Text style={e.abrev}>{f.equipo}</Text>
      {marcha !== "por_jugar" ? <View style={[e.marcha, { backgroundColor: TONO_MARCHA[marcha] }]} /> : null}
    </View>
  );
}

export function EnPie({ filas, cargando, deporte, base }: { filas: FilaEnPie[] | undefined; cargando: boolean; deporte: string; base?: number }) {
  if (cargando) return <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />;
  const todas = filas ?? [];
  const oficiales = todas.filter((f) => f.oficial), espectadores = todas.filter((f) => !f.oficial);
  // Dos listas: los oficiales, con puesto y podio, y aparte quienes entraron con la edición empezada.
  return (
    <View style={e.grupos}>
      {oficiales.length > 0 ? <Grupo lista={oficiales} deporte={deporte} base={base} /> : espectadores.length === 0 ? <Text style={e.vacio}>{t.uep.sinOficiales}</Text> : null}
      {espectadores.length > 0 ? (
        <>
          <View style={e.rotulo}><Text style={e.rotuloTexto}>{t.uep.espectadores}</Text><Text style={e.oculta}>{t.uep.sinPodio}</Text></View>
          <Grupo lista={espectadores} deporte={deporte} base={base} sinPuesto />
        </>
      ) : null}
    </View>
  );
}

function Grupo({ lista, deporte, sinPuesto, base }: { lista: FilaEnPie[]; deporte: string; sinPuesto?: boolean; base?: number }) {
  const nombre = useNombre();
  return (
    <Vidrio style={e.lista}>
      {lista.map((f, i) => (
        <View key={f.usuario} style={[e.fila, f.soy_yo && e.yo, i > 0 && !f.soy_yo && !lista[i - 1]!.soy_yo && e.linea, f.vidas === 0 && e.caido]} testID={f.soy_yo ? "uep-yo" : undefined}>
          <Text style={[e.puesto, f.soy_yo && e.textoYo]}>{sinPuesto ? "" : f.puesto}</Text>
          <Cara usuario={f.usuario} semilla={f.semilla} esIa={f.es_ia} tamano={24} />
          <View style={e.quien}>
            <View style={e.nombreFila}>
              <Text style={[e.nombre, f.soy_yo && e.textoYo]} numberOfLines={1}>{nombre(f.usuario)}</Text>
              {f.es_ia ? <View style={e.ia}><Text style={e.iaTexto}>IA</Text></View> : null}
            </View>
            {!f.oficial && f.desde ? <Text style={e.desde} accessibilityLabel={`${t.uep.desdeLa} ${f.desde}`} testID="uep-desde">{corta(f.desde)}</Text> : null}
          </View>
          <Eleccion f={f} deporte={deporte} />
          <Corazones vidas={f.vidas} compradas={f.compradas} base={base} tamano={11} />
        </View>
      ))}
    </Vidrio>
  );
}

export function Historial({ pasos, deporte }: { pasos: PasoHistorial[]; deporte: string }) {
  if (pasos.length === 0) return <Text style={e.vacio}>{t.uep.sinHistorial}</Text>;
  return (
    <Vidrio style={e.lista}>
      {pasos.map((h, i) => {
        const marcha = marchaEleccion(h);
        const res = marcha === "gano" ? t.uep.gano : marcha === "fallo" ? t.uep.menosUna : marcha === "anulada" ? t.uep.anuladaCorta : marcha === "por_jugar" ? t.uep.elegido : (h.minuto ?? t.liga.enJuego);
        return (
          <View key={`${h.jornada}-${h.equipo.id}-${i}`} style={[e.fila, i > 0 && e.linea]}>
            <Text style={e.jornada}>{corta(h.jornada_nombre)}</Text>
            <Prenda deporte={deporte} c1={h.equipo.c1} c2={h.equipo.c2} patron={h.equipo.patron} tamano={20} />
            <View style={e.nombreCaja}>
              <Text style={e.nombre} numberOfLines={1}>{h.equipo.nombre} <Text style={e.oculta}>{h.local ? t.uep.vs : t.uep.en} {h.rival}</Text></Text>
            </View>
            <Text style={e.marcador}>{h.mios != null && h.estatus !== "programado" ? `${h.mios}–${h.suyos}` : textoHora(h.inicia_en)}</Text>
            <View style={[e.res, (marcha === "fallo" || marcha === "en_riesgo") && e.resMal, (marcha === "gano" || marcha === "va_ganando") && e.resBien]}>
              <Text style={[e.resTexto, (marcha === "fallo" || marcha === "en_riesgo") && e.resTextoMal, (marcha === "gano" || marcha === "va_ganando") && e.resTextoBien]}>{res}</Text>
            </View>
          </View>
        );
      })}
    </Vidrio>
  );
}

const e = StyleSheet.create({
  grupos: { gap: 10 },
  rotulo: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 6, paddingTop: 4 },
  rotuloTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  lista: { paddingVertical: 6, paddingHorizontal: 4, borderRadius: 20 },
  fila: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7, paddingHorizontal: 8 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  yo: { backgroundColor: "#FDEAF4", borderRadius: 12 },
  caido: { opacity: 0.55 },
  textoYo: { color: color.magentaTinta, fontFamily: fuente.textoNegro },
  puesto: { width: 22, textAlign: "right", fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  nombreCaja: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 6 },
  quien: { flex: 1, minWidth: 0 },
  nombreFila: { flexDirection: "row", alignItems: "center", gap: 6 },
  desde: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.azulTinta, fontVariant: ["tabular-nums"] },
  nombre: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta, flexShrink: 1 },
  ia: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, backgroundColor: color.lima },
  iaTexto: { fontFamily: fuente.textoNegro, fontSize: 9, letterSpacing: 0.5, color: color.limaTinta },
  eleccion: { flexDirection: "row", alignItems: "center", gap: 4, minWidth: 58 },
  abrev: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta },
  marcha: { width: 7, height: 7, borderRadius: 4 },
  oculta: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta3, fontVariant: ["tabular-nums"] },
  jornada: { width: 30, fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  marcador: { fontFamily: fuente.titulo, fontSize: 14, color: color.tinta, fontVariant: ["tabular-nums"] },
  res: { minWidth: 58, alignItems: "center", paddingVertical: 2, paddingHorizontal: 7, borderRadius: 99, backgroundColor: color.velo },
  resBien: { backgroundColor: "#E3F5EA" },
  resMal: { backgroundColor: "#FDE7E8" },
  resTexto: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: color.tinta2 },
  resTextoBien: { color: color.verde },
  resTextoMal: { color: color.rojoTinta },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
});
