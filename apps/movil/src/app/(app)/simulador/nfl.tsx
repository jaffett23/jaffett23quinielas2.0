/**
 * JAFFETT23 · Simulador de postemporada de la NFL · pantalla A «Tablero»
 * ---------------------------------------------------------------------------
 * Elegido el 14 de diciembre de 2026 (artefacto 62, decisiones.md §9): la llave
 * de la conferencia arriba, «Qué necesita tu equipo» (Medidor), la semana en
 * medio con la fila «Mitades» y la tabla abajo. Lo que eliges vive aquí y en el
 * enlace (D6); nada se guarda en la base ni puntúa. `?e=` abre un escenario
 * compartido.
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EMPATE, codificarEscenario, equiposConConferencia, horasPorConfirmar, indicesDeSemana, leerEscenario, numeroSemana,
  resolverSimulador, semanaActual, tocar, tocarCruce, type Conferencia, type Escenario,
} from "@jaffett23/reglas";
import { abrirHistoria, compartirSimulador, enlaceSimulador, type Imagen } from "@/simulador/compartir";
import { useQuinielaSimulador, useSimulador, useTuEquipo } from "@/simulador/datos";
import { Medidor } from "@/simulador/Medidor";
import { LlaveVertical } from "@/simulador/LlaveVertical";
import { FilaMitades, TablaSimulador, type Equipos } from "@/simulador/Piezas";
import { color, fuente, radio } from "@/tema";
import { idioma, t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Luces } from "@/ui/Luces";
import { useAhora } from "@/ui/reloj";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";

export default function SimuladorNfl() {
  const { e: enlace } = useLocalSearchParams<{ e?: string }>();
  const sim = useSimulador();
  const margen = useSafeAreaInsets();
  if (sim.isPending) return <View style={e.pantalla}><Luces /><ActivityIndicator color={color.magenta} style={{ marginTop: margen.top + 80 }} /></View>;
  if (!sim.data) return <View style={e.pantalla}><Luces /><Text style={[e.vacio, { marginTop: margen.top + 80 }]}>{sim.isError ? t.aviso.sinConexion : t.simulador.sinDatos}</Text></View>;
  return <Tablero key={sim.data.actualizado_en} datos={sim.data} enlace={typeof enlace === "string" ? enlace : null} />;
}

function Tablero({ datos, enlace }: { datos: NonNullable<ReturnType<typeof useSimulador>["data"]>; enlace: string | null }) {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const ahora = useAhora();
  const sim = datos.simulacion;
  const equipos = useMemo<Equipos>(() => Object.fromEntries(datos.equipos.map((x) => [x.id, x])), [datos.equipos]);
  const nfl = useMemo(() => equiposConConferencia(datos.equipos), [datos.equipos]);
  const [escenario, setEscenario] = useState<Escenario>(() => leerEscenario(enlace, sim.pendientes));
  const [mio, fijarMio] = useTuEquipo(datos.equipos);
  const [conf, setConf] = useState<Conferencia>(() => (mio && equipos[mio]?.division.startsWith("NFC") ? "NFC" : "AFC"));
  const [vista, setVista] = useState<"division" | "conferencia">("division");
  const actual = semanaActual(sim.pendientes);
  const [semana, setSemana] = useState<number | null>(actual);
  const [compartiendo, setCompartiendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  // Un enlace ajeno manda sobre tu quiniela: se ve el escenario de quien lo compartió.
  const quiniela = useQuinielaSimulador(sim.pendientes, !enlace);

  const r = useMemo(() => resolverSimulador(nfl, sim, escenario, enlace ? {} : quiniela), [nfl, sim, escenario, quiniela, enlace]);
  const semanas = useMemo(() => [...new Set(sim.pendientes.map((p) => numeroSemana(p.nombre)))].filter(Boolean).sort((a, b) => a - b), [sim.pendientes]);
  const indices = semana == null ? [] : indicesDeSemana(sim.pendientes, semana);
  const porConfirmar = useMemo(() => horasPorConfirmar(sim.pendientes.map((p) => ({ partido_id: p.partido, inicia_en: p.inicia_en, estatus: "programado" })), ahora), [sim.pendientes, ahora]);
  // El Medidor mira la próxima semana en que juega tu equipo (la actual puede ser solo el lunes de otros).
  const semanaMedidor = useMemo(() => {
    const suyo = mio ? sim.pendientes.find((p) => p.local === mio || p.visita === mio) : undefined;
    return suyo ? numeroSemana(suyo.nombre) : actual;
  }, [sim.pendientes, mio, actual]);
  const elegidos = Object.keys(escenario.partidos).length;
  const vueltas = sim.vueltas.toLocaleString(idioma === "en" ? "en-US" : "es-MX");

  const compartir = async (imagen: Imagen) => {
    setCompartiendo(false);
    const url = enlaceSimulador(codificarEscenario(sim.pendientes, r), imagen, mio);
    const mensaje = imagen === "equipo" && mio ? t.simulador.mensajeEquipo(equipos[mio]?.nombre ?? "") : t.simulador.mensaje;
    const salida = await compartirSimulador(url, mensaje).catch(() => "nada" as const);
    setAviso(salida === "copiado" ? url : null);
  };
  // La historia de Instagram (artefacto 72, D oscuro, 18 dic 2026): se abre en la hoja de Safari
  // con su «Compartir imagen» mientras llega expo-sharing con la próxima compilación.
  const historia = async () => {
    setCompartiendo(false);
    await abrirHistoria(codificarEscenario(sim.pendientes, r)).catch(() => {});
  };

  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView contentContainerStyle={[e.contenido, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + 120 }]} showsVerticalScrollIndicator={false}>
        <View style={e.columna}>
          <View style={e.cabeza}>
            <View style={{ flex: 1 }}>
              <Text style={e.titulo} accessibilityRole="header">{t.simulador.titulo}</Text>
              <Text style={e.subtitulo}>NFL {datos.temporada} · {t.simulador.tuEscenario}</Text>
            </View>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate("/liga/nfl"))} hitSlop={12} style={e.equis} accessibilityRole="button" accessibilityLabel={t.simulador.cerrar}>
              <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
            </Pressable>
          </View>

          <Vidrio style={e.llave}>
            <LlaveVertical llave={r.llave} siembra={r.siembra} equipos={equipos} elegidos={escenario.llave}
              alTocar={(clave, lado) => setEscenario((x) => tocarCruce(x, clave, lado))} />
          </Vidrio>

          {mio && semanaMedidor != null ? <Medidor datos={sim} equipos={equipos} equipo={mio} semana={semanaMedidor} /> : null}

          {semanas.length ? (
            <>
              <View style={e.rotulo}><Text style={e.rotuloFuerte}>{t.simulador.partidos}</Text><Text style={e.rotuloTexto}>{t.simulador.elegidos(elegidos)}</Text></View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.chips}>
                {semanas.map((s) => {
                  const tuyos = sim.pendientes.filter((p) => numeroSemana(p.nombre) === s && escenario.partidos[p.partido] != null).length;
                  const activa = s === semana;
                  return (
                    <Pressable key={s} onPress={() => setSemana(s)} style={[e.chip, activa && e.chipActivo]} accessibilityRole="tab" accessibilityState={{ selected: activa }}>
                      <Text style={[e.chipTexto, activa && e.chipTextoActivo]}>{t.simulador.semana(s)}</Text>
                      {tuyos ? <Text style={[e.chipSub, activa && e.chipTextoActivo]}>{t.simulador.tuyos(tuyos)}</Text> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View>
                {indices.map((i) => {
                  const p = sim.pendientes[i]!;
                  return (
                    <FilaMitades key={p.partido} p={p} d={r.decisiones[p.partido]!} equipos={equipos} registros={r.siembra.registros}
                      quiniela={enlace ? undefined : quiniela[p.partido]} porConfirmar={porConfirmar.has(p.partido)}
                      alElegir={(id) => setEscenario((x) => tocar(x, p.partido, id))}
                      alEmpatar={() => setEscenario((x) => tocar(x, p.partido, EMPATE))} />
                  );
                })}
              </View>
            </>
          ) : null}

          <View style={e.rotulo}><Text style={e.rotuloFuerte}>{t.simulador.tabla}</Text></View>
          <Segmento<Conferencia> opciones={[["AFC", "AFC"], ["NFC", "NFC"]]} valor={conf} alCambiar={setConf} />
          <Segmento<"division" | "conferencia"> opciones={[["division", t.simulador.division], ["conferencia", t.simulador.conferencia]]} valor={vista} alCambiar={setVista} />
          <TablaSimulador conf={conf} vista={vista} siembra={r.siembra} equipos={equipos} probabilidades={sim.equipos} mio={mio} alElegirEquipo={fijarMio} />
          <Text style={e.nota}>{t.simulador.notaClasifica(vueltas)}</Text>
        </View>
      </ScrollView>

      <View style={[e.pie, { paddingBottom: margen.bottom + 92 }]} pointerEvents="box-none">
        <Vidrio style={e.pieCaja}>
          {aviso ? <Text style={e.aviso} numberOfLines={1} selectable>{aviso}</Text> : null}
          {compartiendo ? (
            <Boton texto={t.simulador.historia} alPulsar={() => void historia()} />
          ) : null}
          {compartiendo ? (
            <View style={e.pieFila}>
              <View style={{ flex: 1 }}><Boton texto={t.simulador.laLlave} papel="oscuro" alPulsar={() => void compartir("llave")} /></View>
              <View style={{ flex: 1 }}><Boton texto={t.simulador.miEquipo} papel="oscuro" deshabilitado={!mio} alPulsar={() => void compartir("equipo")} /></View>
              <Pressable onPress={() => setCompartiendo(false)} hitSlop={10} style={e.equisPie} accessibilityRole="button" accessibilityLabel={t.simulador.cerrar}>
                <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
              </Pressable>
            </View>
          ) : (
            <View style={e.pieFila}>
              <View style={{ flex: 1 }}><Boton texto={t.simulador.limpiar} papel="claro" deshabilitado={elegidos === 0 && Object.keys(escenario.llave).length === 0} alPulsar={() => { setEscenario({ partidos: {}, llave: {} }); setAviso(null); }} /></View>
              <View style={{ flex: 1 }}><Boton texto={t.simulador.compartir} alPulsar={() => setCompartiendo(true)} /></View>
            </View>
          )}
        </Vidrio>
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 10 },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", paddingHorizontal: 30 },
  cabeza: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 2 },
  titulo: { fontFamily: fuente.titulo, fontSize: 26, color: color.tinta, letterSpacing: -0.5 },
  subtitulo: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2, marginTop: 2 },
  equis: { width: 30, height: 30, borderRadius: 15, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  llave: { borderRadius: radio.tarjeta, padding: 10 },
  rotulo: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 10, marginHorizontal: 4 },
  rotuloFuerte: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  rotuloTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  chips: { gap: 6, paddingVertical: 2 },
  chip: { minHeight: 40, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: color.velo, justifyContent: "center" },
  chipActivo: { backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta2 },
  chipSub: { fontFamily: fuente.textoMedio, fontSize: 11, color: color.tinta2 },
  chipTextoActivo: { color: "#fff" },
  nota: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta3, marginTop: 8, marginHorizontal: 4 },
  pie: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 14, alignItems: "center" },
  pieCaja: { width: "100%", maxWidth: 520, borderRadius: 22, padding: 8, gap: 6, backgroundColor: "rgba(255,255,255,0.9)" },
  pieFila: { flexDirection: "row", alignItems: "center", gap: 8 },
  equisPie: { width: 34, height: 34, borderRadius: 17, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  aviso: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, textAlign: "center", paddingHorizontal: 6 },
});
