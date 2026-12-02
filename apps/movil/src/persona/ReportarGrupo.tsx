/** Reportar un grupo: el «⋯» de su portada abre esta hoja. Tres motivos (el nombre, la imagen u otro); «Otro» se explica. */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Hoja } from "@/grupos/Piezas";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { errorDeReporte, MOTIVOS_GRUPO, type MotivoGrupo, useReportarGrupo } from "./datos";
import { Detalle, detalleVale, Motivos } from "./Persona";

export function ReportarGrupo({ grupo, nombre, claro }: { grupo: string; nombre: string; claro?: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const [motivo, setMotivo] = useState<MotivoGrupo | null>(null);
  const [detalle, setDetalle] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const reportar = useReportarGrupo();
  const cerrar = () => { setAbierta(false); setMotivo(null); setDetalle(""); setAviso(null); setEnviado(false); };
  return (
    <>
      <Pressable onPress={() => setAbierta(true)} hitSlop={10} style={[e.puntos, claro && e.puntosClaro]} accessibilityRole="button" accessibilityLabel={`${t.persona.masOpciones}: ${t.persona.reportarGrupo}`} testID="grupo-mas">
        <Svg width={20} height={20} viewBox="0 0 24 24"><Circle cx={5} cy={12} r={1.9} fill={claro ? "#fff" : color.tinta2} /><Circle cx={12} cy={12} r={1.9} fill={claro ? "#fff" : color.tinta2} /><Circle cx={19} cy={12} r={1.9} fill={claro ? "#fff" : color.tinta2} /></Svg>
      </Pressable>
      <Hoja visible={abierta} alCerrar={cerrar} testID="hoja-reportar-grupo">
        {enviado ? (
          <>
            <Text style={e.titulo}>{t.persona.enviadoTitulo}</Text>
            <Text style={e.nota} testID="reporte-enviado">{t.persona.enviado}</Text>
            <Boton papel="oscuro" texto={t.persona.cerrar} alPulsar={cerrar} testID="reporte-cerrar" />
          </>
        ) : (
          <>
            <Text style={e.titulo}>{t.persona.reportarGrupo}</Text>
            <Text style={e.nota} numberOfLines={1}>{nombre}</Text>
            <Motivos lista={MOTIVOS_GRUPO} valor={motivo} alElegir={(m) => { setMotivo(m); setAviso(null); }} nombres={t.persona.motivo} />
            <Detalle valor={detalle} alCambiar={setDetalle} obligatorio={motivo === "otro"} />
            <Text style={e.nota}>{t.persona.notaReporte}</Text>
            {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="reporte-error">{aviso}</Text> : null}
            <View style={e.renglon}>
              <View style={e.mitad}><Boton papel="claro" texto={t.persona.cancelar} alPulsar={cerrar} /></View>
              <View style={e.mitad}>
                <Boton papel="oscuro" texto={t.persona.enviar} deshabilitado={!motivo || !detalleVale(motivo, detalle)} ocupado={reportar.isPending} testID="reporte-enviar"
                  alPulsar={() => motivo && reportar.mutate({ grupo, motivo, detalle: detalle.trim() }, { onSuccess: () => setEnviado(true), onError: (err) => setAviso(errorDeReporte(err)) })} />
              </View>
            </View>
          </>
        )}
      </Hoja>
    </>
  );
}

const e = StyleSheet.create({
  puntos: { width: 32, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 16 },
  puntosClaro: { backgroundColor: "rgba(12,11,18,0.42)" },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.3 },
  nota: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, lineHeight: 18 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8 },
  mitad: { flex: 1, minWidth: 0 },
});
