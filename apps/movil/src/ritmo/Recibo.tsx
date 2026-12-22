/**
 * El recibo del primer resultado y su lugar (artefacto 89, D9 · A y luego C).
 *   Recibo → el marcador, lo que dijo y de dónde salió cada punto, con su propio partido.
 *   Lugar  → su puesto en el país en ESA jornada, quién va cerca y el mismo partido contra Pronos.
 */
import { vecinos } from "@jaffett23/reglas";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useReducedMotion, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/datos";
import { useTabla } from "@/liga/datos";
import { useNombre } from "@/persona/datos";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente, gelatina, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar } from "@/ui/Blobatar";
import { Boton } from "@/ui/Boton";
import { Luces } from "@/ui/Luces";
import { Prenda } from "@/ui/Prenda";
import { Vidrio } from "@/ui/Vidrio";
import type { Resultado } from "./datos";

export function Recibo({ r, alCerrar }: { r: Resultado; alCerrar: () => void }) {
  const margen = useSafeAreaInsets();
  const [lugar, setLugar] = useState(false);
  return (
    <Modal visible animationType="slide" onRequestClose={alCerrar} statusBarTranslucent>
      <View style={e.pantalla} testID={lugar ? "ritmo-lugar" : "ritmo-recibo"}>
        <Luces />
        <ScrollView contentContainerStyle={[e.contenido, { paddingTop: margen.top + 28, paddingBottom: margen.bottom + 20 }]} showsVerticalScrollIndicator={false}>
          <View style={e.columna}>
            {lugar ? <Lugar r={r} /> : <Cuenta r={r} />}
            <View style={e.empuja} />
            {lugar ? <Boton texto={t.campeones.listo} alPulsar={alCerrar} testID="lugar-listo" /> : <Boton texto={t.ritmo.verLugar} alPulsar={() => setLugar(true)} testID="ver-lugar" />}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Cuenta({ r }: { r: Resultado }) {
  const quieto = useReducedMotion();
  const gano = r.goles_local === r.goles_visitante
    ? (r.penales ? `${t.ritmo.enPenales} ${r.penales === "local" ? r.local : r.visitante}` : t.liga.empate)
    : `${t.ritmo.gano} ${r.goles_local > r.goles_visitante ? r.local : r.visitante}`;
  const puso = (dijo: number, fueron: number) => (dijo === fueron ? `${dijo}` : `${t.ritmo.dijiste.toLowerCase()} ${dijo}, ${t.ritmo.fueron} ${fueron}`);
  return (
    <>
      <Text style={[e.nota, e.centro]}>{t.liga.final}</Text>
      <View style={e.marcador}>
        <Equipo r={r} lado="local" />
        <Text style={e.real}>{r.goles_local}–{r.goles_visitante}</Text>
        <Equipo r={r} lado="visitante" />
      </View>
      <Vidrio style={e.papel}>
        <View style={e.renglon}><Text style={[e.fuerte, e.flexible]}>{t.ritmo.dijiste}</Text><Text style={e.dije}>{r.mi_local}–{r.mi_visitante}</Text></View>
        <Renglon rotulo={r.local} nota={puso(r.mi_local, r.goles_local)} suma={r.pts_local} />
        <Renglon rotulo={r.visitante} nota={puso(r.mi_visitante, r.goles_visitante)} suma={r.pts_visitante} />
        <Renglon rotulo={t.liga.resultado} nota={gano} suma={r.pts_resultado} />
      </Vidrio>
      <View style={e.empuja} />
      <Animated.View style={e.total} entering={quieto ? undefined : ZoomIn.delay(250).springify().damping(gelatina.damping).stiffness(gelatina.stiffness)}>
        <Text style={e.gigante} testID="recibo-total">{r.total > 0 ? `+${r.total}` : "0"}</Text>
        <Text style={e.fuerte}>{t.ritmo.deTres}</Text>
      </Animated.View>
    </>
  );
}

function Equipo({ r, lado }: { r: Resultado; lado: "local" | "visitante" }) {
  const l = lado === "local";
  return (
    <View style={e.equipo}>
      <Prenda deporte={r.deporte} c1={l ? r.local_color1 : r.visitante_color1} c2={l ? r.local_color2 : r.visitante_color2} patron={l ? r.local_patron : r.visitante_patron} tamano={52} />
      <Text style={[e.fuerte, e.centro]} numberOfLines={2}>{l ? r.local : r.visitante}</Text>
    </View>
  );
}

function Renglon({ rotulo, nota, suma }: { rotulo: string; nota: string; suma: number }) {
  return (
    <View style={[e.renglon, e.raya]}>
      <View style={e.flexible}><Text style={e.rotulo}>{rotulo}</Text><Text style={e.nota}>{nota}</Text></View>
      <View style={[e.suma, suma > 0 && e.sumaSi]}><Text style={[e.sumaTexto, suma > 0 && e.sumaTextoSi]}>{suma > 0 ? `+${suma}` : "0"}</Text></View>
    </View>
  );
}

function Lugar({ r }: { r: Resultado }) {
  const quieto = useReducedMotion();
  const nombre = useNombre();
  const { perfil } = useSesion();
  const tabla = useTabla(r.liga, r.jornada_id, "pais", "jornada", true);
  // La misma lista del registro (ui/SelectorPais), con su misma llave.
  const paises = useQuery({
    queryKey: ["paises"], staleTime: Infinity,
    queryFn: async (): Promise<{ codigo: string; nombre: string }[]> => {
      const { data, error } = await supabase.from("paises").select("codigo, nombre").eq("activo", true).order("nombre");
      if (error) throw error;
      return data ?? [];
    },
  });
  const pais = paises.data?.find((p) => p.codigo === perfil?.pais_codigo)?.nombre;
  const yo = tabla.data?.find((f) => f.soy_yo);
  return (
    <Animated.View entering={quieto ? undefined : FadeIn.duration(220)} style={e.lugar}>
      {tabla.isPending ? <ActivityIndicator color={color.magenta} style={{ marginTop: 60 }} /> : yo ? (
        <>
          <View style={e.cabeza}>
            <Text style={e.gigante} testID="lugar-puesto">{yo.puesto}.º</Text>
            <View style={e.flexible}><Text style={e.enPais}>{pais ? `${t.ritmo.en} ${pais}` : t.liga.pais}</Text><Text style={e.nota}>{r.liga_nombre} · {r.jornada}</Text></View>
          </View>
          <Vidrio style={e.tabla}>
            {vecinos(tabla.data ?? []).map((f) => (
              <View key={f.usuario_id} style={[e.fila, f.soy_yo && e.filaYo]}>
                <Text style={[e.puesto, f.soy_yo && e.tintaYo]}>{f.puesto}</Text>
                <Blobatar usuario={f.usuario} semilla={f.semilla} esIa={f.es_ia} tamano={32} />
                <Text style={[e.rotulo, e.flexible, f.soy_yo && e.tintaYo]} numberOfLines={1}>{nombre(f.usuario)}</Text>
                <Text style={[e.cifra, f.soy_yo && e.tintaYo]}>{f.jornada}</Text>
              </View>
            ))}
          </Vidrio>
        </>
      ) : <Text style={e.nota}>{t.aviso.sinConexion}</Text>}
      {r.pronos != null ? (
        <Vidrio style={e.duelo}>
          <Blobatar usuario="Pronos" semilla={null} esIa tamano={42} />
          <View style={e.flexible}><Text style={e.fuerte}>{t.ritmo.contraPronos}</Text><Text style={e.nota} numberOfLines={1}>{r.local} – {r.visitante}</Text></View>
          <Text style={e.dije} testID="lugar-duelo">{r.total}–{r.pronos}</Text>
        </Vidrio>
      ) : null}
    </Animated.View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { flexGrow: 1, paddingHorizontal: 16, alignItems: "center" },
  columna: { flexGrow: 1, width: "100%", maxWidth: 520 },
  empuja: { flexGrow: 1, minHeight: 20 },
  centro: { textAlign: "center" },
  flexible: { flex: 1, minWidth: 0 },
  nota: { fontFamily: fuente.texto, fontSize: 13, lineHeight: 18, color: color.tinta2, fontVariant: ["tabular-nums"] },
  fuerte: { fontFamily: fuente.titulo, fontSize: 17, lineHeight: 22, color: color.tinta, letterSpacing: -0.3 },
  marcador: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginTop: 12, marginBottom: 18 },
  equipo: { flex: 1, minWidth: 0, alignItems: "center", gap: 6 },
  real: { fontFamily: fuente.titulo, fontSize: 46, lineHeight: 54, color: color.tinta, letterSpacing: -1.5, fontVariant: ["tabular-nums"] },
  papel: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: radio.tarjeta },
  renglon: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58 },
  raya: { borderTopWidth: 1, borderTopColor: color.linea },
  rotulo: { fontFamily: fuente.textoFuerte, fontSize: 15, color: color.tinta },
  dije: { fontFamily: fuente.titulo, fontSize: 26, color: color.tinta, letterSpacing: -0.6, fontVariant: ["tabular-nums"] },
  suma: { minWidth: 46, paddingVertical: 5, paddingHorizontal: 10, borderRadius: radio.pildora, alignItems: "center", backgroundColor: color.velo },
  sumaSi: { backgroundColor: color.lima },
  sumaTexto: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.tinta2 },
  sumaTextoSi: { color: color.limaTinta },
  total: { alignItems: "center" },
  gigante: { fontFamily: fuente.titulo, fontSize: 78, lineHeight: 86, color: color.magentaTinta, letterSpacing: -3, fontVariant: ["tabular-nums"] },
  lugar: { gap: 14 },
  cabeza: { flexDirection: "row", alignItems: "center", gap: 14 },
  enPais: { fontFamily: fuente.titulo, fontSize: 22, lineHeight: 27, color: color.tinta, letterSpacing: -0.4 },
  tabla: { padding: 8, borderRadius: radio.tarjeta },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, paddingHorizontal: 12, borderRadius: 16 },
  filaYo: { backgroundColor: color.lima },
  tintaYo: { color: color.limaTinta },
  puesto: { minWidth: 24, fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta2, fontVariant: ["tabular-nums"] },
  cifra: { fontFamily: fuente.titulo, fontSize: 18, color: color.tinta, fontVariant: ["tabular-nums"] },
  duelo: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radio.tarjeta },
});
