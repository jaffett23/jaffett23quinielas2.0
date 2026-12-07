/**
 * La ficha de un partido: una hoja flotante sobre la jornada. Tu marcador y lo
 * que vale, cómo llegan los dos equipos y, desde que empieza, lo que pusieron
 * Pronos y tus amigos. Postgres decide cuándo se abren los marcadores ajenos.
 */
import { calificar } from "@jaffett23/reglas";
import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { SlideInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { useNombre } from "@/persona/datos";
import { Cara } from "@/persona/Persona";
import { Blobatar } from "@/ui/Blobatar";
import { Cierre } from "@/ui/Cierre";
import { Prenda } from "@/ui/Prenda";
import { Puntos } from "@/ui/Puntos";
import { Segmento } from "@/ui/Segmento";
import { useAhora } from "@/ui/reloj";
import { CasillaCampo, CasillaFija } from "./Casilla";
import { abierto, type LadoFicha, type Partido, useDetalle, useFicha } from "./datos";
import { Alineaciones, Anotaciones, Datos, Estadisticas, Eventos, Previos, Vacio } from "./DetallePartido";
import { LideresJuego, Mejores, Previa } from "./Previa";
import { EnVivo } from "./EnVivo";
import { textoDia, textoHora } from "./fechas";
import { useMarcador } from "./usoMarcador";

type Pestana = "tuya" | "partido" | "alineaciones";
type Props = { partido: Partido | null; deporte: string; max: number; guardar: (v: { partido: number; local: number; visitante: number }) => void; alCerrar: () => void; inicial?: Pestana; razonPronos?: string | null };

export function FichaPartido({ partido, deporte, max, guardar, alCerrar, inicial, razonPronos }: Props) {
  const margen = useSafeAreaInsets();
  const quieto = useReducedMotion();
  return (
    <Modal visible={partido != null} transparent animationType="fade" onRequestClose={alCerrar} statusBarTranslucent>
      <View style={e.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={alCerrar} accessibilityRole="button" accessibilityLabel={t.liga.cerrarFicha} testID="ficha-fondo" />
        {partido && (
          <Animated.View entering={quieto ? undefined : SlideInDown.springify().damping(18).stiffness(170)} style={[e.hoja, { marginBottom: margen.bottom + 12 }]} testID="ficha">
            <View style={e.asa} />
            <Cuerpo key={partido.partido_id} p={partido} deporte={deporte} max={max} guardar={guardar} inicial={inicial} razonPronos={razonPronos} />
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

function Cuerpo({ p, deporte, max, guardar, inicial, razonPronos }: { p: Partido; deporte: string; max: number; guardar: Props["guardar"]; inicial?: Pestana; razonPronos?: string | null }) {
  const ahora = useAhora();
  const nombre = useNombre();
  const ficha = useFicha(p.partido_id);
  const seEscribe = abierto(p, ahora);
  // Sin empezar, la ficha abre en la previa; ya empezado, en tu marcador (7 de diciembre de 2026).
  const [pestana, setPestana] = useState<Pestana>(() => inicial ?? (seEscribe ? "partido" : "tuya"));
  const m = useMarcador(p, max, guardar);
  const vivo = p.estatus === "en_curso", final = p.estatus === "final";
  const detalle = useDetalle(p.partido_id, vivo);
  const conMarcador = (vivo || final) && p.goles_local != null && p.goles_visitante != null;
  const tengo = p.mi_local != null && p.mi_visitante != null;
  const d = conMarcador && tengo ? calificar(p.goles_local!, p.goles_visitante!, p.mi_local!, p.mi_visitante!, p.penales) : null;
  const f = ficha.data;
  const esFutbol = deporte === "futbol";

  const equipo = (nombre: string, c1: string | null, c2: string | null, patron: string | null, lado?: LadoFicha) => (
    <View style={e.equipo}>
      <Prenda deporte={deporte} c1={c1} c2={c2} patron={patron} tamano={46} />
      <Text style={e.equipoNombre} numberOfLines={2}>{nombre}</Text>
      {lado ? <Text style={e.tenue}>{esFutbol && lado.puesto ? `${lado.puesto}.º` : `${lado.g}-${lado.p}${lado.e ? `-${lado.e}` : ""}`}</Text> : null}
    </View>
  );
  const punto = (ok: number, rotulo: string) => (
    <View style={[e.punto, ok === 1 && e.puntoSi]}>
      <Text style={[e.puntoCifra, ok === 1 && e.puntoCifraSi]}>{ok === 1 ? "+1" : final ? "0" : "·"}</Text>
      <Text style={[e.puntoRotulo, ok === 1 && e.puntoCifraSi]} numberOfLines={1}>{rotulo}</Text>
    </View>
  );
  const racha = (nombre: string, forma: string) => (
    <View style={e.rachaFila}>
      <Text style={e.rachaNombre} numberOfLines={1}>{nombre}</Text>
      <View style={e.racha}>
        {forma.split("").map((x, i) => (
          <View key={i} style={[e.ficha, { backgroundColor: x === "G" ? color.verde : x === "P" ? color.rojo : color.tinta3 }]}>
            <Text style={e.fichaTexto}>{x === "G" ? t.liga.g : x === "P" ? t.liga.p : t.liga.e}</Text>
          </View>
        ))}
      </View>
    </View>
  );
  const otros = f && Array.isArray(f.otros) ? f.otros : null;
  const llenaron = f && f.otros && !Array.isArray(f.otros) ? f.otros.llenaron : 0;
  const votos = f?.reparto ? f.reparto.local + f.reparto.empate + f.reparto.visitante : 0;
  const tramo = (n: number, fondo: string) => (n > 0 ? <View style={{ flex: n, backgroundColor: fondo }} /> : null);
  // Cada color lleva su nombre y su cifra al lado: un tramo de 0 % no se dibuja y la barra sola engañaría.
  const leyenda = (n: number, fondo: string, rotulo: string) => (
    <View style={e.leyenda}><View style={[e.leyendaPunto, { backgroundColor: fondo }]} /><Text style={e.tenue}>{rotulo} <Text style={e.leyendaCifra}>{Math.round((n / votos) * 100)}%</Text></Text></View>
  );

  const d2 = detalle.data;
  const hayPartido = !!d2 && ((d2.eventos?.length ?? 0) > 0 || (d2.estadisticas?.length ?? 0) > 0 || (d2.anotaciones?.length ?? 0) > 0 || (d2.datos?.length ?? 0) > 0);
  const cargando = <ActivityIndicator color={color.magenta} style={{ marginVertical: 18 }} />;
  const sinRed = <Text style={e.tenue}>{t.aviso.sinConexion}</Text>;
  const pestanas: [Pestana, string][] = [["tuya", t.liga.pestanaTuya], ["partido", seEscribe ? t.liga.pestanaPrevia : t.liga.pestanaPartido]];
  if (esFutbol) pestanas.push(["alineaciones", t.liga.alineaciones]);

  return (
    <>
      <View style={e.cabeza}>
      <View style={e.duelo}>
          {equipo(p.local_nombre, p.local_color1, p.local_color2, p.local_patron, f?.equipos.local)}
          <View style={e.centro}>
            {conMarcador ? <Text style={e.marcador}>{p.goles_local}–{p.goles_visitante}</Text> : <Text style={e.hora}>{textoHora(p.inicia_en)}</Text>}
            {vivo ? <EnVivo minuto={p.minuto} /> : <Text style={e.tenue}>{final ? t.liga.final : p.estatus === "cancelado" ? t.liga.cancelado : p.estatus === "pospuesto" ? t.liga.pospuesto : textoDia(p.inicia_en)}</Text>}
          </View>
          {equipo(p.visitante_nombre, p.visitante_color1, p.visitante_color2, p.visitante_patron, f?.equipos.visitante)}
        </View>

        <Segmento<Pestana> opciones={pestanas} valor={pestana} alCambiar={setPestana} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={e.cuerpo} keyboardShouldPersistTaps="handled">
        {pestana === "tuya" ? (
          <>
            <View style={e.bloque}>
              <View style={e.titulo}>
                <Text style={e.rotulo}>{t.liga.tuMarcador}</Text>
                {seEscribe ? <Cierre hasta={p.inicia_en} /> : d ? <Puntos puntos={p.puntos ?? d.total} provisional={vivo} /> : null}
              </View>
              <View style={e.tuyo}>
                <Prenda deporte={deporte} c1={p.local_color1} c2={p.local_color2} patron={p.local_patron} tamano={22} />
                {seEscribe
                  ? <CasillaCampo tamano="grande" valor={m.local} alCambiar={m.cambiarLocal} digitos={m.digitos} etiqueta={p.local_nombre} alTerminar={() => m.campoVisitante.current?.focus()} testID="ficha-local" />
                  : <CasillaFija tamano="grande" valor={p.mi_local} tipo="mia" />}
                <Text style={e.guion}>–</Text>
                {seEscribe
                  ? <CasillaCampo ref={m.campoVisitante} tamano="grande" valor={m.visitante} alCambiar={m.cambiarVisitante} digitos={m.digitos} etiqueta={p.visitante_nombre} testID="ficha-visitante" />
                  : <CasillaFija tamano="grande" valor={p.mi_visitante} tipo="mia" />}
                <Prenda deporte={deporte} c1={p.visitante_color1} c2={p.visitante_color2} patron={p.visitante_patron} tamano={22} />
              </View>
              {d ? (
                <View style={e.puntos}>
                  {punto(d.local, `${esFutbol ? t.liga.goles : t.liga.puntos} ${p.local}`)}
                  {punto(d.resultado, t.liga.resultado)}
                  {punto(d.visitante, `${esFutbol ? t.liga.goles : t.liga.puntos} ${p.visitante}`)}
                </View>
              ) : null}
            </View>

            {ficha.isPending ? cargando : f ? (
              <>
                <View style={e.bloque}>
                  <View style={e.titulo}><Text style={e.rotulo}>{t.liga.pronosYAmigos}</Text></View>
                  {!f.cerrado ? (
                    <View style={e.candado}>
                      <Svg width={15} height={15} viewBox="0 0 24 24" fill="none"><Rect x={5} y={11} width={14} height={9} rx={3} stroke={color.tinta2} strokeWidth={1.8} /><Path d="M8 11V8a4 4 0 0 1 8 0v3" stroke={color.tinta2} strokeWidth={1.8} strokeLinecap="round" /></Svg>
                      <Text style={e.candadoTexto}>{llenaron > 0 ? `${t.liga.yaLlenaron} ${llenaron}. ` : ""}{t.liga.seAbren} {textoDia(p.inicia_en)}, {textoHora(p.inicia_en)}.</Text>
                    </View>
                  ) : otros && otros.length > 0 ? (
                    <View>
                      {otros.map((o, i) => (
                        <View key={o.usuario} style={[e.otro, i > 0 && e.otroLinea]}>
                          <Cara usuario={o.usuario} semilla={o.semilla} esIa={o.es_ia} tamano={24} />
                          <Text style={e.otroNombre} numberOfLines={1}>{nombre(o.usuario)}</Text>
                          {o.es_ia ? <View style={e.ia}><Text style={e.iaTexto}>IA</Text></View> : null}
                          <View style={{ flex: 1 }} />
                          <Text style={e.otroMarcador}>{o.local}–{o.visitante}</Text>
                          {conMarcador ? <Puntos puntos={o.puntos ?? calificar(p.goles_local!, p.goles_visitante!, o.local, o.visitante, p.penales).total} provisional={vivo} /> : null}
                        </View>
                      ))}
                    </View>
                  ) : <Text style={e.tenue}>{t.liga.nadieLleno}</Text>}
                  {f.cerrado && razonPronos ? <Text style={e.razon}><Text style={e.razonFuerte}>{t.pronos.suRazon}</Text> {razonPronos}</Text> : null}
                  {f.cerrado && votos > 0 ? (
                    <>
                      <View style={e.reparto}>{tramo(f.reparto!.local, color.azul)}{tramo(f.reparto!.empate, color.tinta3)}{tramo(f.reparto!.visitante, color.magenta)}</View>
                      <View style={e.repartoPie}>{leyenda(f.reparto!.local, color.azul, p.local)}{esFutbol ? leyenda(f.reparto!.empate, color.tinta3, t.liga.empate) : null}{leyenda(f.reparto!.visitante, color.magenta, p.visitante)}</View>
                    </>
                  ) : null}
                </View>

                {f.estadio ? <Text style={e.sede}><Text style={e.sedeFuerte}>{f.estadio}</Text>{f.ciudad ? ` · ${f.ciudad}` : ""}</Text> : null}
              </>
            ) : sinRed}
          </>
        ) : pestana === "partido" ? (
          detalle.isPending || ficha.isPending ? cargando : seEscribe ? (
            // Previa: el titular con la probabilidad, el cara a cara y lo demás en desplegables.
            <Previa p={p} f={f} d={d2} deporte={deporte} />
          ) : (
            <>
              {esFutbol ? (
                <>
                  <Mejores figuras={d2?.figuras ?? []} p={p} deporte={deporte} />
                  <Eventos eventos={d2?.eventos ?? []} p={p} deporte={deporte} vivo={vivo} />
                  <Estadisticas estadisticas={d2?.estadisticas ?? []} p={p} />
                </>
              ) : (
                <>
                  <LideresJuego lideres={d2?.lideres ?? []} p={p} deporte={deporte} />
                  <Anotaciones anotaciones={d2?.anotaciones ?? []} p={p} deporte={deporte} />
                  <Datos datos={d2?.datos ?? []} p={p} />
                </>
              )}
              {!hayPartido ? <Vacio texto={vivo ? t.liga.sinDetalleAun : t.liga.sinDetalle} /> : null}
              <Previos previos={d2?.previos ?? []} p={p} />
            </>
          )
        ) : detalle.isPending ? cargando : <Alineaciones alineaciones={d2?.alineaciones} p={p} deporte={deporte} />}
      </ScrollView>
    </>
  );
}

const e = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: "rgba(12,11,18,0.32)", justifyContent: "flex-end", alignItems: "center", paddingHorizontal: 10 },
  hoja: { width: "100%", maxWidth: 500, height: "82%", maxHeight: 720, borderRadius: radio.hoja, backgroundColor: "#fff", paddingTop: 10, shadowColor: "#140A28", shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 24, overflow: "hidden" },
  asa: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: color.linea, marginBottom: 6 },
  cabeza: { paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  cuerpo: { paddingHorizontal: 16, paddingBottom: 18, gap: 14 },
  duelo: { flexDirection: "row", alignItems: "center", gap: 8 },
  equipo: { flex: 1, alignItems: "center", gap: 3 },
  equipoNombre: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, letterSpacing: -0.3, textAlign: "center", marginTop: 2 },
  centro: { alignItems: "center", gap: 3, minWidth: 84 },
  marcador: { fontFamily: fuente.titulo, fontSize: 32, color: color.tinta, letterSpacing: -1, fontVariant: ["tabular-nums"] },
  hora: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, fontVariant: ["tabular-nums"] },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  bloque: { gap: 8 },
  titulo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 22 },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3 },
  tuyo: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, padding: 10, borderRadius: 16, backgroundColor: color.velo },
  guion: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta3 },
  puntos: { flexDirection: "row", gap: 6 },
  punto: { flex: 1, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 12, backgroundColor: color.velo, alignItems: "center" },
  puntoSi: { backgroundColor: "#E1EEFC" },
  puntoCifra: { fontFamily: fuente.titulo, fontSize: 14, color: color.tinta3 },
  puntoCifraSi: { color: "#0F5FAE" },
  puntoRotulo: { fontFamily: fuente.texto, fontSize: 10.5, color: color.tinta2 },
  rachaFila: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  rachaNombre: { flex: 1, fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  racha: { flexDirection: "row", gap: 4 },
  ficha: { width: 20, height: 20, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  fichaTexto: { fontFamily: fuente.textoNegro, fontSize: 10, color: "#fff" },
  candado: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#BDB8C6" },
  candadoTexto: { flex: 1, fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  razon: { fontFamily: fuente.texto, fontSize: 12.5, lineHeight: 17.5, color: color.tinta2, marginTop: 8 },
  razonFuerte: { fontFamily: fuente.textoNegro, color: color.tinta },
  otro: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  otroLinea: { borderTopWidth: 1, borderTopColor: color.linea },
  otroNombre: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta, flexShrink: 1 },
  otroMarcador: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta, fontVariant: ["tabular-nums"] },
  ia: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, backgroundColor: color.lima },
  iaTexto: { fontFamily: fuente.textoNegro, fontSize: 9, letterSpacing: 0.5, color: color.limaTinta },
  reparto: { flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", gap: 2 },
  leyenda: { flexDirection: "row", alignItems: "center", gap: 5 },
  leyendaPunto: { width: 8, height: 8, borderRadius: 4 },
  leyendaCifra: { fontFamily: fuente.textoNegro, color: color.tinta },
  repartoPie: { flexDirection: "row", justifyContent: "space-between" },
  sede: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  sedeFuerte: { fontFamily: fuente.textoFuerte, color: color.tinta },
});
