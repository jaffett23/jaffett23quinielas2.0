/**
 * 3A · Medidor: «Qué necesita tu equipo». Un anillo con hoy y las dos ramas de
 * su partido de la semana; abajo, los tres resultados ajenos que más le ayudan.
 * Todo sale de las 10,000 temporadas del servidor (queNecesita, en reglas).
 */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { indicesDeSemana, porcentajeTexto, queNecesita, type DatosSimulador } from "@jaffett23/reglas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Vidrio } from "@/ui/Vidrio";
import { Casco, type Equipos } from "./Piezas";

const R = 58, L = 2 * Math.PI * R;

function Arco({ p, tono, grueso = 12 }: { p: number; tono: string; grueso?: number }) {
  return <Circle cx={75} cy={75} r={R} fill="none" stroke={tono} strokeWidth={grueso} strokeLinecap="round" strokeDasharray={`${L * Math.max(0.001, p)} ${L}`} transform="rotate(-90 75 75)" />;
}

export function Medidor({ datos, equipos, equipo, semana }: { datos: DatosSimulador; equipos: Equipos; equipo: string; semana: number }) {
  const hoy = datos.equipos[equipo]?.playoffs ?? 0;
  const { propio, ayudas } = queNecesita(datos, equipo, indicesDeSemana(datos.pendientes, semana));
  const eq = equipos[equipo];
  return (
    <Vidrio style={e.caja}>
      <View style={e.cabeza}>
        <Casco e={eq} tamano={30} />
        <Text style={e.nombre} numberOfLines={1}>{eq?.nombre ?? equipo}</Text>
        <Text style={e.semana}>{t.simulador.semanaLarga(semana)}</Text>
      </View>
      <View style={e.anillo} accessibilityLabel={`${t.simulador.hoy} ${porcentajeTexto(hoy)}`}>
        <Svg width={150} height={150} viewBox="0 0 150 150">
          <Circle cx={75} cy={75} r={R} fill="none" stroke={color.velo} strokeWidth={12} />
          {propio ? <Arco p={propio.con} tono="rgba(24,160,88,0.28)" /> : null}
          <Arco p={hoy} tono={color.magenta} />
          {propio ? <Arco p={propio.sin} tono={color.rojo} grueso={4} /> : null}
        </Svg>
        <Text style={e.cifra}>{porcentajeTexto(hoy)}</Text>
      </View>
      {propio ? (
        <View style={e.ramas}>
          <View style={e.rama}><Text style={e.ramaTexto} numberOfLines={1}>{t.simulador.siGana(equipos[propio.pierde]?.corto ?? "")}</Text><Text style={[e.ramaCifra, { color: color.verde }]}>{porcentajeTexto(propio.con)}</Text></View>
          <View style={e.rama}><Text style={e.ramaTexto}>{t.simulador.siPierde}</Text><Text style={[e.ramaCifra, { color: color.rojo }]}>{porcentajeTexto(propio.sin)}</Text></View>
        </View>
      ) : null}
      {ayudas.length ? <Text style={e.rotulo}>{t.simulador.teAyudan}</Text> : null}
      {ayudas.slice(0, 3).map((a) => (
        <View key={a.partido} style={e.ayuda}>
          <Casco e={equipos[a.gana]} tamano={26} />
          <View style={{ flex: 1 }}>
            <Text style={e.ayudaTexto}>{t.simulador.sobre(equipos[a.gana]?.corto ?? "", equipos[a.pierde]?.corto ?? "")}</Text>
            <Text style={e.ayudaSub}>{t.simulador.enVezDe(porcentajeTexto(a.con), porcentajeTexto(a.sin))}</Text>
          </View>
          <Text style={e.delta}>+{Math.max(1, Math.round((a.con - a.sin) * 100))}</Text>
        </View>
      ))}
    </Vidrio>
  );
}

const e = StyleSheet.create({
  caja: { borderRadius: radio.tarjeta, padding: 16 },
  cabeza: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  nombre: { flex: 1, fontFamily: fuente.titulo, fontSize: 18, color: color.tinta },
  semana: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  anillo: { width: 150, height: 150, alignSelf: "center", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  cifra: { position: "absolute", fontFamily: fuente.titulo, fontSize: 40, color: color.tinta, fontVariant: ["tabular-nums"] },
  ramas: { flexDirection: "row", gap: 8, marginTop: 6 },
  rama: { flex: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "rgba(255,255,255,0.8)", borderWidth: 1, borderColor: color.linea },
  ramaTexto: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  ramaCifra: { fontFamily: fuente.titulo, fontSize: 26, marginTop: 2, fontVariant: ["tabular-nums"] },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta, marginTop: 16, marginBottom: 2, marginHorizontal: 4 },
  ayuda: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: color.linea },
  ayudaTexto: { fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta },
  ayudaSub: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta3 },
  delta: { fontFamily: fuente.titulo, fontSize: 15, color: color.verde },
});
